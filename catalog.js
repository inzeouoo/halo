/* HALO — music catalogue access: Apple (via Netlify proxy, JSONP fallback), Spotify,
   MusicBrainz; plus the progressive search engine and preview lookup. */
'use strict';

/* ======================================================================
   Apple iTunes Search API
   ====================================================================== */
const Apple = (() => {
  const PROXY = '/.netlify/functions/apple-catalog';
  const cache = new LruMap(260);
  const CACHE_MS = 5 * 60 * 1000;
  let proxyDownUntil = 0;
  // Concurrency limit: bursts of parallel lookups are queued instead of flooding the network.
  let active = 0;
  const waiting = [];
  const limited = fn => new Promise((resolve, reject) => {
    const run = () => {
      active++;
      fn().then(resolve, reject).finally(() => { active--; waiting.shift()?.(); });
    };
    active < 10 ? run() : waiting.push(run);
  });

  function jsonp(params, type) {
    return new Promise((resolve, reject) => {
      const name = 'haloCb' + Math.random().toString(36).slice(2);
      const script = document.createElement('script');
      let done = false;
      const finish = (err, value) => {
        if (done) return;
        done = true; clearTimeout(timer); script.remove();
        try { delete window[name]; } catch (_) { window[name] = undefined; }
        err ? reject(err) : resolve(value);
      };
      const timer = setTimeout(() => finish(new Error('검색 시간 초과')), 8500);
      window[name] = data => finish(null, data);
      script.onerror = () => finish(new Error('음악 검색 연결 실패'));
      script.src = `https://itunes.apple.com/${type}?` + new URLSearchParams({...params, callback: name});
      document.head.appendChild(script);
    });
  }
  let proxyFails = 0;
  async function network(params, type) {
    if (IS_FILE || Date.now() < proxyDownUntil) return jsonp(params, type);
    try {
      const data = await fetchJSON(PROXY + '?' + new URLSearchParams({...params, action: type}), {timeout: 9000});
      proxyFails = 0;
      return data;
    } catch (_) {
      // v121: one slow answer (often the Japan store) used to switch EVERY search to the slow fallback for 90 s,
      // which made all songs look missing. Now only 3 failures in a row do, and only for 30 s.
      if (++proxyFails >= 3) { proxyDownUntil = Date.now() + 30 * 1000; proxyFails = 0; }
      return jsonp(params, type);
    }
  }
  function request(params, type) {
    const key = type + '|' + new URLSearchParams(params);
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
    const promise = limited(() => network(params, type)).then(d => ({results: Array.isArray(d?.results) ? d.results : []}));
    cache.set(key, {at: Date.now(), promise});
    promise.catch(() => { if (cache.get(key)?.promise === promise) cache.delete(key); });
    return promise;
  }
  const settledResults = list => list.filter(r => r.status === 'fulfilled').flatMap(r => r.value.results);
  return {
    search: params => request({media: 'music', ...params}, 'search'),
    lookup: params => request(params, 'lookup'),
    /* Runs the same request across storefronts; returns merged rows and whether every call failed. */
    async across(countries, params, type = 'search') {
      const settled = await Promise.allSettled(countries.map(country => request(type === 'search' ? {media: 'music', ...params, country} : {...params, country}, type)));
      return {rows: settledResults(settled), failed: settled.every(r => r.status === 'rejected')};
    },
    forget(fragment) { for (const k of [...cache.keys()]) if (k.includes(fragment)) cache.delete(k); }
  };
})();

/* ======================================================================
   Spotify (server function; metadata + track links only)
   ====================================================================== */
const Spotify = (() => {
  const cache = new LruMap(60);
  let status = 'unknown';
  async function search(query, page = 0) {
    const q = String(query || '').trim();
    if (q.length < 2 || IS_FILE || status === 'unconfigured') return [];
    const key = normalize(q) + '|' + page;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < 7 * 60 * 1000) return hit.items;
    try {
      const data = await fetchJSON('/.netlify/functions/spotify-search?' + new URLSearchParams({q, page: String(page)}), {timeout: 8500});
      if (!data.enabled) { status = 'unconfigured'; return []; }
      status = 'connected';
      const items = (Array.isArray(data.items) ? data.items : []).filter(r => r?.trackName && r.artistName && r.spotifyUrl);
      cache.set(key, {at: Date.now(), items});
      return items;
    } catch (_) { status = 'unavailable'; return []; }
  }
  return {search, get connected() { return status === 'connected'; }};
})();

/* ======================================================================
   MusicBrainz (1 request / ~1.1 s as the service asks)
   ====================================================================== */
