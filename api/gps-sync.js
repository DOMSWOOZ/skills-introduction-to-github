// /api/gps-sync.js
// Vercel Serverless Function for Live Crew GPS Sync (CHIBI~Zone Realm Board)
// Uses identical KV / /tmp / memory backing store as /api/state.js
import fs from 'node:fs';
import path from 'node:path';

const TMP_STATE_FILE = path.join('/tmp', 'chibi-realm-state.json');
const REDIS_KEY = 'chibi_zone_realm_state_v1';

let memoryState = null;

function getKvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function readStoredState() {
  const kv = getKvConfig();
  if (kv) {
    try {
      const resp = await fetch(`${kv.url}/get/${encodeURIComponent(REDIS_KEY)}`, {
        headers: { Authorization: `Bearer ${kv.token}` },
      });
      if (resp.ok) {
        const payload = await resp.json();
        if (payload && typeof payload.result === 'string') {
          memoryState = JSON.parse(payload.result);
          return memoryState;
        }
      }
    } catch {}
  }

  if (memoryState) return memoryState;

  try {
    if (fs.existsSync(TMP_STATE_FILE)) {
      memoryState = JSON.parse(fs.readFileSync(TMP_STATE_FILE, 'utf8'));
      return memoryState;
    }
  } catch {}

  return null;
}

