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
import { applyGpsPacketToStateObj, ensureCrewMembersInState } from './api/gps-sync.js';
import { mergeCrewBlipsSafely, mergeCrewArraysSafely, mergeRecordMapsSafely } from './api/state.js';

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
const fileReadOffsets = new Map();
const fileLineRemainders = new Map();
let lastSyncedBridgeEvent = null;
let lastCloudGpsRelayAt = 0;

function readSavedStateFileSafe() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch {}
  return {};
}

function relayGpsPacketToCloud(packet) {
  const configuredUrl = process.env.CHIBI_REMOTE_GPS_URL
    || (process.env.CHIBI_CLOUD_GPS_RELAY === '1' ? 'https://chibi-zone-realm-board.vercel.app/api/gps-sync' : '');
  if (!configuredUrl) return;
  const now = Date.now();
  if (now - lastCloudGpsRelayAt < 3000) return;
  lastCloudGpsRelayAt = now;
  try {
    fetch(configuredUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(packet),
    }).catch(() => {});
  } catch {}
}

function applyGpsSyncToStateFile({ players, online, bridge = 'BRIDGE_1_CONTENT_LOG', timestamp = Date.now() }) {
  try {
    const saved = readSavedStateFileSafe();
    const prevSet = new Set((Array.isArray(saved.crew) ? saved.crew : []).map((n) => String(n).toLowerCase()));
    const updated = applyGpsPacketToStateObj(saved, { players, online, bridge, timestamp });
    const newlyAdded = (updated.crew || []).filter((n) => !prevSet.has(String(n).toLowerCase()));
    if (newlyAdded.length > 0 && prevSet.size > 0) {
      console.log(`[BRIDGE #1 AUTO-ROSTER] Auto-added new Realm member(s): ${newlyAdded.join(', ')}`);
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(updated), 'utf8');
    relayGpsPacketToCloud({ players, online, bridge, timestamp });
    return updated;
  } catch (err) {
    console.error('Failed to persist GPS sync packet:', err.message);
    return null;
  }
}