const MusicBrainz = (() => {
  let chain = Promise.resolve(), last = 0;
  function json(url, timeout = 11000) {
    const run = async () => {
      const wait = Math.max(0, 1100 - (Date.now() - last));
      if (wait) await sleep(wait);
      last = Date.now();
      return fetchJSON(url, {timeout});
    };
    const next = chain.then(run, run);
    chain = next.catch(() => {});
    return next;
  }
  const topGenres = list => (list || []).filter(x => x.name && Number(x.count || 0) > 0)
    .sort((a, b) => Number(b.count) - Number(a.count)).slice(0, 5).map(x => x.name);
  const artistGenreCache = new Map();
  function artistGenres(mbid) {
    if (!artistGenreCache.has(mbid)) artistGenreCache.set(mbid, json('https://musicbrainz.org/ws/2/artist/' + encodeURIComponent(mbid) + '?inc=genres&fmt=json', 8000).then(d => topGenres(d.genres)).catch(() => []));
    return artistGenreCache.get(mbid);
  }
  const genreCache = new Map();
  /* Detailed community genres for a song: the recording's own tags, else its album's, else the
     artist's. Resolves to {genres, level: 'recording' | 'album' | 'artist' | ''}. Exact title + artist only. */
  function trackGenres(t) {
    const key = songKey(t);
    if (genreCache.has(key)) return genreCache.get(key);
    const task = (async () => {
      const q = `recording:"${String(t.title).replace(/["\\]/g, ' ')}" AND artist:"${String(t.artist).replace(/["\\]/g, ' ')}"`;
      const found = await json('https://musicbrainz.org/ws/2/recording/?' + new URLSearchParams({query: q, fmt: 'json', limit: '5'}), 8000);
      const sameArtist = x => (x['artist-credit'] || []).find(c => typeof c === 'object' && canonicalArtist(c.name || c.artist?.name || '') === canonicalArtist(t.artist));
      const match = (found.recordings || []).find(x => canonicalTitle(x.title) === canonicalTitle(t.title) && sameArtist(x));
      if (!match) return {genres: [], level: ''};
      const detail = await json('https://musicbrainz.org/ws/2/recording/' + encodeURIComponent(match.id) + '?inc=genres&fmt=json', 8000);
      let genres = topGenres(detail.genres);
      if (genres.length) return {genres, level: 'recording'};
      const group = (match.releases || []).map(r => r['release-group']).find(g => g?.id);
      if (group) {
        genres = topGenres((await json('https://musicbrainz.org/ws/2/release-group/' + encodeURIComponent(group.id) + '?inc=genres&fmt=json', 8000).catch(() => ({}))).genres);
        if (genres.length) return {genres, level: 'album'};
      }
      const artistId = sameArtist(match)?.artist?.id;
      genres = artistId ? await artistGenres(artistId) : [];
      return {genres, level: genres.length ? 'artist' : ''};
    })().catch(() => ({genres: [], level: ''}));
    genreCache.set(key, task);
    return task;
  }
  /* Catalogue names for an artist typed in another script (e.g. "이하이" → "LEE HI"), from MusicBrainz aliases. */
  const nameCache = new Map();
  function artistNames(query) {
    const q = normalize(query);
    if (q.length < 2) return Promise.resolve([]);
    if (nameCache.has(q)) return nameCache.get(q);
    const clean = String(query).replace(/["\\]/g, ' ').trim();
    const task = json('https://musicbrainz.org/ws/2/artist/?' + new URLSearchParams({query: `alias:"${clean}" OR artist:"${clean}"`, fmt: 'json', limit: '8'}), 8000).then(d => {
      const names = [];
      for (const a of d.artists || []) {
        if (Number(a.score || 0) < 85) continue;
        const all = [a.name, a['sort-name'], ...(a.aliases || []).map(x => x.name)].filter(Boolean);
        if (!all.some(n => normalize(n) === q)) continue;
        // Prefer the Latin-script name stores use; keep the primary name too.
        const latin = all.filter(n => /[a-z]/i.test(n) && !hasHangul(n));
        for (const n of [a.name, ...latin]) if (n && !names.some(x => normalize(x) === normalize(n)) && normalize(n) !== q) names.push(n);
        if (names.length >= 3) break;
      }
      return names.slice(0, 3);
    }).catch(() => []);
    nameCache.set(q, task);
    return task;
  }
  let genreNamesLoaded = false;
  async function loadGenreNames() {
    if (genreNamesLoaded) return false;
    genreNamesLoaded = true;
    try {
      const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 7000);
      const r = await fetch('https://musicbrainz.org/ws/2/genre/all?fmt=txt', {signal: ctrl.signal});
      clearTimeout(timer);
      if (!r.ok) throw new Error('unavailable');
      const present = new Set(GENRE_CATALOG.map(normalize));
      for (const name of (await r.text()).split('\n').map(v => v.trim()).filter(v => v.length > 1 && v.length < 95)) {
        const k = normalize(name);
        if (k && !present.has(k)) { GENRE_CATALOG.push(name); present.add(k); }
      }
      GENRE_CATALOG.sort((a, b) => a.localeCompare(b, 'en'));
      return true;
    } catch (_) { genreNamesLoaded = false; return false; }
  }
  return {json, trackGenres, artistNames, loadGenreNames, artistGenres};
})();


/* ======================================================================
   Query understanding & ranking
   ====================================================================== */
const STYLE_WORDS = new Set(['electronic', 'techno', 'house', 'drum and bass', 'ambient', 'shoegaze']);
/* Alias keys are compared normalised and also without spaces ("엔시티 127" = "엔시티127"). */
const ALIAS_INDEX = new Map();
for (const [k, v] of Object.entries(SEARCH_ALIASES)) {
  const n = normalize(k);
  if (!n || n === normalize(v)) continue;
  if (!ALIAS_INDEX.has(n)) ALIAS_INDEX.set(n, v);
  const tight = n.replace(/\s+/g, '');
  if (!ALIAS_INDEX.has(tight)) ALIAS_INDEX.set(tight, v);
}
const ALIAS_KEYS = [...ALIAS_INDEX.keys()].filter(k => k.length >= 2).sort((a, b) => b.length - a.length);
const KNOWN_ARTISTS = [...new Set([...ALIAS_INDEX.values()].filter(x => x && x.length >= 3 && !STYLE_WORDS.has(normalize(x))))]
  .sort((a, b) => b.length - a.length);
const aliasOf = q => { const n = normalize(q); return ALIAS_INDEX.get(n) || ALIAS_INDEX.get(n.replace(/\s+/g, '')) || ''; };
const tokenRe = key => new RegExp('(^|\\s)' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'ig');
/* Korean-name suggestions while typing: "이하" → LEE HI (이하이). */
function aliasSuggestions(q, limit = 4) {
  const n = normalize(q);
  if (!n || !hasHangul(n)) return [];
  const out = [];
  for (const [k, v] of ALIAS_INDEX) {
    if (k.startsWith(n) && k !== n && !out.some(x => normalize(x.name) === normalize(v))) out.push({name: v, ko: k});
    if (out.length >= limit) break;
  }
  return out;
}

/* Literal search phrases: the query, its alias, aliases substituted inside it, and two-word swaps. */
function searchPhrases(q, extra = []) {
  const term = String(q || '').trim().replace(/\s+/g, ' '), norm = normalize(term);
  if (!term) return [];
  const variants = [term, norm];
  const whole = aliasOf(norm);
  if (whole) variants.push(whole);
  for (const key of ALIAS_KEYS) {
    if (!(norm.startsWith(key + ' ') || norm.endsWith(' ' + key) || norm.includes(' ' + key + ' '))) continue;
    const replaced = norm.replace(tokenRe(key), (_, pre) => pre + ALIAS_INDEX.get(key)).trim();
    if (replaced !== norm) variants.push(replaced);
  }
  variants.push(...extra);
  for (const v of variants.slice()) {
    const words = v.split(/\s+/).filter(Boolean);
    if (words.length === 2) variants.push(words[1] + ' ' + words[0]);
  }
  return [...new Map(variants.filter(Boolean).map(v => [normalize(v), v])).values()];
}
/* "<artist> <title>" — only when a known artist name is an explicit prefix. */
function explicitArtistOf(q, extraNames = []) {
  const n = normalize(q);
  for (const artist of [...extraNames, ...KNOWN_ARTISTS]) {
    const a = normalize(artist);
    if (a.length >= 3 && n.startsWith(a + ' ')) return artist;
  }
  const alias = ALIAS_KEYS.find(k => n.startsWith(k + ' '));
  return alias ? ALIAS_INDEX.get(alias) : '';
}
function queryContext(q, extraArtists = []) {
  const ctx = {q, norm: normalize(q), extra: [], hangul: hasHangul(q), koreanArtists: new Set(), intended: explicitArtistOf(q, extraArtists)};
  ctx.refresh = () => {
    ctx.phrases = searchPhrases(q, ctx.extra).map(normalize).filter(Boolean);
    ctx.tokens = ctx.phrases.map(p => p.split(/\s+/).filter(Boolean));
  };
  ctx.refresh();
  return ctx;
}
/* How well a song matches the text: 3 exact (title / artist / artist+title), 2 all words in
   artist+title or a prefix, 1 words found with the album, -1 no textual match. */
function matchTier(r, ctx) {
  // v120: a song shown with its Korean title still matches searches for its store (English) name.
  if (r.titleEn || r.artistEn) return Math.max(matchTierOf(r, ctx), matchTierOf({trackName: r.titleEn || r.title, artistName: r.artistEn || r.artist, collectionName: r.collectionName || r.album}, ctx));
  return matchTierOf(r, ctx);
}
function matchTierOf(r, ctx) {
  const artist = normalize(r.artistName || r.artist), title = normalize(r.trackName || r.title), album = normalize(r.collectionName || r.album || '');
  if (!ctx.norm || !artist || !title) return -1;
  if (ctx.intended && !artistNameMatches(r.artistName || r.artist, ctx.intended)) return -1;
  const canon = canonicalTitle(r.trackName || r.title), artistTitle = artist + ' ' + title, titleArtist = title + ' ' + artist;
  let best = -1;
  ctx.phrases.forEach((phrase, i) => {
    if (best === 3) return;
    const tokens = ctx.tokens[i];
    if (!tokens.length) return;
    if (title === phrase || canon === phrase || artist === phrase || artistTitle === phrase || titleArtist === phrase || artistNameMatches(artist, phrase)) { best = 3; return; }
    const both = artistTitle + ' ' + canon;
    if (tokens.every(w => both.includes(w))) { best = Math.max(best, 2); return; }
    if (title.startsWith(phrase) || artist.startsWith(phrase)) { best = Math.max(best, 2); return; }
    if (tokens.every(w => (both + ' ' + album).includes(w))) best = Math.max(best, 1);
  });
  return best;
}
/* Kept for callers that only need "is it relevant, and roughly how much". */
function searchRank(r, ctx) {
  const tier = matchTier(r, ctx);
  return tier < 0 ? -1 : tier * 1000 + (r.previewUrl ? 8 : 0) - Math.min(String(r.trackName || r.title || '').length, 150) * .06;
}

/* Artists for a query: Apple's artist search (both storefronts). Apple matches its own aliases
   (e.g. a Korean spelling), so its top results are kept even when the spelling differs. */
const artistSearchCache = new LruMap(80);
function findArtists(query, extraNames = []) {
  const term = String(query || '').trim();
  if (term.length < 1) return Promise.resolve([]);
  const key = normalize(term) + '|' + extraNames.map(normalize).join(',');
  if (artistSearchCache.has(key)) return artistSearchCache.get(key);
  const task = (async () => {
    const variants = [...new Set([term, aliasOf(term), ...extraNames].filter(Boolean))], targets = variants.map(normalize);
    const responses = await Promise.allSettled(variants.slice(0, 3).flatMap(v => ['US', 'JP'].map(country =>
      Apple.search({term: v, entity: 'musicArtist', country, limit: '25'}).then(d => ({country, rows: d.results})))));
    if (responses.every(r => r.status === 'rejected')) throw new Error('artist search failed');
    const found = new Map();
    for (const res of responses) {
      if (res.status !== 'fulfilled') continue;
      res.value.rows.forEach((row, pos) => {
        if (!row.artistId || !row.artistName) return;
        const name = normalize(row.artistName);
        const exact = targets.some(v => name === v || name.replace(/\s+/g, '') === v.replace(/\s+/g, ''));
        const partial = targets.some(v => v.length >= 2 && (name.startsWith(v) || name.includes(' ' + v)));
        // Apple's own top hits count even with another spelling (e.g. Korean input).
        const trusted = pos < 3 && term.length >= 2;
        if (!exact && !partial && !trusted) return;
        const id = String(row.artistId), score = (exact ? 100 : partial ? 40 : 20) - pos * .5 + (row.primaryGenreName ? 1 : 0) + (res.value.country === 'US' && hasHangul(term) ? 3 : 0);
        if (!found.has(id) || found.get(id).score < score) found.set(id, {id, name: row.artistName, genre: storeGenreName(row.primaryGenreName), score, exact});
      });
    }
    return [...found.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 10);
  })();
  artistSearchCache.set(key, task);
  task.catch(() => artistSearchCache.delete(key));
  return task;
}

/* Published albums whose title (or title + artist) matches the query. */
const albumSearchCache = new LruMap(60);
function findAlbums(query, intended = '') {
  const q = String(query || '').trim();
  if (q.length < 2) return Promise.resolve([]);
  const key = normalize(q) + '|' + normalize(intended);
  if (albumSearchCache.has(key)) return albumSearchCache.get(key);
  const task = (async () => {
    const norm = normalize(q), tokens = norm.split(/\s+/).filter(Boolean);
    const narrowed = intended && norm.startsWith(normalize(intended) + ' ') ? q.slice(intended.length).trim() : '';
    const phrases = [...new Map([q, narrowed, aliasOf(q)].filter(v => v && v.length >= 2).map(v => [normalize(v), v])).values()].slice(0, 3);
    const aliasTokens = normalize(aliasOf(q)).split(/\s+/).filter(Boolean);
    const responses = await Promise.allSettled(phrases.flatMap(phrase => ['US', 'JP'].map(country =>
      Apple.search({term: phrase, entity: 'album', country, limit: '60'}))));
    const seen = new Map();
    for (const row of responses.filter(r => r.status === 'fulfilled').flatMap(r => r.value.results)) {
      if (!row.collectionId || !row.collectionName || !row.artistName || isUnofficialUpload(row)) continue;
      if (intended && !artistNameMatches(row.artistName, intended)) continue;
      const title = normalize(row.collectionName), artist = normalize(row.artistName);
      const matching = tokens.every(w => (title + ' ' + artist).includes(w)) || (aliasTokens.length > 0 && aliasTokens.every(w => (title + ' ' + artist).includes(w)));
      const titlePartial = phrases.some(v => normalize(v).length >= 3 && title.includes(normalize(v)));
      if (!matching && !titlePartial) continue;
      const tailExact = phrases.some(v => normalize(v).length >= 5 && title === normalize(v));
      const score = (title === norm ? 4000 : 0) + (title.startsWith(norm) ? 2000 : 0) + (tailExact ? 1800 : 0) +
        (matching ? 800 : 0) + (artist === norm ? 180 : 0) + (row.trackCount || 0) / 100;
      const sig = canonicalArtist(row.artistName) + '|' + title;
      if (!seen.has(sig) || seen.get(sig).score < score) seen.set(sig, {...row, score, matching});
    }
    return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, 18);
  })();
  albumSearchCache.set(key, task);
  task.catch(() => albumSearchCache.delete(key));
  return task;
}

