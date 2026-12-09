/* HALO — track model: registry, identity keys, genre facts, provenance and colour families. */
'use strict';

/* ---------- Genre vocabulary ---------- */
const GENRE_CATALOG = [...new Set([
  ...Object.values(GENRES).map(g => g.name),
  ...Object.values(GENRE_FAMILIES).flatMap(v => v.split('|')),
  ...Object.keys(GENRE_SONG_SEEDS)
])].sort((a, b) => a.localeCompare(b, 'en'));
const GENRE_CANONICAL = new Map(Object.keys(GENRES).map(id => [GENRES[id].name.toLowerCase(), id]));
const GENRE_SEED_INDEX = new Map(Object.entries(GENRE_SONG_SEEDS).map(([k, v]) => [normalize(k), {name: k, songs: v}]));
const GENRE_FAMILY_SETS = Object.entries(GENRE_FAMILIES).map(([group, list]) => [group, new Set(list.split('|').map(n => n.toLowerCase()))]);
const UNKNOWN_GENRE = '장르 정보 미확인';
const UNKNOWN_LABEL_RE = /^(분류 확인 필요|분류 정보 없음|장르 정보 미확인|unclassified)$/i;

function genreGroupName(label) {
  const key = String(label).toLowerCase();
  for (const [group, set] of GENRE_FAMILY_SETS) if (set.has(key)) return group;
  return '다른 장르';
}
let genreNameIndex = null, genreNameIndexSize = 0;
function canonicalGenreName(label) {
  const key = normalize(GENRE_NAME_ALIASES[label] || label);
  if (!genreNameIndex || genreNameIndexSize !== GENRE_CATALOG.length) {
    genreNameIndex = new Map();
    for (const g of GENRE_CATALOG) { const k = normalize(g); if (!genreNameIndex.has(k)) genreNameIndex.set(k, g); }
    genreNameIndexSize = GENRE_CATALOG.length;
  }
  return GENRE_SEED_INDEX.get(key)?.name || genreNameIndex.get(key) || String(label || '');
}
function genreIdFor(label) { return GENRE_CANONICAL.get(String(label || '').toLowerCase()) || label; }

const GENRE_DETECT_TESTS = [
  ['rnb', /\br b\b|rhythm and blues|contemporary r b/], ['k-pop', /\bk pop\b|korean pop|kpop|케이팝/],
  ['electronic', /\belectronic\b|electronica|electro pop|electropop|\bidm\b|experimental electronic|전자음악/],
  ['shoegaze', /shoegaze|blackgaze/], ['dream-pop', /dream pop|indie pop|bedroom pop/],
  ['post-punk', /post punk|new wave|darkwave/], ['post-rock', /post rock|math rock/],
  ['indie-rock', /rock|alternative|metal|punk|grunge|emo/], ['drum-bass', /drum and bass|dnb|jungle|breakbeat/],
  ['techno', /techno|trance|hardstyle|rave/], ['house', /house|disco|dance|electro|garage|club/],
  ['ambient', /ambient|new age|drone|classical|instrumental|soundtrack/], ['trip-hop', /trip hop|downtempo|glitch/],
  ['neo-soul', /soul|r b|funk|gospel/], ['hip-hop', /hip hop|rap|trap|drill|grime/], ['jazz', /jazz|blues|swing|bebop/],
  ['bossa-nova', /bossa|samba|latin|world|folk/], ['city-pop', /pop|k pop|j pop|city/]
];
/* Maps a provider label to one of the edited GENRES ids (used for legacy grouping only). */
function detectGenre(label) {
  if (!label) return 'unclassified';
  const n = normalize(label);
  for (const [id, g] of Object.entries(GENRES)) if (n === normalize(g.name) || n === normalize(g.ko)) return id;
  return GENRE_DETECT_TESTS.find(([, re]) => re.test(n))?.[0] || 'unclassified';
}

