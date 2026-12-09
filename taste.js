/* HALO — taste matching and recommendation "lights".
   Similarity is a ranking estimate from catalogue metadata (shared detailed genres,
   same artist / release), never a claim that audio was analysed. */
'use strict';

/* Songs that demonstrably carry a genre: editorial seeds first, then any confirmed track. */
function genreReferenceTracks(label, id) {
  const genre = canonicalGenreName(GENRES[id]?.name || label), k = normalize(genre);
  const out = [], seen = new Set();
  const push = t => { const sk = songKey(t); if (!seen.has(sk)) { seen.add(sk); out.push(t); } };
  for (const [title, artist] of GENRE_SEED_INDEX.get(k)?.songs || []) {
    const t = TRACKS.find(x => normalize(x.title) === normalize(title) && canonicalArtist(x.artist) === canonicalArtist(artist));
    if (t && trackGenreKeys(t).includes(k)) push(t);
  }
  for (const t of TRACKS) if (trackGenreKeys(t).includes(k)) push(t);
  return out;
}

function matchingAnchors() {
  const owned = tasteTracks();
  if (owned.length) return owned;
  const sample = [];
  for (const label of state.seedGenres) {
    const exact = genreReferenceTracks(label).slice(0, 3);
    sample.push(...(exact.length ? exact : TRACKS.filter(t => normalize(actualGenre(t)) === normalize(label)).slice(0, 2)));
  }
  return uniqueBy(sample, songKey);
}

function relatedDetailedGenre(a, b) {
  const bb = detailedGenres(b).map(g => normalize(canonicalGenreName(g)));
  return detailedGenres(a).some(ga => (GENRE_RELATIONS[canonicalGenreName(ga)] || []).some(([related]) => bb.includes(normalize(related))));
}
const sameRelease = (a, b) => a.collectionId != null && b.collectionId != null && String(a.collectionId) === String(b.collectionId) && canonicalArtist(a.artist) === canonicalArtist(b.artist);

function similarity(a, b) {
  if (!a || !b) return 0;
  const af = trackFeatures(a), bf = trackFeatures(b);
  if (af.key === bf.key) return 0;
  let score = 0;
  for (const g of af.genres) if (bf.genreSet.has(g)) score += 28;
  if (relatedDetailedGenre(a, b)) score += 9;
  if (af.artist === bf.artist) score += 19;
  if (sameRelease(a, b)) score += 15;
  return Math.min(125, score);
}
function tasteScore(t, mine, chosenGenres) {
  let best = 0;
  for (const owned of mine) best = Math.max(best, similarity(owned, t));
  return best + Math.min(16, detailedGenres(t).filter(g => chosenGenres.has(g)).length * 8);
}
function matchEvidence(anchor, t) {
  const shared = detailedGenres(anchor).filter(g => detailedGenres(t).includes(g));
  if (shared.length) return '세부 장르 · ' + shared.slice(0, 2).join(' · ');
  if (sameRelease(anchor, t)) return '같은 앨범의 다른 곡';
  if (canonicalArtist(anchor.artist) === canonicalArtist(t.artist)) return '같은 아티스트의 다른 곡';
  if (relatedDetailedGenre(anchor, t)) return '가까운 세부 장르';
  return '';
}
function bestEvidence(t, anchors) {
  return anchors.map(a => ({label: matchEvidence(a, t), score: similarity(a, t)})).filter(v => v.label).sort((a, b) => b.score - a.score)[0]?.label || '';
}

/* Daily answers nudge discovery toward the confirmed genres of recently chosen songs. */
function dailySignals() {
  const days = Object.entries(state.dailyAnswers).filter(([, e]) => e?.trackId || e?.song).sort(([a], [b]) => b.localeCompare(a)).slice(0, 4);
  const weights = new Map();
  days.forEach(([, entry], i) => {
    const chosen = TRACK_BY_ID[entry.trackId] || entry.song;
    if (!chosen) return;
    for (const g of detailedGenres(chosen)) { const k = normalize(g); if (k) weights.set(k, (weights.get(k) || 0) + 30 / (1 + i * .6)); }
  });
  return {weights, hash: stableStringHash(JSON.stringify(days.map(([d, e]) => [d, e.trackId, e.song?.title]))), active: weights.size > 0};
}
const dailyScore = (t, signals) => signals.active ? Math.min(30, Math.max(0, ...detailedGenres(t).map(g => signals.weights.get(normalize(g)) || 0))) : 0;

