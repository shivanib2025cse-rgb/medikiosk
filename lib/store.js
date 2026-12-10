// Where MediKiosk keeps its data.
//  - With Supabase connected: in the Supabase table "medikiosk_state" (see supabase.sql)
//  - On Vercel with Upstash Redis connected: in Redis (shared by every request, survives redeploys)
//  - Running locally (node server.js): in data/db.json
//  - On Vercel without Redis: in memory only (resets often) — a warning is logged
const fs = require('fs');
const path = require('path');

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_KEY = process.env.MEDIKIOSK_DB_KEY || 'medikiosk:db';

// Accepts "https://xyz.supabase.co" or "https://xyz.supabase.co/rest/v1/"
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '')
  .trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const SUPABASE_TABLE = 'medikiosk_state';
const SUPABASE_ROW = 'main';

const ON_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let memoryDb = null;
let warned = false;

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function withCounters(data, seed) {
  data.counters = Object.assign({}, seed.counters, data.counters || {});
  return data;
}

async function redis(command) {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command)
  });
  if (!res.ok) throw new Error(`Redis error ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.error) throw new Error(`Redis error: ${json.error}`);
  return json.result;
}

// Supabase REST API (server-side only: the secret key never reaches the browser)
async function supabase(method, query, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}${query}`, {
    method,
    headers: Object.assign({
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    }, SUPABASE_KEY.startsWith('eyJ') ? { Authorization: `Bearer ${SUPABASE_KEY}` } : {}), // legacy JWT keys also go in Authorization
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) throw new Error(`Supabase error ${res.status}: ${await res.text()}`);
  return method === 'GET' ? res.json() : null;
}

async function load(seed) {
  if (SUPABASE_URL && SUPABASE_KEY) {
    const rows = await supabase('GET', `?id=eq.${SUPABASE_ROW}&select=data`);
    return withCounters(rows.length && rows[0].data ? rows[0].data : clone(seed), seed);
  }

  if (REDIS_URL && REDIS_TOKEN) {
    const raw = await redis(['GET', REDIS_KEY]);
    return withCounters(raw ? JSON.parse(raw) : clone(seed), seed);
  }

  if (ON_VERCEL) {
    if (!warned) {
      console.warn('MediKiosk: no database connected — data is kept in memory and will reset. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel environment variables.');
      warned = true;
    }
    if (!memoryDb) memoryDb = clone(seed);
    return memoryDb;
  }

  try {
    if (fs.existsSync(DB_FILE)) return withCounters(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')), seed);
  } catch (err) {
    console.error('Could not read data/db.json, starting from seed data:', err.message);
  }
  if (!memoryDb) memoryDb = clone(seed);
  return memoryDb;
}

async function save(db) {
  if (SUPABASE_URL && SUPABASE_KEY) {
    await supabase('POST', '?on_conflict=id', { id: SUPABASE_ROW, data: db, updated_at: new Date().toISOString() });
    return;
  }
  if (REDIS_URL && REDIS_TOKEN) {
    await redis(['SET', REDIS_KEY, JSON.stringify(db)]);
    return;
  }
  memoryDb = db;
  if (ON_VERCEL) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('Failed to save data:', err.message);
  }
}

function describe() {
  if (SUPABASE_URL && SUPABASE_KEY) return 'Supabase';
  if (REDIS_URL && REDIS_TOKEN) return 'Upstash Redis';
  if (ON_VERCEL) return 'memory only (connect Supabase or Upstash Redis to keep data)';
  return DB_FILE;
}

module.exports = { load, save, describe };
