/* HALO — shared utilities. Loaded first; everything here is dependency-free. */
'use strict';

const $ = id => document.getElementById(id);
const IS_FILE = location.protocol === 'file:';
const coarsePointer = () => matchMedia('(pointer:coarse)').matches;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const ESC_MAP = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);

/* Case/diacritic-insensitive comparison key. Keeps Hangul, Latin letters and digits. */
const normalizeCache = new Map();
function normalize(s) {
  const raw = String(s || '');
  let out = normalizeCache.get(raw);
  if (out !== undefined) return out;
  out = raw.normalize('NFKC').toLocaleLowerCase('en-US')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    // v120: keep letters and digits of every script (before: only a-z, 0-9 and Hangul, so Japanese and
    // Chinese titles became empty and could never match a search result or an official preview).
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (normalizeCache.size > 30000) normalizeCache.clear();   // bounded memo; strings repeat a lot
  normalizeCache.set(raw, out);
  return out;
}
const hasHangul = s => /[가-힣]/.test(String(s || ''));

/* Stable hash used for stored track ids ("editorial-…", "shared-…"). Do not change. */
function stableStringHash(s) {
  return [...String(s)].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
}
/* FNV-1a; used only for visual seeds (positions, phases). */
function fnvHash(value) {
  let v = 2166136261;
  for (const c of String(value || '')) { v ^= c.charCodeAt(0); v = Math.imul(v, 16777619); }
  return v >>> 0;
}

function safeUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : null; } catch (_) { return null; }
}

function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayIndex(list) {
  const [y, m, d] = localDay().split('-').map(Number);
  const offset = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return ((offset % list.length) + list.length) % list.length;
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter(item => {
    const k = keyFn(item);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* Bounded Map: oldest entries are evicted first. */
class LruMap extends Map {
  constructor(limit) { super(); this.limit = limit; }
  set(key, value) {
    if (this.has(key)) this.delete(key);
    super.set(key, value);
    while (this.size > this.limit) this.delete(this.keys().next().value);
    return this;
  }
}

async function fetchJSON(url, {timeout = 8000, ...options} = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const response = await fetch(url, {headers: {Accept: 'application/json'}, ...options, signal: ctrl.signal});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}

/* Coalesces many calls in one frame into a single callback. */
function frameBatch(fn) {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fn(); });
  };
}

/* Analytics (Microsoft Clarity): only the event name is sent — never titles, artists, text or ids. */
function clarityEvent(name) {
  try { if (typeof window.clarity === 'function') window.clarity('event', name); } catch (_) {}
}