/* Songs of one album (US storefront first, JP as fallback; the KR store has no music catalogue). */
const albumSongsCache = new LruMap(140);
function albumSongs(albumId) {
  const id = String(albumId || '');
  if (!/^\d+$/.test(id)) return Promise.resolve([]);
  if (albumSongsCache.has(id)) return albumSongsCache.get(id);
  const task = (async () => {
    for (const country of ['US', 'JP']) {
      const data = await Apple.lookup({id, entity: 'song', country, limit: '200'}).catch(() => null);
      const rows = (data?.results || []).filter(r => r.kind === 'song' && String(r.collectionId) === id && isCatalogRelease(r));
      if (rows.length) return rows;
    }
    return [];
  })();
  albumSongsCache.set(id, task);
  task.then(rows => { if (!rows.length) albumSongsCache.delete(id); }, () => albumSongsCache.delete(id));
  return task;
}

/* An artist's albums and songs (by Apple artist id; never mixes namesakes). */
const artistCatalogCache = new LruMap(30);
function artistCatalog(artistId, name) {
  const key = String(artistId);
  if (artistCatalogCache.has(key)) return artistCatalogCache.get(key);
  const task = (async () => {
    const settled = await Promise.allSettled(['US', 'JP'].flatMap(country => [
      Apple.lookup({id: key, entity: 'album', country, limit: '200'}),
      Apple.lookup({id: key, entity: 'song', country, limit: '200'})
    ]));
    if (settled.every(r => r.status === 'rejected')) throw new Error('artist lookup failed');
    const albums = [], songs = [];
    settled.forEach((r, i) => {
      if (r.status !== 'fulfilled') return;
      for (const x of r.value.results) {
        if (String(x.artistId) !== key) continue;
        if (i % 2 === 0 && x.wrapperType === 'collection' && x.collectionId) albums.push(x);
        else if (i % 2 === 1 && x.trackId) songs.push(x);
      }
    });
    const uniqueAlbums = uniqueBy(albums, a => normalize(a.collectionName || '') + '|' + (a.releaseDate || '').slice(0, 4))
      .filter(a => !isUnofficialUpload(a))
      .sort((a, b) => String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));
    return {id: key, name, albums: uniqueAlbums, tracks: catalogTrackList(songs), hydrated: 0};
  })();
  artistCatalogCache.set(key, task);
  task.catch(() => artistCatalogCache.delete(key));
  return task;
}
/* Adds the songs of the next few albums to an artist catalogue. Returns true when something was added. */
async function hydrateArtistAlbums(cat, count = 4) {
  const batch = cat.albums.slice(cat.hydrated, cat.hydrated + count);
  cat.hydrated += batch.length;
  if (!batch.length) return false;
  const rows = (await Promise.all(batch.map(a => albumSongs(a.collectionId)))).flat().filter(r => String(r.artistId) === cat.id);
  const before = cat.tracks.length;
  cat.tracks = uniqueBy([...cat.tracks, ...catalogTrackList(rows)], songKey);
  return cat.tracks.length > before;
}

