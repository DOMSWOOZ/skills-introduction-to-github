// /api/state.js
// Vercel Serverless Function for CHIBI~Zone Realm state persistence
// Supports Upstash Redis / Vercel KV REST API when configured, with /tmp + in-memory fallback (always 200 OK JSON)
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CREW } from './gps-sync.js';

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

export function mergeCrewArraysSafely(existingCrew, incomingCrew) {
  const result = [];
  const seen = new Set();
  const sources = [
    Array.isArray(existingCrew) && existingCrew.length > 0 ? existingCrew : DEFAULT_CREW,
    Array.isArray(incomingCrew) ? incomingCrew : [],
  ];
  for (const list of sources) {
    for (const raw of list) {
      const clean = String(raw || '').trim().slice(0, 32);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
  }
  return result.length > 0 ? result : [...DEFAULT_CREW];
}

export function mergeRecordMapsSafely(existingMap, incomingMap) {
  return {
    ...(existingMap && typeof existingMap === 'object' ? existingMap : {}),
    ...(incomingMap && typeof incomingMap === 'object' ? incomingMap : {}),
  };
}

export function mergeCrewBlipsSafely(existingBlips, incomingBlips) {
  const result = { ...(existingBlips && typeof existingBlips === 'object' ? existingBlips : {}) };
  if (!incomingBlips || typeof incomingBlips !== 'object') return result;

  for (const [player, blip] of Object.entries(incomingBlips)) {
    if (blip === null || (typeof blip === 'object' && blip.cleared === true)) {
      delete result[player];
      continue;
    }
    if (typeof blip !== 'object') continue;
    const prev = result[player];
    const incomingTs = Number(blip.updatedAt || 0);
    const prevTs = Number(prev?.updatedAt || 0);
    if (!prev || incomingTs >= prevTs) {
      result[player] = blip;
    }
  }
  return result;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'GET') {
    const saved = await readStoredState();
    if (!saved) {
      return res.status(200).json({ empty: true });
    }
    return res.status(200).json(saved);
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
      lastSyncedBridgeEvent:
        incoming.lastSyncedBridgeEvent !== undefined
          ? incoming.lastSyncedBridgeEvent
          : existing.lastSyncedBridgeEvent,
      updatedAt: Date.now(),
    };

    await writeStoredState(merged);
    return res.status(200).json({ ok: true, storage: getKvConfig() ? 'kv' : 'tmp-memory' });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