async function writeStoredState(merged) {
  memoryState = merged;

  try {
    fs.writeFileSync(TMP_STATE_FILE, JSON.stringify(merged), 'utf8');
  } catch {}

  const kv = getKvConfig();
  if (kv) {
    try {
      await fetch(`${kv.url}/set/${encodeURIComponent(REDIS_KEY)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(merged),
      });
    } catch {}
  }
}

function normalizeDim(dimRaw) {
  const d = String(dimRaw || 'Overworld').toLowerCase();
  if (d.includes('nether')) return 'Nether';
  if (d.includes('end')) return 'End';
  return 'Overworld';
}

export const DEFAULT_CREW = [
  'DOMSWOOZ',
  'ChibiZANIMUS',
  'BruthaManD',
  'JacobParties',
  'SallyManDuur',
  'GoodScroll6570',
];

function createDefaultRosterRecord() {
  return {
    emeralds: 0,
    woolongs: 0,
    spinTokens: 0,
    highRollerPasses: 0,
    multiplier: 1,
    goldFrame: false,
    equippedFrame: false,
    equippedTitle: '',
    equippedShulkerTint: '',
    decreeTokens: 0,
    nonce: 0,
    totalSpins: 0,
    allTimeNetEm: 0,
    bestPayoutEm: 0,
    lastDailySpinAt: 0,
    inventory: [],
    usedClaimTokens: [],
  };
}

export function ensureCrewMembersInState(saved, candidateNames = []) {
  if (!Array.isArray(saved.crew) || saved.crew.length === 0) {
    saved.crew = [...DEFAULT_CREW];
  } else {
    saved.crew = [...saved.crew];
  }
  if (!saved.memberRoles || typeof saved.memberRoles !== 'object') {
    saved.memberRoles = { DOMSWOOZ: 'Operator', ChibiZANIMUS: 'Operator' };
  }
  if (!saved.privateVaults || typeof saved.privateVaults !== 'object') {
    saved.privateVaults = {};
  }
  if (!saved.roster || typeof saved.roster !== 'object') {
    saved.roster = {};
  }

  const canonicalMap = new Map();
  for (const existing of saved.crew) {
    const clean = String(existing || '').trim().slice(0, 32);
    if (clean) canonicalMap.set(clean.toLowerCase(), clean);
  }

  const newlyAdded = [];
  for (const rawName of candidateNames) {
    const clean = String(rawName || '').trim().slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (canonicalMap.has(key)) continue;

    saved.crew.push(clean);
    canonicalMap.set(key, clean);
    if (!saved.memberRoles[clean]) saved.memberRoles[clean] = 'Member';
    if (!saved.privateVaults[clean]) {
      saved.privateVaults[clean] = { pinHash: null, mustChangePin: false, encryptedPayload: null, itemCount: 0 };
    }
    if (!saved.roster[clean]) {
      saved.roster[clean] = createDefaultRosterRecord();
    }
    newlyAdded.push(clean);
  }

  return { newlyAdded, canonicalMap };
}

export function applyGpsPacketToStateObj(saved, packet) {
  const ts = Number(packet?.timestamp || Date.now());
  const bridge = String(packet?.bridge || 'LIVE_BEHAVIOR_PACK');
  const players = Array.isArray(packet?.players) ? packet.players : [];
  const rawOnlineList = Array.isArray(packet?.online)
    ? packet.online.map(String)
    : players.map((p) => p?.name).filter(Boolean);

  const detectedNames = [
    ...players.map((p) => p?.name).filter(Boolean),
    ...rawOnlineList,
  ];
  const { newlyAdded, canonicalMap } = ensureCrewMembersInState(saved, detectedNames);

  const onlineList = rawOnlineList.map((n) => {
    const clean = String(n || '').trim().slice(0, 32);
    return canonicalMap.get(clean.toLowerCase()) || clean;
  }).filter(Boolean);
  const onlineSet = new Set(onlineList);

  if (!saved.crewBlips || typeof saved.crewBlips !== 'object') {
    saved.crewBlips = {};
  }

  // Mark previously live-tracked players offline if omitted from the latest online snapshot
  for (const [playerName, existing] of Object.entries(saved.crewBlips)) {
    if (!existing || typeof existing !== 'object') continue;
    const isLiveSource =
      existing.source === 'LIVE_BEHAVIOR_PACK' ||
      existing.source === 'BRIDGE_1_CONTENT_LOG';
    if (isLiveSource && !onlineSet.has(playerName)) {
      saved.crewBlips[playerName] = {
        ...existing,
        online: false,
      };
    }
  }

  for (const entry of players) {
    if (!entry || !entry.name) continue;
    const rawName = String(entry.name).trim().slice(0, 32);
    if (!rawName) continue;
    const pName = canonicalMap.get(rawName.toLowerCase()) || rawName;
    const x = Number(entry.x);
    const z = Number(entry.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const y = Number.isFinite(Number(entry.y)) ? Math.round(Number(entry.y)) : 64;
    const rotY = Number.isFinite(Number(entry.rotY)) ? Math.round(Number(entry.rotY)) : undefined;
    const dim = normalizeDim(entry.dim);

    saved.crewBlips[pName] = {
      x: Math.round(x),
      y,
      z: Math.round(z),
      dim,
      ...(typeof rotY === 'number' ? { rotY } : {}),
      online: true,
      source: bridge,
      updatedAt: ts,
    };
  }

  saved.lastGpsSyncAt = ts;
  saved.gpsBridgeStatus = {
    bridge,
    onlineCount: onlineSet.size,
    onlinePlayers: Array.from(onlineSet),
    ...(newlyAdded.length > 0 ? { newlyAddedPlayers: newlyAdded } : {}),
    updatedAt: ts,
  };
  return saved;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'GET') {
    const saved = (await readStoredState()) || {};
    return res.status(200).json({
      ok: true,
      crew: saved.crew || DEFAULT_CREW,
      crewBlips: saved.crewBlips || {},
      lastGpsSyncAt: saved.lastGpsSyncAt || 0,
      gpsBridgeStatus: saved.gpsBridgeStatus || null,
    });
  }

  if (req.method === 'POST') {
    let incoming = req.body;
    if (typeof incoming === 'string') {
      try {
        incoming = JSON.parse(incoming);
      } catch {
        return res.status(400).json({ ok: false, error: 'Invalid JSON body' });
      }
    }
    if (!incoming || typeof incoming !== 'object') {
      return res.status(400).json({ ok: false, error: 'Expected JSON object' });
    }

    const existing = (await readStoredState()) || {};
    const prevCrewSet = new Set((existing.crew || DEFAULT_CREW).map((n) => String(n).toLowerCase()));
    const updated = applyGpsPacketToStateObj({ ...existing }, incoming);
    const newlyAdded = (updated.crew || []).filter((n) => !prevCrewSet.has(String(n).toLowerCase()));
    updated.updatedAt = Date.now();
    await writeStoredState(updated);

    return res.status(200).json({
      ok: true,
      crew: updated.crew || DEFAULT_CREW,
      newlyAdded,
      crewBlips: updated.crewBlips || {},
      lastGpsSyncAt: updated.lastGpsSyncAt || 0,
      gpsBridgeStatus: updated.gpsBridgeStatus || null,
      storage: getKvConfig() ? 'kv' : 'tmp-memory',
    });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