/* Fast two-storefront song search (daily question, genre verification), most popular first. */
async function quickSongSearch(q) {
  const {rows, failed} = await Apple.across(['US', 'JP'], {term: q, entity: 'song', limit: '100'});
  if (failed) throw new Error('catalogue unavailable');
  const ctx = queryContext(q), order = new Map();
  rows.forEach((r, i) => { const k = songKey({title: r.trackName, artist: r.artistName}); if (!order.has(k)) order.set(k, i % 100); });
  return catalogTrackList(rows).filter(isEligibleTrack)
    .map(t => ({t, v: Math.max(0, matchTier(t, ctx)) * 40 + 100 - (order.get(songKey(t)) ?? 100)}))
    .sort((a, b) => b.v - a.v).map(x => x.t);
}

/* v120 — taste-aware search order (feedback: "내가 자주 듣는 노래와 관련도가 높은 순").
   The boost is small next to relevance and popularity, so the song someone typed still comes first. */
let tasteProfileCache = {key: '', artists: new Set(), genres: new Set(), broad: new Set()};
const genreKeyOf = g => normalize(canonicalGenreName(g) || g);
function searchTasteProfile() {
  const mine = tasteTracks();
  const key = mine.map(t => t.id).join(',') + '|' + state.savedGenres.join(',') + '|' + state.seedGenres.join(',');
  if (tasteProfileCache.key === key) return tasteProfileCache;
  const artists = new Set(mine.map(t => canonicalArtist(t.artist)).filter(Boolean)), genres = new Set(), broad = new Set();
  for (const g of [...mine.flatMap(t => [...confirmedGenreTags(t), ...(t.artistGenres || [])]), ...state.savedGenres, ...state.seedGenres]) {
    if (!g) continue;
    (isUmbrellaGenre(g) ? broad : genres).add(genreKeyOf(g));
  }
  return (tasteProfileCache = {key, artists, genres, broad});
}
function tasteBoost(t, taste) {
  if (!taste.artists.size && !taste.genres.size && !taste.broad.size) return 0;
  let boost = taste.artists.has(canonicalArtist(t.artist)) ? 22 : 0;
  const tags = [...confirmedGenreTags(t), ...(t.artistGenres || [])].map(genreKeyOf);
  if (tags.some(g => taste.genres.has(g))) boost += 12;
  else if (tags.some(g => taste.broad.has(g))) boost += 4;
  return boost;
}

/* ======================================================================
   Progressive search session (one per search box)
   Ordering works like streaming apps: how well the text matches, then how popular
   the song is (Apple's own result order, Spotify popularity when available).
   ====================================================================== */
class SearchSession {
  constructor(onChange) {
    this.notify = frameBatch(onChange);
    this.remembered = new LruMap(24);
    this.timer = 0;
    this.gen = 0;
    this.clear();
  }
  clear() {
    this.gen++; clearTimeout(this.timer);
    Object.assign(this, {query: '', ctx: null, byKey: new Map(), position: new Map(), trusted: new Set(), popularity: new Map(), direct: new Map(), translated: new Set(),
      artists: [], albums: [], loading: false, error: '', visible: 15, more: null, busy: false, version: 0});
  }
  get active() { return Boolean(this.query.trim()); }
  input(q) {
    const query = String(q || '');
    if (!query.trim()) { this.clear(); this.notify(); return; }
    if (this.ctx && normalize(query) === this.ctx.norm) { this.query = query; return; }
    const previous = [...this.byKey.values()];
    const saved = this.remembered.get(normalize(query));
    this.clear();
    Object.assign(this, {query, ctx: queryContext(query), loading: true});
    if (saved) { this.byKey = new Map(saved.byKey); this.position = new Map(saved.position); this.trusted = new Set(saved.trusted); this.direct = new Map(saved.direct || []); this.artists = saved.artists; this.albums = saved.albums; }
    // Results of the previous keystroke stay visible while they still match.
    this.merge(previous);
    this.notify();
    const gen = this.gen;
    this.timer = setTimeout(() => this.run(gen), 260);
  }
  retry() {
    const q = this.query.trim();
    Apple.forget(new URLSearchParams({term: q}).toString());
    for (const k of [...artistSearchCache.keys()]) if (k.startsWith(normalize(q) + '|')) artistSearchCache.delete(k);
    for (const k of [...albumSearchCache.keys()]) if (k.startsWith(normalize(q) + '|')) albumSearchCache.delete(k);
    this.remembered.delete(normalize(q));
    this.ctx = null;
    this.input(q);
  }
  current(gen) { return gen === this.gen; }

