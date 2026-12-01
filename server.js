import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import loginHandler from './api/auth/login.js';
import callbackHandler from './api/auth/callback.js';
import meHandler from './api/auth/me.js';
import logoutHandler from './api/auth/logout.js';
import backpackWebhookHandler, { parseAndVerifyClaimCode } from './api/backpack-webhook.js';
import { executeProvablyFairRoll } from './api/casino/spin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env.local if present
const envFile = path.join(__dirname, '.env.local');
if (fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx).trim();
      const v = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const PORT = process.env.PORT || 3456;
const STATE_FILE = path.join(__dirname, 'realm-state.json');
const INDEX_FILE = path.join(__dirname, 'index.html');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mcpack': 'application/octet-stream',
  '.ai': 'application/postscript',
  '.zip': 'application/zip',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webm': 'video/webm',
};

// ============================================================================
// BRIDGE #1: MINECRAFT FOR WINDOWS CONTENTLOG AUTO-WATCHER
// Automatically tails Minecraft Bedrock ContentLog files for [CHIBI_BACKPACK_SYNC]
// packets and updates realm-state.json in real time!
// ============================================================================
const MC_LOG_DIRS = [
  process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Packages', 'Microsoft.MinecraftUWP_8wekyb3d8bbwe', 'LocalState', 'logs')
    : null,
  process.env.APPDATA
    ? path.join(process.env.APPDATA, 'Minecraft Bedrock', 'logs')
    : null,
  process.env.APPDATA
    ? path.join(process.env.APPDATA, 'Minecraft Bedrock', 'Users', '16914474525563813195', 'games', 'com.mojang', 'logs')
    : null,
  path.join(__dirname, 'mc_logs'),
].filter(Boolean);

const processedLogSignatures = new Set();
let lastSyncedBridgeEvent = null;

function applyBackpackSyncToStateFile({ player, levelId, filledSlots, foodId, claimCode, bridge }) {
  try {
    let saved = {};
    if (fs.existsSync(STATE_FILE)) {
      saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
    if (!saved.backpackProgress) saved.backpackProgress = {};
    if (!saved.backpackProgress[player]) {
      saved.backpackProgress[player] = {
        foodId: foodId || 'spider_eye',
        foodLocked: true,
        activeLevel: levelId,
        levels: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      };
    }
    const bp = saved.backpackProgress[player];
    if (!bp.levels) bp.levels = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (foodId && !bp.foodLocked) {
      bp.foodId = foodId;
    }
    bp.foodLocked = true;
    bp.activeLevel = levelId;
    const maxSlotsMap = { 1: 27, 2: 54, 3: 27, 4: 27, 5: 13 };
    const tierMax = maxSlotsMap[levelId] || 27;
    const prevSlots = bp.levels[levelId] || 0;
    bp.levels[levelId] = prevSlots >= tierMax ? tierMax : Number(filledSlots || 0);

    lastSyncedBridgeEvent = {
      player,
      levelId,
      filledSlots: bp.levels[levelId],
      foodId: bp.foodId,
      claimCode,
      bridge,
      timestamp: Date.now(),
    };
    saved.lastSyncedBridgeEvent = lastSyncedBridgeEvent;
    fs.writeFileSync(STATE_FILE, JSON.stringify(saved), 'utf8');
  } catch (err) {
    console.error('Failed to persist backpack sync packet:', err.message);
  }
}

function scanMinecraftContentLogs() {
  let resetCutoff = 0;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const st = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      resetCutoff = Number(st.resetCutoffTimestamp || 0);
    }
  } catch {}

  for (const dir of MC_LOG_DIRS) {
    if (!fs.existsSync(dir)) continue;
    try {
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.toLowerCase().includes('contentlog') || f.endsWith('.txt') || f.endsWith('.log'))
        .map((f) => ({ name: f, fullPath: path.join(dir, f), mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, 3);

      for (const file of files) {
        const content = fs.readFileSync(file.fullPath, 'utf8');
        const lines = content.split(/\r?\n/);
        for (const line of lines) {
          const markerIdx = line.indexOf('[CHIBI_BACKPACK_SYNC]');
          if (markerIdx === -1) continue;
          const jsonStr = line.slice(markerIdx + '[CHIBI_BACKPACK_SYNC]'.length).trim();
          const dedupeKey = `${file.name}::${jsonStr}`;
          if (processedLogSignatures.has(dedupeKey)) continue;
          processedLogSignatures.add(dedupeKey);
          try {
            const pkt = JSON.parse(jsonStr);
            if (pkt && pkt.timestamp && Number(pkt.timestamp) <= resetCutoff) {
              continue;
            }
            if (pkt && pkt.player && pkt.levelId) {
              console.log(`[BRIDGE #1 AUTO-SYNC] Detected In-Game Completion: ${pkt.player} Level ${pkt.levelId} (${pkt.filledSlots} slots)`);
              applyBackpackSyncToStateFile({
                player: pkt.player,
                levelId: Number(pkt.levelId),
                filledSlots: Number(pkt.filledSlots),
                foodId: pkt.foodId,
                claimCode: pkt.claimCode,
                bridge: 'BRIDGE_1_CONTENT_LOG',
              });
            }
          } catch {}
        }
      }
    } catch {}
  }
}
setInterval(scanMinecraftContentLogs, 2500);