/* Saved songs grow more influential; recent saves get a modest temporary boost. */
function songWeight(id) {
  if (state.selected.includes(id) || !state.saved.includes(id)) return 1;
  const dates = state.journey.filter(j => j.track === id).map(j => Date.parse(j.date || '')).filter(Number.isFinite);
  const age = dates.length ? Math.max(0, (Date.now() - Math.max(...dates)) / 86400000) : 60;
  return Math.round((1.35 + .35 * Math.max(0, 1 - age / 30)) * 100) / 100;
}

const LIGHT_MODES = [
  {kind: 'near'}, {kind: 'new-artist'}, {kind: 'near'}, {kind: 'adjacent'}, {kind: 'recent'}, {kind: 'far'}
];
/* Builds 10–14 recommendation lights, each holding up to four new songs. */
function buildTasteLights() {
  const mine = matchingAnchors();
  if (!mine.length) return [];
  const liked = new Set([...mine.map(songKey), ...libraryKeys()]), likedArtists = new Set(mine.map(t => canonicalArtist(t.artist)));
  const chosenGenres = new Set([...state.savedGenres, ...state.seedGenres].map(normalize));
  const signals = dailySignals();
  const quality = x => (x?.previewUrl ? 3 : 0) + (x?.artworkUrl ? 2 : 0) + (x?.source === 'catalog' ? 1 : 0);
  const pool = new Map();
  for (const t of TRACKS) {
    if (!t?.title || !t.artist || !isEligibleTrack(t)) continue;
    const k = songKey(t);
    if (!k || liked.has(k)) continue;
    const prev = pool.get(k);
    if (!prev || quality(t) > quality(prev)) pool.set(k, t);
  }
  const seed = stableStringHash(mine.map(songKey).join('~') + '|' + state.savedGenres.slice().sort().join('|') + '|' + signals.hash);
  const jitter = key => stableStringHash(key + seed) % 1000;
  const all = [...pool.values()].map(t => ({
    t, key: songKey(t), score: tasteScore(t, mine, chosenGenres) + dailyScore(t, signals),
    isOther: !likedArtists.has(canonicalArtist(t.artist)),
    differentGenre: mine.every(o => !detailedGenres(o).some(g => detailedGenres(t).includes(g)))
  })).sort((a, b) => b.score - a.score || Number(b.isOther) - Number(a.isOther) || jitter(a.key) - jitter(b.key));
  // Bound the expensive pairwise work while reserving room for artist diversity.
  const ranked = all.slice(0, 190), artistSeen = new Set(ranked.map(x => canonicalArtist(x.t.artist)));
  for (const item of all) {
    if (ranked.length >= 290) break;
    const a = canonicalArtist(item.t.artist);
    if (!artistSeen.has(a)) { artistSeen.add(a); ranked.push(item); }
  }
  if (!ranked.length) return [];
  const anchors = [...mine.slice(0, 3), ...mine.slice(-2)];
  const hasOtherArtist = ranked.some(x => x.isOther);
  const local = new Map([...new Map(anchors.map(a => [a.id, a])).values()].map(a => [a.id, ranked.map(item => similarity(a, item.t))]));
  const noise = new Map();
  const usedLead = new Set(), usedAnywhere = new Map(), lights = [];
  const value = (item, index, mode, anchor) => {
    const near = local.get(anchor.id)?.[index] ?? 0, strength = item.score;
    let v = strength + near * .36;
    if (mode.kind === 'new-artist') v += item.isOther ? 25 : -24;
    if (mode.kind === 'adjacent') v += (item.isOther ? 15 : -12) + (item.differentGenre ? 9 : 0);
    if (mode.kind === 'recent') v += near * .9;
    if (mode.kind === 'far') v += (item.isOther ? 16 : -9) + (item.differentGenre ? 13 : 0) - strength * .44;
    if (mode.kind === 'near') v += item.isOther ? 6 : 1;
    if (item.score === 0) v -= 11;
    v -= (usedAnywhere.get(item.key) || 0) * 12;
    if (!noise.has(mode.kind)) noise.set(mode.kind, ranked.map(it => ((stableStringHash(it.key + '|' + mode.kind + '|' + seed) % 100) / 100) * 1.3));
    return v + noise.get(mode.kind)[index];
  };
  const count = Math.min(14, Math.max(10, Math.ceil(ranked.length / 6)));
  for (let i = 0; i < count; i++) {
    const mode = LIGHT_MODES[i % LIGHT_MODES.length];
    const anchor = mode.kind === 'recent' ? (mine.at(-1) || mine[0]) : anchors[i % anchors.length];
    const songs = [], keys = new Set(), artists = new Set();
    for (let slot = 0; slot < 4; slot++) {
      let winner = null, best = -Infinity;
      ranked.forEach((item, index) => {
        if (keys.has(item.key)) return;
        const artist = canonicalArtist(item.t.artist);
        if (!songs.length && (usedLead.has(item.key) || (hasOtherArtist && likedArtists.has(artist)))) return;
        if (songs.length && artists.has(artist) && ranked.length > 7) return;
        if (songs.length === 1 && likedArtists.has(artist) && hasOtherArtist) return;
        const v = value(item, index, mode, anchor);
        if (v > best) { best = v; winner = item; }
      });
      if (!winner) break;
      songs.push(winner.t); keys.add(winner.key); artists.add(canonicalArtist(winner.t.artist));
    }
    if (!songs.length) continue;
    usedLead.add(songKey(songs[0]));
    for (const t of songs) usedAnywhere.set(songKey(t), (usedAnywhere.get(songKey(t)) || 0) + 1);
    const evidence = bestEvidence(songs[0], mine);
    lights.push({id: 'taste-' + i, songs: songs.map(t => t.id), anchor: anchor.id, score: Math.round(ranked[0]?.score || 0),
      reason: evidence ? evidence + '에서 이어진 음악' : '새로운 음악 탐색 · 비슷한 소리 확인 전'});
  }
  return lights;
}