  merge(tracks) {
    this.version++;
    for (const t of tracks) {
      if (!t || !isEligibleTrack(t)) continue;
      const k = songKey(t), prev = this.byKey.get(k);
      if (!prev || (!prev.previewUrl && t.previewUrl) || (prev.source !== 'catalog' && t.source === 'catalog')) this.byKey.set(k, t);
    }
  }
  /* Rows of a primary search (the query itself or a resolved spelling): their order is the popularity signal. */
  mergeRanked(rows, offset = 0, trust = true) {
    rows.forEach((r, i) => {
      if (!isCatalogRelease(r) && !r._spotify) return;
      const k = songKey({title: r.trackName, artist: r.artistName}), pos = offset + i;
      if (!this.position.has(k) || this.position.get(k) > pos) this.position.set(k, pos);
      if (trust && i < 40) this.trusted.add(k);
      if (r._spotify && Number.isFinite(r.popularity)) this.popularity.set(k, Math.max(this.popularity.get(k) || 0, r.popularity));
    });
    this.merge(rows.map(addCatalogTrack).filter(Boolean));
  }
  popularityOf(k) {
    const pos = this.position.get(k), byOrder = pos == null ? 0 : Math.max(0, 100 - pos * .8);
    return Math.max(byOrder, this.popularity.get(k) || 0);
  }
  /* Ranked, relevant songs. A Hangul query prefers artists with Korean-titled songs (e.g. "크러쉬" → the Korean Crush).
     v120: among relevant songs, ones close to the listener's taste (same artists, same detailed genres) move up a little. */
  results() {
    if (!this.ctx) return [];
    const taste = searchTasteProfile();
    const stamp = this.version + '|' + TRACKS.length + '|' + this.ctx.intended + '|' + this.ctx.phrases.length + '|' + taste.key;
    if (this.cache?.stamp === stamp && this.cache.ctx === this.ctx) return this.cache.list;
    const korean = new Set(), translated = new Set();
    if (this.ctx.hangul) for (const t of this.byKey.values()) if (hasHangul(t.title)) korean.add(String(t.artistId || canonicalArtist(t.artist)));
    const local = TRACKS.filter(t => t.source === 'starter' || t.source === 'catalog');
    const scored = new Map();
    for (const t of [...this.byKey.values(), ...local]) {
      if (!isEligibleTrack(t)) continue;
      const k = songKey(t);
      let tier = matchTier(t, this.ctx);
      if (tier < 0 && this.trusted.has(k) && !this.ctx.intended) tier = 0;   // Apple matched it by another spelling
      if (tier < 0) continue;
      // v120: a Hangul query whose exact words the store matched to this song (e.g. "한여름 방정식" → "Summer mathematics"):
      // a near-unique hit counts as an exact title match, so guesses from a single word never outrank it.
      const direct = this.direct.get(k);
      if (this.ctx.hangul && !this.ctx.intended && direct != null && tier < 3 && (this.direct.size <= 3 || direct < 3)) {
        if (!/[\uac00-\ud7a3]/.test(t.title)) translated.add(k);
        tier = this.direct.size <= 3 ? 3 : 2;
      }
      const value = tier * 40 + this.popularityOf(k) + (korean.has(String(t.artistId || canonicalArtist(t.artist))) ? 45 : 0) + (t.previewUrl ? 1 : 0) + tasteBoost(t, taste);
      const prev = scored.get(k);
      if (!prev || value > prev.value) scored.set(k, {t, value});
    }
    const list = [...scored.values()].sort((a, b) => b.value - a.value).map(x => x.t);
    this.translated = translated;
    this.cache = {stamp, ctx: this.ctx, list};
    KoreanNames.want(list.slice(0, 30), this.ctx.hangul);
    return list;
  }
  /* Artist cards: name matches from artist search, artists credited on the top songs, and the
     artist Apple keeps returning for another spelling of the name. */
  artistMatches(found = this.results()) {
    if (!this.ctx?.norm) return [];
    const targets = [...new Set([this.ctx.norm, normalize(aliasOf(this.query)), ...this.ctx.extra.map(normalize)].filter(Boolean))];
    const nameMatch = name => { const n = normalize(name); return targets.some(k => n === k || n.replace(/\s+/g, '') === k.replace(/\s+/g, '')) ? 2 : targets.some(k => k.length >= 2 && (n.startsWith(k) || n.includes(' ' + k))) ? 1 : 0; };
    const byId = new Map();
    const put = (id, a) => { if (!byId.has(id) || byId.get(id).score < a.score) byId.set(id, {...byId.get(id), ...a}); };
    for (const a of this.artists) put(a.id, {id: a.id, name: a.name, genre: a.genre, score: nameMatch(a.name) === 2 ? 1000 : nameMatch(a.name) ? 500 : 200 + a.score});
    const credited = new Map();
    found.slice(0, 30).forEach((t, i) => {
      if (t.source !== 'catalog' || !/^\d+$/.test(String(t.artistId || ''))) return;
      const id = String(t.artistId), c = credited.get(id) || {id, name: t.artist, genre: t.genreLabel || '', count: 0, best: i};
      c.count++; credited.set(id, c);
    });
    for (const c of credited.values()) {
      const m = nameMatch(c.name);
      // Artists of the top songs also appear (like the "아티스트" row of streaming apps).
      put(c.id, {id: c.id, name: c.name, genre: c.genre, score: m === 2 ? 900 : m ? 400 : c.count >= 2 ? 300 - c.best : c.best < 3 ? 100 - c.best : 0});
    }
    const options = [...byId.values()].filter(a => a.score > 0);
    for (const a of options) {
      const owned = found.filter(t => t.source === 'catalog' && String(t.artistId) === a.id);
      a.exampleTrack = owned[0]?.title || '';
      a.count = owned.length;
      if (!a.genre && owned[0]?.genreLabel && owned[0].genreLabel !== UNKNOWN_GENRE) a.genre = owned[0].genreLabel;
      if (this.ctx.hangul && owned.some(t => hasHangul(t.title))) a.score += 300;
      a.exact = nameMatch(a.name) === 2 || (a.score >= 1000);
    }
    return options.sort((a, b) => b.score - a.score || (b.count || 0) - (a.count || 0) || a.name.localeCompare(b.name)).slice(0, 12);
  }
  /* What streaming apps call the "top result": the artist when the query names one, else the best song. */
  topResult() {
    const songs = this.results(), artists = this.artistMatches(songs);
    const a = artists[0];
    if (a && (a.exact || (a.count >= 3 && songs.slice(0, 3).every(t => String(t.artistId) === a.id)))) return {kind: 'artist', artist: a};
    return songs[0] ? {kind: 'song', track: songs[0]} : a ? {kind: 'artist', artist: a} : null;
  }