function decorateReqRes(req, res) {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost:3456'}`);
  req.query = Object.fromEntries(parsedUrl.searchParams.entries());
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  res.redirect = (codeOrUrl, maybeUrl) => {
    const status = typeof codeOrUrl === 'number' ? codeOrUrl : 302;
    const target = typeof codeOrUrl === 'number' ? maybeUrl : codeOrUrl;
    res.writeHead(status, { Location: target });
    res.end();
    return res;
  };
  return parsedUrl.pathname;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const cleanUrl = decorateReqRes(req, res);

  // Serverless /api/auth/* routes
  if (cleanUrl === '/api/auth/login') return loginHandler(req, res);
  if (cleanUrl === '/api/auth/callback') return callbackHandler(req, res);
  if (cleanUrl === '/api/auth/me') return meHandler(req, res);
  if (cleanUrl === '/api/auth/logout') return logoutHandler(req, res);

  // Provably Fair Minecraft Casino Loot Reel Endpoint (POST /api/casino/spin)
  if (cleanUrl === '/api/casino/spin' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        req.body = body ? JSON.parse(body) : {};
      } catch {
        req.body = {};
      }
      let saved = {};
      if (fs.existsSync(STATE_FILE)) {
        try { saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch {}
      }
      if (!saved.roster) saved.roster = {};
      const pid = String(req.body.playerId || 'DOMSWOOZ').trim().slice(0, 32);
      if (!saved.roster[pid]) {
        saved.roster[pid] = { emeralds: 0, woolongs: 0, multiplier: 1, goldFrame: false, decreeTokens: 0, nonce: 0, lastDailySpinAt: 0, usedClaimTokens: [] };
      }

      const result = executeProvablyFairRoll({
        playerId: pid,
        clientSeed: req.body.clientSeed || 'chibi-realm-default',
        nonce: req.body.nonce,
        spinReason: req.body.spinReason || 'daily',
        claimToken: req.body.claimToken || '',
        existingPlayerLedger: saved.roster[pid],
      });

      if (!result.ok) {
        return res.status(result.status || 400).json(result);
      }

      // Server-authoritative credit to state.roster[playerId]
      const rec = saved.roster[pid];
      rec.emeralds = Number(rec.emeralds || 0) + Number(result.prize.emeralds || 0);
      rec.woolongs = Number(rec.woolongs || 0) + Number(result.prize.woolongs || 0);
      if (result.prize.multiplier && result.prize.multiplier > 1) {
        rec.multiplier = Math.max(Number(rec.multiplier || 1), result.prize.multiplier);
      }
      if (result.prize.badge === 'GOLD_FRAME') rec.goldFrame = true;
      if (result.prize.badge === 'DECREE_TOKEN') rec.decreeTokens = Number(rec.decreeTokens || 0) + 1;
      rec.nonce = result.nonce;
      if (result.spinReason === 'daily') rec.lastDailySpinAt = result.timestamp;
      if (result.claimToken) {
        if (!Array.isArray(rec.usedClaimTokens)) rec.usedClaimTokens = [];
        rec.usedClaimTokens.push(result.claimToken);
      }
      try { fs.writeFileSync(STATE_FILE, JSON.stringify(saved), 'utf8'); } catch {}

      return res.status(200).json({
        ok: true,
        playerId: pid,
        prize: result.prize,
        rollValue: result.rollValue,
        proofHash: result.proofHash,
        serverSeedHash: result.serverSeedHash,
        clientSeed: result.clientSeed,
        nonce: result.nonce,
        spinReason: result.spinReason,
        rosterProfile: rec,
        timestamp: result.timestamp,
      });
    });
    return;
  }

  // Bridge #1 & Bridge #3 Webhook + Claim Code Verification
  if (cleanUrl === '/api/backpack-webhook' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        req.body = body ? JSON.parse(body) : {};
      } catch {
        req.body = {};
      }
      if (req.body.claimCode) {
        const verified = parseAndVerifyClaimCode(req.body.claimCode);
        if (verified.valid) {
          applyBackpackSyncToStateFile({
            player: verified.player,
            levelId: verified.levelId,
            filledSlots: verified.filledSlots,
            foodId: verified.foodId,
            claimCode: verified.claimCode,
            bridge: 'BRIDGE_3_CLAIM_CODE',
          });
        }
      } else {
        applyBackpackSyncToStateFile({
          player: req.body.player || 'DOMSWOOZ',
          levelId: Number(req.body.levelId || 1),
          filledSlots: Number(req.body.filledSlots || 27),
          foodId: req.body.foodId || 'spider_eye',
          claimCode: req.body.claimCode,
          bridge: req.body.bridge || 'BRIDGE_1_CONTENT_LOG',
        });
      }
      return backpackWebhookHandler(req, res);
    });
    return;
  }

  if (cleanUrl === '/api/state' && req.method === 'GET') {
    if (fs.existsSync(STATE_FILE)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(fs.readFileSync(STATE_FILE, 'utf8'));
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ empty: true }));
    }
  }

  if (cleanUrl === '/api/state' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const incoming = JSON.parse(body);
        let existing = {};
        if (fs.existsSync(STATE_FILE)) {
          try { existing = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch {}
        }
        const merged = {
          ...existing,
          ...incoming,
          resetCutoffTimestamp: incoming.resetCutoffTimestamp || existing.resetCutoffTimestamp || 0,
          lastSyncedBridgeEvent: incoming.lastSyncedBridgeEvent !== undefined ? incoming.lastSyncedBridgeEvent : existing.lastSyncedBridgeEvent
        };
        fs.writeFileSync(STATE_FILE, JSON.stringify(merged), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // Serve static files from /assets/ and /downloads/ (supports nested subdirectories)
  if (cleanUrl.startsWith('/assets/') || cleanUrl.startsWith('/downloads/')) {
    const folder = cleanUrl.startsWith('/downloads/') ? 'downloads' : 'assets';
    const relSub = decodeURIComponent(cleanUrl.slice(folder.length + 2)).replace(/\.\.(\/|\\|$)/g, '');
    const assetPath = path.join(__dirname, folder, relSub);
    const safeName = path.basename(assetPath);
    if (assetPath.startsWith(path.join(__dirname, folder)) && fs.existsSync(assetPath) && fs.statSync(assetPath).isFile()) {
      const ext = path.extname(assetPath).toLowerCase();
      const mime = MIME_TYPES[ext] || (ext === '.pdf' ? 'application/pdf' : 'application/octet-stream');
      const headers = {
        'Content-Type': mime,
        'Cache-Control': folder === 'assets' ? 'public, max-age=86400' : 'no-cache, no-store, must-revalidate',
      };
      if (ext === '.mcpack' || ext === '.mcaddon' || ext === '.ai') {
        headers['Content-Disposition'] = `attachment; filename="${safeName}"`;
      }
      res.writeHead(200, headers);
      return fs.createReadStream(assetPath).pipe(res);
    } else {
      res.writeHead(404);
      return res.end('Asset not found');
    }
  }

  // Serve index.html
  fs.readFile(INDEX_FILE, 'utf8', (err, html) => {
    if (err) {
      res.writeHead(500);
      return res.end('Error loading index.html');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`CHIBI~ZONE Realms Board running at http://localhost:${PORT}`);
});