/* Only provider-returned classifications count as facts about a recording. */
function confirmedGenreTags(t) {
  if (!t) return [];
  const recording = Array.isArray(t.verifiedRecordingGenres) ? t.verifiedRecordingGenres.filter(g => typeof g === 'string' && g.trim()) : [];
  const store = (t.genreSource === 'apple' || (t.source === 'catalog' && t.genreSource !== 'invalid')) &&
    typeof t.genreLabel === 'string' && !UNKNOWN_LABEL_RE.test(t.genreLabel.trim()) ? [t.genreLabel.trim()] : [];
  return [...new Set([...recording, ...store].map(g => g.trim()).filter(Boolean))];
}
const actualGenre = t => confirmedGenreTags(t)[0] || UNKNOWN_GENRE;
function genreDisplay(t) {
  const label = actualGenre(t);
  return !label || label === 'unclassified' || UNKNOWN_LABEL_RE.test(label) ? UNKNOWN_GENRE : label;
}
const trackGenreKeys = t => [...new Set(confirmedGenreTags(t).map(normalize).filter(Boolean))];

/* Umbrella/marketing categories (K-pop, Pop, Electronic…) never prove two songs sound alike. */
const UMBRELLA_GENRES = new Set(['electronic', 'electronic music', 'pop', 'k pop', 'kpop', 'korean pop', 'rock', 'alternative', 'alternative music', 'dance', 'dance electronic', 'dance electronic music', 'world', 'world music', 'instrumental', 'vocal', 'unclassified', 'unknown', 'r b soul', 'r b', 'soul', 'hip hop rap', 'hip hop', 'rap', 'j pop', 'jpop', 'korean music', 'indie', 'indie music', 'soundtrack', 'music']);
function isUmbrellaGenre(g) {
  const n = normalize(g);
  return UMBRELLA_GENRES.has(n) || /^(korean )?pop( music)?$|^electronic( music)?$|^dance( music)?$|^r b( soul)?$|^hip hop( rap)?$|^rock( music)?$|^alternative( music)?$/.test(n);
}

/* ---------- Identity ---------- */
const ARTIST_NAME_ALIASES = {'아이유': 'iu', '이지은': 'iu', '뉴진스': 'newjeans', '뉴 진스': 'newjeans', '방탄소년단': 'bts', '비티에스': 'bts'};
function canonicalArtist(s) {
  const x = normalize(s).replace(/\b(feat|ft|featuring)\b.*$/, '').trim();
  return ARTIST_NAME_ALIASES[x] || x;
}
function canonicalTitle(s) {
  return normalize(String(s || '')
    .replace(/[（(][^)]*(?:remaster|remix|mix|live|version|edit|mono|stereo|instrumental|feat\.?|ft\.?|acoustic|sped up|slowed)[^)]*[)）]/ig, '')
    .replace(/[\[(].*?[\])]/g, '')
    .replace(/\s*[-–—]\s*(?:remaster(?:ed)?|remix|live|radio edit|deluxe|instrumental|original mix|sped up|slowed).*$/ig, ''));
}
const songKeyCache = new WeakMap();
/* Same song across releases/remasters → same key (used to exclude saved songs from discovery). */
function songKey(t) {
  if (!t) return '';
  const cached = songKeyCache.get(t);
  if (cached && cached.title === t.title && cached.artist === t.artist) return cached.key;
  // v120: a Korean display title (t.titleEn keeps the store's original) does not change the song's identity.
  const key = canonicalArtist(t.artistEn || t.artist) + '|' + canonicalTitle(t.titleEn || t.title);
  if (typeof t === 'object') songKeyCache.set(t, {title: t.title, artist: t.artist, key});
  return key;
}
/* Credited artist equals the intended one, optionally followed by a collaborator. */
function artistNameMatches(credited, intended) {
  const a = normalize(credited), b = normalize(intended);
  if (!a || !b) return false;
  // Stores change spacing over time ("LEE HI" → "LEEHI"): compare without spaces too.
  const flat = x => x.replace(/\s+/g, '');
  if (flat(a) === flat(b)) return true;
  return a === b || a.startsWith(b + ' & ') || a.startsWith(b + ', ') || a.startsWith(b + ' feat') || a.startsWith(b + ' x ');
}