  async run(gen) {
    const q = this.query.trim(), ctx = this.ctx;
    // v121: each storefront's songs appear as soon as that store answers. Before, the US results waited for
    // the (often slower) Japan search, so the list stayed on "검색 중…" and looked empty.
    const storeSongs = country => Apple.across([country], {term: q, entity: 'song', limit: '200'}).then(r => {
      if (this.current(gen)) {
        // v120: what the store returns for the exact words typed (it also matches titles in other languages).
        r.rows.filter(isCatalogRelease).forEach((row, i) => { const k = songKey({title: row.trackName, artist: row.artistName}); if (!this.direct.has(k)) this.direct.set(k, i); });
        this.mergeRanked(r.rows); this.notify();
      }
      return r;
    });
    const usSongs = storeSongs('US'), jpSongs = storeSongs('JP');
    const songs = usSongs.then(r => r.failed ? jpSongs : r);
    // Alias spellings ("아이유" → IU) are searched right away, as primary queries (US awaited, Japan adds later).
    const aliasJobs = searchPhrases(q).slice(2, 4).filter(p => normalize(p) !== ctx.norm).map(p => {
      const merge = r => { if (this.current(gen)) { this.mergeRanked(r.rows); this.notify(); } };
      Apple.across(['JP'], {term: p, entity: 'song', limit: '120'}).then(merge).catch(() => {});
      return Apple.across(['US'], {term: p, entity: 'song', limit: '120'}).then(merge);
    });
    const artists = findArtists(q).then(list => {
      if (!this.current(gen)) return list;
      this.artists = list;
      ctx.intended = explicitArtistOf(q, list.filter(a => a.exact).map(a => a.name)) || ctx.intended;
      this.version++; this.notify();
      return list;
    }).catch(() => []);
    const albums = findAlbums(q, ctx.intended).then(list => { if (this.current(gen)) { this.albums = list; this.version++; this.notify(); } return list; }).catch(() => []);
    const spotify = Spotify.search(q).then(items => { if (this.current(gen) && items.length) { this.mergeRanked(items, 0, false); this.notify(); } return items; }).catch(() => []);
    // A name typed in Hangul that no dictionary knows: ask MusicBrainz for the catalogue spelling.
    const resolved = this.resolveSpelling(gen, q);
    const [songRes] = await Promise.all([songs, artists, ...aliasJobs]);
    if (!this.current(gen)) return;
    this.loading = false;
    const unreachable = songRes.failed && !this.results().length;
    if (unreachable) this.error = '음악 검색 서비스에 연결하지 못했어요. 발매되지 않았다는 뜻은 아니에요.';
    this.notify();
    if (unreachable) return;
    await Promise.all([albums, spotify, resolved]);
    if (!this.current(gen)) return;
    await sleep(300);
    if (!this.current(gen)) return;
    await this.widen(gen, q, await albums, this.artists);
    if (this.current(gen)) this.remembered.set(normalize(q), {byKey: this.byKey, position: this.position, trusted: this.trusted, direct: this.direct, artists: this.artists, albums: this.albums});
  }
  async resolveSpelling(gen, q) {
    if (!hasHangul(q) || aliasOf(q)) return;
    const words = normalize(q).split(/\s+/);
    for (const candidate of [q, words.length > 1 ? words[0] : null].filter(Boolean)) {
      if (aliasOf(candidate)) continue;
      const names = await MusicBrainz.artistNames(candidate);
      if (!this.current(gen) || !names.length) continue;
      const rest = candidate === q ? '' : words.slice(1).join(' ');
      const phrases = names.slice(0, 2).map(n => (n + ' ' + rest).trim());
      this.ctx.extra.push(...phrases); this.ctx.refresh();
      const [songs, artists] = await Promise.all([
        Apple.across(['US', 'JP'], {term: phrases[0], entity: 'song', limit: '150'}),
        findArtists(names[0]).catch(() => [])
      ]);
      if (!this.current(gen)) return;
      // v120: a spelling guessed from one word of the query ranks below what the full query found.
      this.mergeRanked(songs.rows, candidate === q ? 0 : 60);
      this.artists = uniqueBy([...this.artists, ...artists.map(a => ({...a, score: a.score + (normalize(a.name) === normalize(names[0]) ? 60 : 0)}))], a => a.id);
      this.notify();
      return;
    }
  }
  /* Supplementary searches, in small batches, merged as they arrive. */
  async widen(gen, q, albums, artists) {
    const jobs = [];
    const add = (term, country, attribute) => {
      if (String(term).trim().length >= 2) jobs.push({term, entity: 'song', limit: '200', country, ...(attribute ? {attribute} : {})});
    };
    add(q, 'US', 'songTerm'); add(q, 'JP', 'songTerm');
    if (q.length >= 3) { add(q, 'US', 'artistTerm'); add(q, 'JP', 'artistTerm'); }
    for (const phrase of searchPhrases(q, this.ctx.extra).slice(4, 7)) { add(phrase, 'US'); add(phrase, 'JP'); }
    const words = q.split(/\s+/).filter(Boolean), STOP = new Set(['the', 'a', 'an', 'of', 'and']);
    if (words.length >= 2) for (const part of [words.slice(1).join(' '), words.slice(0, -1).join(' ')]) if (part.length >= 4 && !STOP.has(part.toLowerCase())) add(part, 'US', 'songTerm');
    for (let i = 0; i < jobs.length && this.current(gen); i += 3) {
      const settled = await Promise.allSettled(jobs.slice(i, i + 3).map(p => Apple.search(p)));
      if (!this.current(gen)) return;
      settled.forEach((r, j) => { if (r.status === 'fulfilled') this.mergeRanked(r.value.results, 60 + (i + j) * 10, false); });
      this.notify();
    }
    // Regional releases (e.g. a single published only in Asian storefronts).
    if (this.current(gen) && this.results().length < 3) {
      const extra = await Apple.across(['JP', 'HK', 'GB'], {term: searchPhrases(q, this.ctx.extra).at(-1) || q, entity: 'song', limit: '60'});
      if (!this.current(gen)) return;
      this.mergeRanked(extra.rows, 40); this.notify();
    }
    // Matching albums contribute their full track lists.
    const matched = albums.filter(a => a.matching).slice(0, 2);
    if (matched.length && this.current(gen)) {
      const rows = (await Promise.all(matched.map(a => albumSongs(a.collectionId)))).flat();
      if (!this.current(gen)) return;
      this.mergeRanked(rows, 150, false); this.notify();
    }
    // An exact artist query loads that artist's songs (Apple's top-songs order) and one batch of albums.
    const exact = artists.find(a => a.exact) || (this.ctx.extra.length ? artists[0] : null);
    if (exact && this.current(gen)) {
      try {
        const cat = await artistCatalog(exact.id, exact.name);
        if (!this.current(gen)) return;
        this.more = {cat, albums: [], cursor: 0, page: 0};
        this.merge(cat.tracks); this.notify();
        await hydrateArtistAlbums(cat, 4);
        if (!this.current(gen)) return;
        this.merge(cat.tracks);
        this.more.exhausted = cat.hydrated >= cat.albums.length && !Spotify.connected;
        this.notify();
      } catch (_) { /* the artist card still opens the artist sheet */ }
    }
  }
  /* "노래 더 보기": reveal already-fetched songs first, then fetch further releases. */
  async loadMore() {
    const gen = this.gen, q = this.query.trim(), shown = this.visible;
    this.visible += 60;
    if (this.results().length > shown || this.busy || this.exhausted) { this.notify(); return; }
    this.busy = true; this.notify();
    try {
      const m = this.more || (this.more = {cat: null, albums: this.albums.filter(a => a.matching), cursor: 0, page: 0});
      if (m.cat) {
        await hydrateArtistAlbums(m.cat, 4);
        if (this.current(gen)) this.merge(m.cat.tracks);
      } else {
        const batch = m.albums.slice(m.cursor, m.cursor + 4);
        m.cursor += batch.length;
        const rows = (await Promise.all(batch.map(a => albumSongs(a.collectionId)))).flat();
        if (this.current(gen)) this.mergeRanked(rows, 200, false);
      }
      m.page = (m.page || 0) + 1;
      const extra = await Spotify.search(q, m.page);
      if (this.current(gen) && extra.length) this.mergeRanked(extra, 100, false);
      const albumsDone = m.cat ? m.cat.hydrated >= m.cat.albums.length : m.cursor >= m.albums.length;
      m.exhausted = albumsDone && (!extra.length || m.page >= 19);
    } catch (_) {
      if (this.current(gen)) this.error = '일부 추가 음반 조회가 실패했어요. 기존 결과는 유지됩니다.';
    } finally {
      this.busy = false;
      if (this.current(gen)) this.notify();
    }
  }
  get exhausted() { return Boolean(this.more?.exhausted); }
}

