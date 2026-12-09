/* HALO — persisted user state (localStorage). The storage key and shape are kept
   compatible with earlier HALO versions so existing libraries keep working. */
'use strict';

const STORAGE_KEY = 'afterglow_mobile_v1';
const PERSISTED_SOURCES = new Set(['catalog', 'peer', 'spotify', 'soundcloud', 'musicbrainz']);
const RESTORABLE_PREFIX = /^(apple|spotify|shared|soundcloud|mb)-/;
const INITIAL_STATE = {
  started: false, onboarded: false, introSeen: false, tasteMode: 'songs',
  selected: [], seedGenres: [], saved: [], savedGenres: [], notes: {}, questions: [],
  connectionHistory: [], journey: [], discoverCycle: 0, tab: 'map', catalogTracks: [],
  dailyAnswers: {}, lastVisitDate: '', shareLive: false, digFolders: [],
  landingSeen: false,              // v120: the start page has been passed once
  helper: {seen: [], off: false}   // firefly helper: messages already shown, auto-bubbles turned off
};

const state = (() => {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (_) { /* corrupt store → fresh start */ }
  const s = structuredClone(INITIAL_STATE);
  if (!stored || !Array.isArray(stored.selected)) return s;
  Object.assign(s, stored);
  for (const k of ['savedGenres', 'seedGenres', 'digFolders', 'questions', 'connectionHistory', 'journey']) if (!Array.isArray(s[k])) s[k] = [];
  if (!s.helper || typeof s.helper !== 'object' || !Array.isArray(s.helper.seen)) s.helper = {seen: [], off: false};
  for (const k of ['notes', 'dailyAnswers', 'discLayout']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  // Re-register catalogue tracks the library refers to.
  for (let t of stored.catalogTracks || []) {
    if (!t || typeof t.id !== 'string' || !RESTORABLE_PREFIX.test(t.id) || typeof t.title !== 'string' || typeof t.artist !== 'string' || TRACK_BY_ID[t.id]) continue;
    // Older saves may hold a store genre in another language (e.g. 韓國流行樂) → translate or drop it.
    if (t.genreLabel && t.genreLabel !== UNKNOWN_GENRE) { const fixed = storeGenreName(t.genreLabel); if (fixed !== t.genreLabel) t = {...t, genreLabel: fixed || UNKNOWN_GENRE, genreSource: fixed ? t.genreSource : 'unverified'}; }
    registerTrack({...t, genre: t.source === 'catalog' && t.genreLabel ? detectGenre(t.genreLabel) : 'unclassified',
      genreSource: t.genreSource || (t.source === 'catalog' ? 'apple' : 'unverified')});
  }
  s.selected = s.selected.filter(id => TRACK_BY_ID[id]);
  s.saved = (s.saved || []).filter(id => TRACK_BY_ID[id]);
  s.journey = s.journey.filter(j => TRACK_BY_ID[j.track]);
  s.digFolders = s.digFolders.filter(f => f && f.id).map(f => ({...f, trackIds: Array.isArray(f.trackIds) ? f.trackIds : []}));
  delete s.sharedNotes; delete s.recentProfiles; // retired fields (notes are always private)
  return s;
})();

const isNewDay = state.onboarded && state.lastVisitDate !== localDay();
if (isNewDay) state.tab = 'map';
state.lastVisitDate = localDay();
/* Deep link from the presentation site: ?tab=map|search|genre|archive opens that screen (after setup). */
(() => {
  try {
    const u = new URL(location.href); const t = u.searchParams.get('tab');
    if (t && ['map', 'search', 'genre', 'archive'].includes(t)) state.tab = t;
    if (u.searchParams.has('tab')) { u.searchParams.delete('tab'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
  } catch (_) {}
})();

/* Only catalogue tracks the user actually references are stored. */
function referencedCatalogTracks() {
  const ids = new Set([...state.selected, ...state.saved, ...Object.values(state.dailyAnswers).map(a => a?.trackId).filter(Boolean)]);
  const notedKeys = new Set(Object.entries(state.notes).filter(([, v]) => String(v || '').trim()).map(([k]) => k));
  const out = [];
  for (const t of TRACKS) {
    if (!PERSISTED_SOURCES.has(t.source)) continue;
    if (ids.has(t.id) || (notedKeys.size && notedKeys.has(songKey(t)))) out.push({...t});
  }
  return out;
}

const persistListeners = [];
let persistTimer = 0;
function persist() {
  clearTimeout(persistTimer); persistTimer = 0;
  state.catalogTracks = referencedCatalogTracks();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { return false; }
  for (const fn of persistListeners) fn();
  return true;
}
/* Coalesces bursts of changes (e.g. several saves in a row) into one write. */
function persistSoon() {
  if (!persistTimer) persistTimer = setTimeout(persist, 0);
}

const libraryKeys = () => new Set(state.saved.map(id => songKey(TRACK_BY_ID[id])).filter(Boolean));
const tasteTracks = () => [...new Set([...state.selected, ...state.saved])].map(id => TRACK_BY_ID[id]).filter(Boolean);
const isOwned = t => { const k = songKey(t); return tasteTracks().some(o => songKey(o) === k); };
const isSavedSong = t => libraryKeys().has(songKey(t));