function applyBackpackSyncToStateFile({ player, levelId, filledSlots, foodId, claimCode, bridge }) {
  try {
    let saved = {};
    if (fs.existsSync(STATE_FILE)) {
      saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
    ensureCrewMembersInState(saved, [player]);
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

function processBackpackLogLine(fileName, line, resetCutoff) {
  const markerIdx = line.indexOf('[CHIBI_BACKPACK_SYNC]');
  if (markerIdx === -1) return;
  const jsonStr = line.slice(markerIdx + '[CHIBI_BACKPACK_SYNC]'.length).trim();
  const dedupeKey = `${fileName}::${jsonStr}`;
  if (processedLogSignatures.has(dedupeKey)) return;
  processedLogSignatures.add(dedupeKey);
  try {
    const pkt = JSON.parse(jsonStr);
    if (pkt && pkt.timestamp && Number(pkt.timestamp) <= resetCutoff) {
      return;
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

function scanMinecraftContentLogs() {
  let resetCutoff = 0;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const st = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      resetCutoff = Number(st.resetCutoffTimestamp || 0);
    }
  } catch {}

  const GPS_MARKER = '[CHIBI_GPS_SYNC]';
  const MAX_INITIAL_GPS_AGE_MS = 10 * 60 * 1000;
  const now = Date.now();

  for (const dir of MC_LOG_DIRS) {
    if (!fs.existsSync(dir)) continue;
    try {
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.toLowerCase().includes('contentlog') || f.endsWith('.txt') || f.endsWith('.log'))
        .map((f) => {
          const fullPath = path.join(dir, f);
          const stat = fs.statSync(fullPath);
          return { name: f, fullPath, mtime: stat.mtimeMs, size: stat.size };
        })
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, 3);

      for (const file of files) {
        const isFirstRead = !fileReadOffsets.has(file.fullPath);
        let prevOffset = isFirstRead ? 0 : fileReadOffsets.get(file.fullPath);
        if (file.size < prevOffset) {
          prevOffset = 0;
          fileLineRemainders.delete(file.fullPath);
        }
        if (file.size === prevOffset) continue;

        const bytesToRead = file.size - prevOffset;
        const buffer = Buffer.allocUnsafe(bytesToRead);
        const fd = fs.openSync(file.fullPath, 'r');
        try {
          fs.readSync(fd, buffer, 0, bytesToRead, prevOffset);
        } finally {
          fs.closeSync(fd);
        }
        fileReadOffsets.set(file.fullPath, file.size);

        const chunkText = (fileLineRemainders.get(file.fullPath) || '') + buffer.toString('utf8');
        const endsWithNewline = chunkText.endsWith('\n') || chunkText.endsWith('\r');
        const lines = chunkText.split(/\r?\n/);
        if (!endsWithNewline) {
          fileLineRemainders.set(file.fullPath, lines.pop() || '');
        } else {
          fileLineRemainders.delete(file.fullPath);
        }

        let newestGpsPkt = null;
        for (const line of lines) {
          if (!line) continue;
          if (line.includes('[CHIBI_BACKPACK_SYNC]')) {
            processBackpackLogLine(file.name, line, resetCutoff);
          }
          const gpsIdx = line.indexOf(GPS_MARKER);
          if (gpsIdx !== -1) {
            const jsonStr = line.slice(gpsIdx + GPS_MARKER.length).trim();
            try {
              const gpsPkt = JSON.parse(jsonStr);
              if (!gpsPkt || !Array.isArray(gpsPkt.players)) continue;
              const pktTs = Number(gpsPkt.timestamp || now);
              if (pktTs <= resetCutoff) continue;
              if (isFirstRead && now - pktTs > MAX_INITIAL_GPS_AGE_MS) continue;
              if (!newestGpsPkt || Number(gpsPkt.timestamp || 0) >= Number(newestGpsPkt.timestamp || 0)) {
                newestGpsPkt = { ...gpsPkt, timestamp: pktTs };
              }
            } catch {}
          }
        }

        if (newestGpsPkt) {
          applyGpsSyncToStateFile({
            players: newestGpsPkt.players,
            online: newestGpsPkt.online,
            bridge: 'BRIDGE_1_CONTENT_LOG',
            timestamp: newestGpsPkt.timestamp,
          });
          const summary = newestGpsPkt.players
            .map((p) => `${p.name}@(${p.x},${p.y},${p.z} ${p.dim || 'Overworld'})`)
            .join(', ');
          if (summary) {
            console.log(`[BRIDGE #1 LIVE GPS] ${summary}`);
          }
        }
      }
    } catch {}
  }
}
scanMinecraftContentLogs();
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
        saved.roster[pid] = {
          emeralds: 0,
          woolongs: 0,
          spinTokens: 0,
          highRollerPasses: 0,
          multiplier: 1,
          goldFrame: false,
          decreeTokens: 0,
          nonce: 0,
          totalSpins: 0,
          allTimeNetEm: 0,
          bestPayoutEm: 0,
          lastDailySpinAt: 0,
          usedClaimTokens: []
        };
      }
      const rec = saved.roster[pid];
      const spinReason = String(req.body.spinReason || 'daily');
      let wagerCost = 0;

      if (spinReason === 'wager') {
        if (Number(rec.emeralds || 0) < 100) {
          return res.status(400).json({ ok: false, error: 'Need at least 100 Emeralds for a paid pull.' });
        }
        wagerCost = 100;
      } else if (spinReason === 'token') {
        if (Number(rec.spinTokens || 0) < 1) {
          return res.status(400).json({ ok: false, error: 'No Spin Tokens available.' });
        }
      } else if (spinReason === 'high_roller_pass') {
        if (Number(rec.highRollerPasses || 0) < 1) {
          return res.status(400).json({ ok: false, error: 'No High-Roller Passes available.' });
        }
      }

      const result = executeProvablyFairRoll({
        playerId: pid,
        clientSeed: req.body.clientSeed || 'chibi-realm-default',
        nonce: req.body.nonce,
        spinReason,
        claimToken: req.body.claimToken || '',
        existingPlayerLedger: rec,
      });

      if (!result.ok) {
        return res.status(result.status || 400).json(result);
      }

      // Server-authoritative debit + credit to state.roster[playerId]
      if (wagerCost > 0) rec.emeralds = Math.max(0, Number(rec.emeralds || 0) - wagerCost);
      if (spinReason === 'token') rec.spinTokens = Math.max(0, Number(rec.spinTokens || 0) - 1);
      if (spinReason === 'high_roller_pass') rec.highRollerPasses = Math.max(0, Number(rec.highRollerPasses || 0) - 1);

      const wonEm = Number(result.prize.emeralds || 0);
      rec.emeralds = Number(rec.emeralds || 0) + wonEm;
      rec.woolongs = Number(rec.woolongs || 0) + Number(result.prize.woolongs || 0);
      if (result.prize.multiplier && result.prize.multiplier > 1) {
        rec.multiplier = Math.max(Number(rec.multiplier || 1), result.prize.multiplier);
      }
      if (result.prize.badge === 'GOLD_FRAME') rec.goldFrame = true;
      if (result.prize.badge === 'DECREE_TOKEN') rec.decreeTokens = Number(rec.decreeTokens || 0) + 1;
      rec.nonce = result.nonce;
      rec.totalSpins = Number(rec.totalSpins || 0) + 1;
      rec.allTimeNetEm = Number(rec.allTimeNetEm || 0) + (wonEm - wagerCost);
      rec.bestPayoutEm = Math.max(Number(rec.bestPayoutEm || 0), wonEm);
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
        reels: result.reels,
        matchType: result.matchType,
        matchedIndices: result.matchedIndices,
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

  if (cleanUrl === '/api/gps-sync' && req.method === 'GET') {
    const saved = readSavedStateFileSafe();
    return res.status(200).json({
      ok: true,
      crew: saved.crew || undefined,
      crewBlips: saved.crewBlips || {},
      lastGpsSyncAt: saved.lastGpsSyncAt || 0,
      gpsBridgeStatus: saved.gpsBridgeStatus || null,
    });
  }

  if (cleanUrl === '/api/gps-sync' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const incoming = body ? JSON.parse(body) : {};
        const prev = readSavedStateFileSafe();
        const prevSet = new Set((Array.isArray(prev.crew) ? prev.crew : []).map((n) => String(n).toLowerCase()));
        const updated = applyGpsSyncToStateFile({
          players: Array.isArray(incoming.players) ? incoming.players : [],
          online: Array.isArray(incoming.online) ? incoming.online : undefined,
          bridge: incoming.bridge || 'LIVE_BEHAVIOR_PACK',
          timestamp: Number(incoming.timestamp || Date.now()),
        });
        if (!updated) {
          return res.status(500).json({ ok: false, error: 'Failed to persist GPS state' });
        }
        const newlyAdded = (updated.crew || []).filter((n) => !prevSet.has(String(n).toLowerCase()));
        return res.status(200).json({
          ok: true,
          crew: updated.crew || undefined,
          newlyAdded,
          crewBlips: updated.crewBlips || {},
          lastGpsSyncAt: updated.lastGpsSyncAt || 0,
          gpsBridgeStatus: updated.gpsBridgeStatus || null,
        });
      } catch {
        return res.status(400).json({ ok: false, error: 'Invalid JSON' });
      }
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
        const existing = readSavedStateFileSafe();
        const mergedCrew = mergeCrewArraysSafely(existing.crew, incoming.crew);
        const mergedCrewBlips = mergeCrewBlipsSafely(existing.crewBlips, incoming.crewBlips);
        const incomingGpsTs = Number(incoming.lastGpsSyncAt || 0);
        const existingGpsTs = Number(existing.lastGpsSyncAt || 0);
        const merged = {
          ...existing,
          ...incoming,
          crew: mergedCrew,
          memberRoles: mergeRecordMapsSafely(existing.memberRoles, incoming.memberRoles),
          privateVaults: mergeRecordMapsSafely(existing.privateVaults, incoming.privateVaults),
          roster: mergeRecordMapsSafely(existing.roster, incoming.roster),
          crewBlips: mergedCrewBlips,
          lastGpsSyncAt: Math.max(incomingGpsTs, existingGpsTs),
          gpsBridgeStatus:
            incomingGpsTs > existingGpsTs && incoming.gpsBridgeStatus
              ? incoming.gpsBridgeStatus
              : (existing.gpsBridgeStatus || incoming.gpsBridgeStatus || null),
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