/* ======================================================================
   Previews & metadata enrichment
   ====================================================================== */
const matchTasks = new Map();
/* v120: well-known other titles of the same recording (original script ↔ romanised/English),
   so a song stored as "Yoru ni Kakeru" still finds its preview when the store lists "夜に駆ける". */
const TITLE_ALIASES = [
  ['밤편지', 'Through the Night'], ['팔레트', 'Palette'], ['좋은 날', 'Good Day'], ['봄날', 'Spring Day'],
  ['夜に駆ける', 'Yoru ni Kakeru', 'Racing Into The Night']
];
const TITLE_ALIAS_INDEX = new Map();
for (const group of TITLE_ALIASES) for (const name of group) TITLE_ALIAS_INDEX.set(canonicalTitle(name), group.filter(n => n !== name));
const titleAliases = title => TITLE_ALIAS_INDEX.get(canonicalTitle(title)) || [];
const titleMatches = (a, b) => { const x = canonicalTitle(a), y = canonicalTitle(b); return x && y && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };
function applyCatalogRow(t, row) {
  const before = JSON.stringify([t.previewUrl, t.artworkUrl, t.releaseDate, t.genreLabel, t.genreSource]);
  if (row.previewUrl && !t.previewUrl) t.previewUrl = safeUrl(row.previewUrl);
  // Remember the catalogue id so a starter song can be shared on the live map.
  if (row.trackId && !appleIdOf(t) && songKey({title: row.trackName, artist: row.artistName}) === songKey(t)) t.appleTrackId = String(row.trackId);
  if (row.trackViewUrl && !t.storeUrl) t.storeUrl = safeUrl(row.trackViewUrl);
  if (row.artworkUrl100 && !t.artworkUrl) t.artworkUrl = artwork(row.artworkUrl100, 600);
  if (row.releaseDate && !t.releaseDate) t.releaseDate = row.releaseDate;
  if (row.collectionName && !t.album) t.album = row.collectionName;
  if (row.artistId && !t.artistId) t.artistId = row.artistId;
  if (row.collectionId && !t.collectionId) t.collectionId = row.collectionId;
  const storeGenre = storeGenreName(row.primaryGenreName);
  if (storeGenre && t.genreSource !== 'apple' && t.source !== 'peer') { t.genreLabel = storeGenre; t.genre = detectGenre(storeGenre); t.genreSource = 'apple'; }
  GenreCache.remember(t);
  return before !== JSON.stringify([t.previewUrl, t.artworkUrl, t.releaseDate, t.genreLabel, t.genreSource]);
}

/* v120: genres confirmed by the store or MusicBrainz are remembered on this device (separate from the
   library data), so every light already has its colour the moment the app opens again. */
const GenreCache = (() => {
  const KEY = 'halo_genre_cache_v1', LIMIT = 900;
  let data = {}, timer = 0;
  try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { data = {}; }
  function save() {
    const keys = Object.keys(data);
    if (keys.length > LIMIT) keys.sort((a, b) => (data[a].at || 0) - (data[b].at || 0)).slice(0, keys.length - LIMIT).forEach(k => delete data[k]);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* storage full or blocked: colours just load as before */ }
  }
  function remember(t) {
    if (!t || t.source === 'peer') return;
    const k = songKey(t);
    if (!k) return;
    const e = {};
    if (t.genreSource === 'apple' && t.genreLabel && !UNKNOWN_LABEL_RE.test(t.genreLabel)) e.g = t.genreLabel;
    if (t.verifiedRecordingGenres?.length) e.r = t.verifiedRecordingGenres.slice(0, 8);
    if (t.artistGenres?.length) e.a = t.artistGenres.slice(0, 6);
    if (!e.g && !e.r && !e.a) return;
    const prev = data[k];
    if (prev && prev.g === e.g && JSON.stringify(prev.r) === JSON.stringify(e.r || prev.r) && JSON.stringify(prev.a) === JSON.stringify(e.a || prev.a)) return;
    data[k] = {...prev, ...e, at: Date.now()};
    clearTimeout(timer); timer = setTimeout(save, 1000);
  }
  function apply(t) {
    const e = t && data[songKey(t)];
    if (!e || t.source === 'peer') return;
    if (e.g && t.genreSource !== 'apple') { t.genreLabel = e.g; t.genre = detectGenre(e.g); t.genreSource = 'apple'; }
    if (e.r && !t.verifiedRecordingGenres?.length) t.verifiedRecordingGenres = e.r;
    if (e.a && !t.artistGenres?.length) t.artistGenres = e.a;
  }
  return {remember, apply, rememberAll: () => TRACKS.forEach(remember), applyAll: () => TRACKS.forEach(apply)};
})();
GenreCache.applyAll();
persistListeners.push(() => GenreCache.rememberAll());

/* v120: Korean songs that the US/JP catalogue lists under English names get their real Korean title
   (and Korean artist name) from Apple Music's Korean page for the same track (server function
   korean-title). Only names actually written in Hangul are used; the store name stays in titleEn/artistEn.
   Answers, including "no Korean title", are remembered on this device. */