/* ---------- Provenance: exclude karaoke, fan covers, re-uploads ---------- */
const UNOFFICIAL_PATTERNS = [
  /(?:^|[\s(\[\-])(?:karaoke|노래방|노래연습|sing[ -]?along|backing[ -]?track|instrumental[ -]?karaoke)(?:$|[\s)\]\-])/i,
  /(?:^|[\s(\[\-])(?:fan[ -]?cover|vocal[ -]?cover|unofficial[ -]?cover|amateur[ -]?cover|cover[ -]?by|covered[ -]?by|ai[ -]?(?:voice|vocal|cover)|팬[ ]?커버|일반인[ ]?커버|보컬[ ]?커버|커버[ ]?영상)(?:$|[\s)\]\-])/i,
  /(?:^|[\s(\[\-])(?:nightcore[ -]?reupload|reuploaded|re[ -]?upload|무단[ ]?재업로드|비공식[ ]?업로드)(?:$|[\s)\]\-])/i,
  /(?:\b(?:lo[ -]?fi|l[oö]fi|piano|acoustic|music box|slowed(?:\s*\+\s*reverb)?|8d audio)\s+(?:version|cover|remake|rework|rendition)\b|\b(?:version|cover|remake|rework|rendition)\s+(?:of|by|on)\s+(?:piano|music box)\b|\b(?:piano|lofi|lo-fi)\s+(?:tribute|rendition)\b)/i,
  /(?:piano[\s-]*(?:cover|version|rendition|arrangement|tribute|rework)|(?:cover|rendition|tribute)[\s-]*(?:on[\s-]*)?piano|피아노[\s-]*(?:커버|버전|연주|편곡|재녹음)|(?:개인|일반인|취미)[\s-]*(?:녹음|연주|커버)|(?:home|bedroom|amateur|private)[\s-]*(?:recording|performance|cover)|(?:unofficial|unauthori[sz]ed|fan[\s-]*made)[\s-]*(?:remake|rerecording|re[\s-]*recording|version|remix)|(?:re[\s-]*recorded|rerecorded|re[\s-]*recording)[\s-]*(?:version|cover)|(?:비공식|무단)[\s-]*(?:재녹음|재녹화|재연주|리메이크)|(?:연주해[\s-]*봤|불러[\s-]*봤))/i
];
function isUnofficialUpload(r) {
  if (!r) return true;
  const text = [r.trackName || r.title, r.artistName || r.artist, r.collectionName || r.album, r.publisher || r.description]
    .map(x => String(x || '')).join(' ').normalize('NFKC').toLowerCase();
  return UNOFFICIAL_PATTERNS.some(p => p.test(text));
}
const isCatalogRelease = r => Boolean(r && r.trackId && r.trackName && r.artistName && r.kind === 'song' && !isUnofficialUpload(r));
const isEligibleRaw = r => Boolean(r && r.trackName && r.artistName && !r._mb && !isUnofficialUpload(r));
const isEligibleTrack = t => Boolean(t && t.source !== 'musicbrainz' && !isUnofficialUpload(t));