let lightsCache = {key: '', value: []};
const invalidateLights = () => { lightsCache.key = ''; if (typeof liveCache !== 'undefined') liveCache.key = ''; };
/* Every light leads with a different song: the same song never shows up as two lights. */
function distinctLeads(lights) {
  const used = new Set(), leads = new Map();
  const options = lights.map(p => lightSongs(p));
  // Lights with the fewest songs choose first, so a one-song light is not left without its song.
  [...lights.keys()].sort((a, b) => options[a].length - options[b].length || a - b).forEach(i => {
    // v120: a light starts with a song that can actually be heard, when it has one.
    const free = options[i].filter(t => !used.has(songKey(t)));
    const lead = free.find(t => !t.noPreview && !t.previewQuickMiss) || free.find(t => !t.noPreview) || free[0];
    if (lead) { used.add(songKey(lead)); leads.set(i, lead); }
  });
  return lights.map((p, i) => {
    const lead = leads.get(i);
    if (!lead) return p.isLiveUser ? (options[i].length ? {...p, sharedLead: true} : p) : null;   // real people stay
    return {...p, songs: [lead.id, ...p.songs.filter(id => id !== lead.id)]};
  }).filter(Boolean);
}
let liveCache = {key: '', value: []};
function currentLights() {
  const key = [Live.connected ? 'live' + Live.version : 'local', TRACKS.length, ...state.selected, ...state.saved, ...state.savedGenres, ...state.seedGenres, JSON.stringify(state.dailyAnswers)].join('|');
  if (Live.connected) {
    if (liveCache.key !== key) liveCache = {key, value: distinctLeads(Live.matches())};
    return liveCache.value;
  }
  if (lightsCache.key !== key) lightsCache = {key, value: distinctLeads(buildTasteLights())};
  return lightsCache.value;
}
const findLight = id => currentLights().find(p => p.id === id);