const KoreanNames = (() => {
  const KEY = 'halo_ko_names_v1', HANGUL = /[\uac00-\ud7a3]/, KOREAN_GENRE = /k-?pop|korean|k-?indie|k-?rock|ballad|trot/i;
  let data = {}, saveTimer = 0, flushTimer = 0, busy = false, unavailable = IS_FILE;
  try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { data = {}; }
  const queue = new Set(), listeners = [];
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const keys = Object.keys(data);
      if (keys.length > 4000) keys.slice(0, keys.length - 4000).forEach(k => delete data[k]);
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {}
    }, 800);
  }
  function apply(t) {
    const id = appleIdOf(t), e = id && data[id];
    if (!e || t.source === 'peer') return false;
    let changed = false;
    if (e.t && t.title !== e.t) { t.titleEn = t.titleEn || t.title; t.title = e.t; changed = true; }
    if (e.a && t.artist !== e.a) { t.artistEn = t.artistEn || t.artist; t.artist = e.a; changed = true; }
    return changed;
  }
  /* Ask for the songs that may be Korean: the query was Hangul, or the store calls the song Korean. */
  function want(tracks, hangulQuery = false) {
    if (unavailable) return;
    for (const t of tracks) {
      const id = appleIdOf(t);
      if (!id || t.source === 'peer' || t.titleEn || HANGUL.test(t.title)) continue;
      if (id in data) { if (apply(t)) changed(); continue; }
      if (hangulQuery || KOREAN_GENRE.test(String(t.genreLabel || ''))) queue.add(id);
    }
    if (queue.size) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, 180); }
  }
  let notifyTimer = 0;
  function changed() { clearTimeout(notifyTimer); notifyTimer = setTimeout(() => listeners.forEach(fn => fn()), 30); }
  async function flush() {
    if (busy || unavailable || !queue.size) return;
    busy = true;
    const ids = [...queue].slice(0, 20);
    ids.forEach(id => queue.delete(id));
    try {
      const d = await fetchJSON('/.netlify/functions/korean-title?ids=' + ids.join(','), {timeout: 12000});
      for (const id of ids) {
        const v = d?.titles?.[id];
        if (v === null) continue;   // that page failed this time: ask again later
        data[id] = {t: v?.title || '', a: v?.artist || ''};
      }
      save();
      let any = false;
      for (const t of TRACKS) if (ids.includes(appleIdOf(t)) && apply(t)) any = true;
      if (any) changed();
    } catch (_) {
      unavailable = true;   // the function is not deployed or unreachable: keep the store names
    }
    busy = false;
    if (queue.size) flush();
  }
  return {want, apply, applyAll: () => TRACKS.forEach(apply), onChange: fn => listeners.push(fn), get unavailable() { return unavailable; }};
})();
KoreanNames.applyAll();
/* Finds the official catalogue release of a track — by Apple id, else by exact artist +
   title — in US/JP first, then other storefronts (regional singles). Never substitutes a
   different recording or a cover. Resolves to true when the track gained metadata. */
function resolveCatalogMatch(t, {deep = true} = {}) {
  if (!t?.title || !t.artist || t.source === 'soundcloud') return Promise.resolve(false);
  if (t.previewUrl && t.genreSource === 'apple' && safeUrl(t.artworkUrl) && t.releaseDate) return Promise.resolve(false);
  const key = t.id + (deep ? '' : '#quick');
  if (matchTasks.has(key)) return matchTasks.get(key);
  const regions = deep ? [['US', 'JP'], ['JP', 'GB', 'HK']] : [['US', 'JP']];
  const task = (async () => {
    const id = appleIdOf(t);
    const pick = rows => {
      const ok = rows.filter(r => isCatalogRelease(r) && (artistNameMatches(r.artistName, t.artist) || (t.artistEn && artistNameMatches(r.artistName, t.artistEn))) &&
        (String(r.trackId) === id || titleMatches(r.trackName, t.title) || (t.titleEn && titleMatches(r.trackName, t.titleEn)) || titleAliases(t.title).some(a => titleMatches(r.trackName, a))));
      return ok.find(r => String(r.trackId) === id && safeUrl(r.previewUrl)) || ok.find(r => safeUrl(r.previewUrl)) || ok[0] || null;
    };
    let match = null;
    for (const countries of regions) {
      if (id) match = pick((await Apple.across(countries, {id, entity: 'song', limit: '3'}, 'lookup')).rows) || match;
      for (const title of [t.title, ...titleAliases(t.title)]) {
        if (match?.previewUrl) break;
        match = pick((await Apple.across(countries, {term: `${title} ${t.artist}`, entity: 'song', limit: '50'})).rows) || match;
      }
      if (match?.previewUrl) break;
    }
    // v120: remember songs without an official preview, so a light does not open with one.
    if (match?.previewUrl) { delete t.noPreview; delete t.previewQuickMiss; }
    else if (deep) t.noPreview = true;
    else t.previewQuickMiss = true;
    return match ? applyCatalogRow(t, match) : false;
  })().catch(() => false);
  matchTasks.set(key, task);
  // Allow a later retry when nothing playable was found (e.g. after reconnecting).
  task.then(() => { if (!t.previewUrl) setTimeout(() => matchTasks.delete(key), 30000); });
  return task;
}
const resolvePreview = (t, options) => t?.previewUrl ? Promise.resolve(t.previewUrl) : resolveCatalogMatch(t, options).then(() => t?.previewUrl || null);
const resolveTrackMeta = t => resolveCatalogMatch(t);

/* Recordings tagged with a genre on MusicBrainz, kept only when Apple confirms the release. */
async function genreTaggedPage(label, offset = 0) {
  const clean = String(label || '').trim().slice(0, 75);
  if (!clean) return {tracks: [], total: 0};
  const q = 'tag:"' + clean.replace(/["\\]/g, ' ') + '"';
  const data = await MusicBrainz.json('https://musicbrainz.org/ws/2/recording/?' + new URLSearchParams({query: q, fmt: 'json', limit: '100', offset: String(offset)}));
  const candidates = (data.recordings || []).filter(x => x.id && x.title && Number(x.score || 100) >= 80)
    .map(r => ({title: r.title, artist: (r['artist-credit'] || []).filter(x => x && typeof x === 'object').map(x => x.name || x.artist?.name).filter(Boolean).join(', ')}))
    .filter(r => r.artist && !isUnofficialUpload(r));
  const confirmed = [];
  for (let i = 0; i < Math.min(candidates.length, 12); i += 4) {
    const batch = await Promise.allSettled(candidates.slice(i, i + 4).map(async c => {
      const found = await quickSongSearch(c.title + ' ' + c.artist);
      return found.find(t => songKey(t) === songKey(c)) || null;
    }));
    for (const r of batch) if (r.status === 'fulfilled' && r.value) confirmed.push(r.value);
  }
  return {tracks: confirmed, total: Number(data.count || 0)};
}