/* ---------- Registry ---------- */
const TRACKS = [];
const TRACK_BY_ID = Object.create(null);
let ARTIST_DISPLAY_KO = null;
function koreanArtistName(t) {   // v122: show the Korean name people know; the store name stays in t.artistEn
  if (!t || !t.artist) return false;
  if (!ARTIST_DISPLAY_KO) {
    ARTIST_DISPLAY_KO = new Map();
    for (const ko of ARTIST_DISPLAY_KO_KEYS) if (ARTIST_NAMES_KO[ko]) ARTIST_DISPLAY_KO.set(normalize(ARTIST_NAMES_KO[ko]), ko);
    for (const [en, ko] of Object.entries(ARTIST_DISPLAY_KO_EXTRA)) ARTIST_DISPLAY_KO.set(normalize(en), ko);
  }
  const ko = ARTIST_DISPLAY_KO.get(normalize(t.artistEn || t.artist));
  if (!ko || t.artist === ko) return false;
  t.artistEn = t.artistEn || t.artist; t.artist = ko;
  return true;
}
function registerTrack(t) {
  koreanArtistName(t);
  if (!TRACK_BY_ID[t.id]) { TRACK_BY_ID[t.id] = t; TRACKS.push(t); }
  return TRACK_BY_ID[t.id];
}
(function seedStarterCatalogue() {
  // Same order and de-duplication rules as before, so stored ids stay valid.
  const byName = new Map(), byCanon = new Map();
  const add = t => {
    registerTrack(t);
    byName.set(normalize(t.title) + '|' + normalize(t.artist), t);
    const c = normalize(t.title) + '|' + canonicalArtist(t.artist);
    if (!byCanon.has(c)) byCanon.set(c, t);
  };
  const exists = (title, artist) => byName.has(normalize(title) + '|' + normalize(artist));
  for (const [id, title, artist, genre] of STARTER_TRACKS) add({id, title, artist, genre, genreSource: 'unverified', source: 'seed'});
  for (const [id, title, artist, genreLabel] of OFFLINE_STARTERS) {
    if (!exists(title, artist)) add({id: 'starter-' + id, title, artist, genre: detectGenre(genreLabel), genreLabel, genreSource: 'unverified', source: 'starter', previewUrl: null, storeUrl: null, artworkUrl: null});
  }
  for (const [id, title, artist, label] of GENRE_REFERENCE_TRACKS) {
    if (!exists(title, artist)) add({id: 'v5-' + id, title, artist, genre: detectGenre(label), genreLabel: label, relatedGenres: [label], genreSource: 'unverified', source: 'starter', previewUrl: null, storeUrl: null, artworkUrl: null});
  }
  for (const [genre, entries] of Object.entries(GENRE_SONG_SEEDS)) {
    for (const [title, artist] of entries) {
      const match = byCanon.get(normalize(title) + '|' + canonicalArtist(artist));
      if (match) { match.relatedGenres = [...new Set([...(match.relatedGenres || []), genre])]; continue; }
      add({id: 'editorial-' + stableStringHash(genre + '|' + title + '|' + artist), title, artist, genre: detectGenre(genre), genreLabel: genre, relatedGenres: [genre], genreSource: 'unverified', source: 'genre-editorial', previewUrl: null, storeUrl: null, artworkUrl: null});
    }
  }
})();

const artwork = (url, size = 300) => safeUrl(String(url || '').replace(/\/\d+x\d+(bb)?\./, `/${size}x${size}$1.`));

/* Turns an Apple / Spotify catalogue row into a registered track (or merges into an existing one). */
function addCatalogTrack(raw) {
  const storeGenre = storeGenreName(raw.primaryGenreName);
  if (!isEligibleRaw(raw)) return null;
  if (raw._spotify) {
    if (!raw.spotifyId) return null;
    return registerTrack({
      id: 'spotify-' + raw.spotifyId, title: raw.trackName, artist: raw.artistName, genre: 'unclassified', genreLabel: UNKNOWN_GENRE, genreSource: 'unverified',
      previewUrl: null, storeUrl: safeUrl(raw.spotifyUrl), spotifyUrl: safeUrl(raw.spotifyUrl), artworkUrl: safeUrl(raw.artworkUrl100),
      album: raw.collectionName || '', releaseDate: raw.releaseDate || '', source: 'spotify', spotifyId: raw.spotifyId
    });
  }
  if (!raw.trackId) return null;
  const id = 'apple-' + raw.trackId;
  const old = TRACK_BY_ID[id];
  if (old) {
    if (hasHangul(raw.trackName) && !hasHangul(old.title)) old.title = raw.trackName;
    if (raw.artistId) old.artistId = raw.artistId;
    if (raw.collectionId) old.collectionId = raw.collectionId;
    if (raw.spotifyUrl) old.spotifyUrl = safeUrl(raw.spotifyUrl);
    if (raw.previewUrl && !old.previewUrl) old.previewUrl = safeUrl(raw.previewUrl);
    if (raw.artworkUrl100 && !old.artworkUrl) old.artworkUrl = artwork(raw.artworkUrl100, 600);
    if (raw.collectionName && !old.album) old.album = raw.collectionName;
    if (raw.releaseDate && !old.releaseDate) old.releaseDate = raw.releaseDate;
    if (storeGenre) { old.genreLabel = storeGenre; old.genre = detectGenre(storeGenre); old.genreSource = 'apple'; }
    return old;
  }
  return registerTrack({
    id, title: raw.trackName, artist: raw.artistName, genre: detectGenre(storeGenre),
    genreLabel: storeGenre || UNKNOWN_GENRE, genreSource: storeGenre ? 'apple' : 'unverified',
    previewUrl: safeUrl(raw.previewUrl), storeUrl: safeUrl(raw.trackViewUrl), artworkUrl: artwork(raw.artworkUrl100),
    album: raw.collectionName || '', releaseDate: raw.releaseDate || '', artistId: raw.artistId || null,
    collectionId: raw.collectionId || null, spotifyUrl: safeUrl(raw.spotifyUrl), source: 'catalog'
  });
}
const catalogTrackList = raws => uniqueBy((raws || []).filter(isCatalogRelease).map(addCatalogTrack).filter(Boolean), songKey);
const appleIdOf = t => String(t?.appleTrackId || '').match(/^\d+$/)?.[0] || String(t?.id || '').match(/^(?:apple-)(\d+)$/)?.[1] || '';