/* Songs a light can still introduce (never ones already chosen or saved). */
function lightSongs(p) {
  const excluded = new Set([...tasteTracks().map(songKey), ...libraryKeys()]), seen = new Set();
  return (p?.songs || []).map(id => TRACK_BY_ID[id]).filter(t => {
    if (!isEligibleTrack(t)) return false;
    const k = songKey(t);
    if (excluded.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
/* A light's colour is the genre family of the song it shows first (what the listener will hear). */
function lightColorGroup(p) {
  const lead = lightSongs(p)[0];
  const fromLead = lead ? familyFromTags([...confirmedGenreTags(lead), ...(lead.artistGenres || [])]) : 'unknown';
  if (fromLead !== 'unknown') return fromLead;
  if (p?.isLiveUser) return Live.userColorGroup(p.id);
  const fromSongs = familyFromTags(lightSongs(p).slice(0, 8).flatMap(t => [...confirmedGenreTags(t), ...(t.artistGenres || [])]));
  if (fromSongs !== 'unknown' || !lead) return fromSongs;
  // v120: until the store confirms it, HALO's own curated genre for the song colours the light (no grey wait).
  return ['starter', 'genre-editorial', 'seed'].includes(lead.source)
    ? familyFromTags([lead.genreLabel, ...(lead.relatedGenres || []), String(lead.genre || '').replace(/-/g, ' ')].filter(Boolean)) : 'unknown';
}

/* Pulls more catalogue around the user's taste (their artists + editorially related artists). */
const enrichedKeys = new Set();
let enriching = null;
function enrichTaste() {
  if (enriching) return enriching;
  enriching = (async () => {
    const taste = tasteTracks();
    const chosen = uniqueBy([...taste.slice(0, 3), ...taste.slice(-2)], songKey);
    const byArtist = new Map(chosen.map(t => [t.artistId ? 'id:' + t.artistId : 'name:' + normalize(t.artist), t]));
    for (const [k, anchor] of byArtist) {
      if (enrichedKeys.has(k)) continue;
      enrichedKeys.add(k);
      try {
        const rows = anchor.artistId
          ? (await Apple.lookup({id: String(anchor.artistId), entity: 'song', limit: '130', country: 'US'})).results.filter(r => String(r.artistId) === String(anchor.artistId))
          : (await Apple.search({term: anchor.artist, entity: 'song', attribute: 'artistTerm', country: 'US', limit: '120'})).results.filter(r => normalize(r.artistName) === normalize(anchor.artist));
        rows.filter(r => r.trackId && r.kind === 'song').slice(0, 100).forEach(addCatalogTrack);
      } catch (_) { enrichedKeys.delete(k); }
    }
    const names = new Set(chosen.map(t => normalize(t.artist))), related = [];
    for (const t of chosen) for (const label of [t.genreLabel, GENRES[t.genre]?.name, ...(t.relatedGenres || [])].filter(Boolean)) {
      const entry = Object.entries(GENRE_ARTISTS).find(([key]) => normalize(key) === normalize(label));
      for (const name of entry ? entry[1].split('|') : []) if (!names.has(normalize(name)) && !related.some(a => normalize(a) === normalize(name))) related.push(name);
    }
    for (const artist of related.slice(0, 2)) {
      const k = 'related:' + normalize(artist);
      if (enrichedKeys.has(k)) continue;
      enrichedKeys.add(k);
      try {
        const {results} = await Apple.search({term: artist, entity: 'song', attribute: 'artistTerm', country: 'US', limit: '85'});
        results.filter(r => r.trackId && r.kind === 'song' && normalize(r.artistName) === normalize(artist)).slice(0, 45).forEach(addCatalogTrack);
      } catch (_) { enrichedKeys.delete(k); }
    }
    invalidateLights();
  })().finally(() => { enriching = null; });
  return enriching;
}