/* ---------- Detailed genre features (cached per track) ---------- */
const featureCache = new WeakMap();
function trackFeatures(t) {
  if (!t || typeof t !== 'object') return {key: '', artist: '', genres: [], genreSet: new Set()};
  const sig = [t.genreLabel, t.genreSource, (t.verifiedRecordingGenres || []).join(',')].join('|');
  const saved = featureCache.get(t);
  if (saved && saved.title === t.title && saved.artistName === t.artist && saved.sig === sig) return saved;
  const genres = trackGenreKeys(t).filter(g => !isUmbrellaGenre(g));
  const item = {title: t.title, artistName: t.artist, sig, genres, genreSet: new Set(genres), key: songKey(t), artist: canonicalArtist(t.artist)};
  featureCache.set(t, item);
  return item;
}
const detailedGenres = t => trackFeatures(t).genres;

/* ---------- Colour families (broad UI groups, not formal genres) ---------- */
function genreFamilyOf(label) {
  const name = normalize(label);
  if (!name || /^(?:unknown|unclassified|other|기타|장르 정보 미확인|분류 확인 필요|분류 정보 없음)$/.test(name)) return 'unknown';
  if (/\b(?:indie pop|dream pop|synth pop|synthpop|bedroom pop|electropop|electro pop|pop rock|k pop|j pop|c pop|t pop|v pop)\b/.test(name)) return 'pop';
  if (/\b(?:indie folk|folk punk|folktronica)\b/.test(name)) return 'general';
  if (/\b(?:trap edm|edm trap|electronic trap|trip hop|glitch hop)\b/.test(name)) return 'electronic';
  if (/\b(?:indie rock|alternative rock|shoegaze|post punk|post rock)\b/.test(name)) return 'rock';
  // v121: Apple's broad store labels still carry a colour (Alternative/Indie → band sound, Dance → electronic).
  if (/^(?:alternative|indie|korean indie|indie music)$/.test(name)) return 'rock';
  if (/^dance$/.test(name)) return 'electronic';
  if (/\b(?:instrumental|vocal|experimental)\b/.test(name) && name.split(' ').length === 1) return 'unknown';
  for (const [id, test] of GENRE_FAMILY_PATTERNS) if (test.test(name)) return id;
  return 'unknown';
}
function familyFromTags(tags) {
  const scores = new Map();
  let first = 'unknown';
  [...new Set((tags || []).map(normalize).filter(Boolean))].forEach((name, i) => {
    const group = genreFamilyOf(name);
    if (group === 'unknown') return;
    if (first === 'unknown') first = group;
    scores.set(group, (scores.get(group) || 0) + (i === 0 ? 3 : 1));
  });
  if (!scores.size) return 'unknown';
  const high = Math.max(...scores.values());
  const top = [...scores].filter(([, n]) => n === high).map(([id]) => id);
  return top.includes(first) ? first : top[0];
}
const familyColor = group => COLOR_LEGEND.find(c => c.id === group)?.color || '#9c9c9c';
const familyLabel = group => COLOR_LEGEND.find(c => c.id === group)?.label || '취향 미확인';
