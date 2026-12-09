/* HALO — song sheet, artist / album sheets, the search tab and music recognition. */
'use strict';

/* ---------- Song sheet ---------- */
/* Genre line: catalogue genre when confirmed, else the editorial genre the song was picked for. */
function genreLineText(t) {
  const confirmed = genreDisplay(t);
  if (confirmed !== UNKNOWN_GENRE) return '장르 · ' + confirmed;
  const editorial = String(t.genreLabel || '').trim();
  return editorial && !UNKNOWN_LABEL_RE.test(editorial) ? '편집 장르 · ' + editorial : UNKNOWN_GENRE;
}
function paintGenreLines(t) {
  for (const el of document.querySelectorAll('[data-genre-for]')) if (el.dataset.genreFor === t.id) el.textContent = genreLineText(t);
}
/* Background work for a song sheet: preview warm-up, release year, genres. */
function fillTrackDetails(t) {
  resolveCatalogMatch(t).then(changed => {
    if (!changed) return;
    paintReleaseYear(t); paintGenreLines(t);
    invalidateLights(); persistSoon();
  });
}
const GENRE_LEVEL_LABEL = {recording: '곡 세부 장르', album: '앨범 세부 장르', artist: '아티스트 세부 장르'};
async function loadDetailedGenres(t) {
  const {genres, level} = await MusicBrainz.trackGenres(t);
  if (genres.length) {
    if (level === 'artist') t.artistGenres = genres;
    else { t.verifiedRecordingGenres = genres; if (t.genreSource !== 'apple') t.genreSource = 'musicbrainz'; }
    invalidateLights(); persistSoon();
  }
  const el = $('recordingGenre');
  if (!el || activeSheet?.id !== t.id) return;
  if (genres.length) el.innerHTML = esc(GENRE_LEVEL_LABEL[level]) + ' · ' + genres.map(g => `<button type="button" data-action="open-genre" data-id="${esc(canonicalGenreName(g))}">${esc(canonicalGenreName(g))} ↗</button>`).join(' ');
  else el.remove();
}
function openTrack(id, fromLight = false) {
  const t = TRACK_BY_ID[id];
  if (!t) return;
  if (!fromLight && (activeSheet?.type === 'artist' || activeSheet?.type === 'album')) {
    const list = activeSheet;
    rememberSheetForReturn(() => { if (list.type === 'artist') paintArtistSheet(); });
  } else if (activeSheet?.type !== 'track') sheetReturn = null;
  if (!fromLight) discoveryOrigin = null;
  const light = fromLight ? findLight(discoveryOrigin?.id) : null;
  const genre = genreDisplay(t), editorialGenre = !UNKNOWN_LABEL_RE.test(String(t.genreLabel || '')) && t.genreLabel ? t.genreLabel : '', genreLink = genre !== UNKNOWN_GENRE ? genre : editorialGenre;
  const fromPublic = state.connectionHistory.some(h => h.trackId === t.id && h.profile?.startsWith('user-'));
  const origin = light ? (light.isLiveUser ? (light.online ? '지금 활동 중인 빛' : '최근 공개된 빛') : '추천 음악의 빛') : fromPublic ? '공개된 빛에서 발견한 음악' : '';
  openSheet({type: 'track', id, origin: fromLight ? discoveryOrigin : null}, `${sheetFrame('음악')}<div class="listen">
    
    ${origin ? `<p class="listen__origin">${light ? `<i style="background:${esc(familyColor(lightColorGroup(light)))}"></i>` : ''}${esc(origin)}</p>` : ''}
    <h2 class="listen__title">${esc(t.title)}</h2><p class="listen__artist">${esc(t.artist)}</p>${releaseLine(t)}
    <p class="listen__meta" data-genre-for="${esc(t.id)}">${esc(genreLineText(t))}</p>
    <p class="listen__meta" id="recordingGenre">세부 장르 확인 중…</p>
    ${playControls(t)}
    <div class="listen__links">${externalLinks(t)}</div>
    ${dailyPickPending ? `<button type="button" class="pick-answer" data-action="daily-use-track" data-id="${esc(t.id)}">오늘의 질문에 이 곡 선택하기 <span aria-hidden="true">↗</span></button>` : ''}
    <details class="fold"><summary>${state.notes[songKey(t)] ? '내 감상 보기' : '내 감상 남기기'} <span aria-hidden="true">＋</span></summary>${noteEditor(t)}</details>
    <details class="fold"><summary>이 아티스트의 다른 음악 찾기 <span aria-hidden="true">＋</span></summary><button type="button" class="line-row line-row--roomy" data-action="search-artist" data-name="${esc(t.artist)}">${esc(t.artist)} 검색 <span>↗</span></button></details>
    ${genreLink ? `<button type="button" class="listen__genre" data-action="open-genre" data-id="${esc(genreLink)}">${esc(canonicalGenreName(genreLink))} 장르 알아보기 <span>↗</span></button>` : ''}
    ${state.saved.includes(t.id) ? `<button type="button" class="text-link" data-action="track-options" data-id="${esc(t.id)}">··· 음악 관리</button>` : ''}
    ${fromPublic ? '<p class="listen__route">✦ 다른 사람의 빛에서 발견한 음악</p>' : ''}
  </div>`);
  fillTrackDetails(t);
  loadDetailedGenres(t);
}
/* ---------- Artist & album sheets ---------- */
const listAction = () => state.onboarded ? 'open-track' : 'select-track';
let artistView = null;   // {name, id, cat, songsVisible, albumsVisible}
function artistSheetBody() {
  const a = artistView, cat = a.cat;
  const songs = uniqueBy(cat.tracks.filter(isEligibleTrack), songKey);
  return `<p class="list-count">${songs.length}곡 · ${cat.albums.length}개 앨범/싱글</p>
    <p class="label label--caps">곡</p>
    <div>${songs.slice(0, a.songsVisible).map(t => songRow(t, listAction())).join('') || '<p class="fine">아직 불러온 음악이 없어요.</p>'}</div>
    ${songs.length > a.songsVisible ? '<button type="button" class="btn btn--secondary btn--block btn--more" data-action="more-artist-songs">지금 불러온 곡 더 보기 ↓</button>' : ''}
    <p class="label label--caps">앨범</p>
    <div>${cat.albums.slice(0, a.albumsVisible).map(r => `<button type="button" class="album-row" data-action="open-album" data-id="${esc(r.collectionId)}" data-name="${esc(r.collectionName)}">${safeUrl(r.artworkUrl100) ? `<img class="song-row__art" loading="lazy" alt="" src="${esc(safeUrl(String(r.artworkUrl100).replace(/\/\d+x\d+bb\./, '/200x200bb.')))}" referrerpolicy="no-referrer">` : '<span class="song-row__art" aria-hidden="true"></span>'}<span class="album-row__main"><strong>${esc(r.collectionName)}</strong><small>${esc((r.releaseDate || '').slice(0, 4))}</small></span><span class="row-chevron" aria-hidden="true">›</span></button>`).join('') || '<p class="fine">Apple 카탈로그 음반 정보가 없을 수 있어요.</p>'}</div>
    ${cat.albums.length > a.albumsVisible ? '<button type="button" class="btn btn--secondary btn--block btn--more" data-action="more-artist-albums">음반 더 보기 ↓</button>' : ''}
    ${otherPlatformLinks(a.name)}<p class="fine">음원 카탈로그 조회 범위에 따라 일부 발매곡은 검색되지 않을 수 있습니다.</p>`;
}
function paintArtistSheet() {
  const root = $('artistCatalog');
  if (root && artistView?.cat && activeSheet?.type === 'artist') root.innerHTML = artistSheetBody();
}
async function openArtist(name, appleId = '') {
  const title = String(name || '아티스트').slice(0, 100), id = String(appleId || '');
  const view = artistView = {name: title, id, cat: null, songsVisible: 60, albumsVisible: 20};
  openSheet({type: 'artist', id, name: title}, `${sheetFrame('아티스트')}<h2 class="sheet__title">${esc(title)}</h2><div id="artistCatalog"><p class="fine">정식 음원 발매 목록을 찾는 중…</p></div>`);
  const fail = msg => { if (artistView === view && activeSheet?.type === 'artist') $('artistCatalog').innerHTML = `<p class="fine">${msg}</p>` + otherPlatformLinks(title); };
  if (!/^\d+$/.test(id)) {
    // Resolve a real catalogue artist first (alias-aware), never unverified recordings.
    const query = aliasOf(title) || title;
    const matches = await findArtists(query).catch(() => []);
    if (artistView !== view) return;
    const exact = matches.find(a => normalize(a.name) === normalize(query)) || matches[0];
    if (exact) { openArtist(exact.name, exact.id); return; }
    fail('공식 음원 카탈로그에서 아티스트를 확인하지 못했어요. 검증되지 않은 개인 녹음은 표시하지 않습니다.');
    return;
  }
  try {
    view.cat = await artistCatalog(id, title);
    if (artistView !== view) return;
    paintArtistSheet();
    // Fill in the rest of the discography in small background batches.
    while (artistView === view && view.cat.hydrated < view.cat.albums.length) {
      if (await hydrateArtistAlbums(view.cat, 4)) paintArtistSheet();
      await sleep(120);
    }
  } catch (_) { fail('음원 카탈로그 연결을 확인해 주세요.'); }
}
async function openAlbum(albumId, title) {
  if (!/^\d+$/.test(String(albumId || ''))) return;
  const id = String(albumId);
  openSheet({type: 'album', id}, `${sheetFrame('앨범')}<h2 class="sheet__title">${esc(title || '음반')}</h2><div id="albumTracks"><p class="fine">공식 발매 수록곡 불러오는 중…</p></div>`);
  const rows = await albumSongs(id).catch(() => null);
  const root = $('albumTracks');
  if (activeSheet?.type !== 'album' || activeSheet.id !== id || !root) return;
  if (!rows) { root.innerHTML = '<p class="fine">발매곡을 불러오지 못했어요.</p>' + otherPlatformLinks(title); return; }
  const tracks = catalogTrackList(rows);
  root.innerHTML = `<p class="list-count">${tracks.length}곡 · Apple Music 공개 카탈로그 조회 기준</p><div>${tracks.map(t => songRow(t, listAction())).join('') || '<p class="fine">현재 지역에서는 수록곡 정보를 확인할 수 없어요.</p>'}</div>${otherPlatformLinks(title)}`;
}

/* ---------- Search tab (top result · songs · artists · albums, like streaming apps) ---------- */
const catalogSearch = new SearchSession(() => renderCatalogResults());
const searchView = {filter: 'all'};
const SEARCH_FILTERS = [['all', '전체'], ['songs', '노래'], ['artists', '아티스트'], ['albums', '앨범']];
function renderSearchTab() {
  main.innerHTML = `<section class="page"><h1 class="page__title">음악 찾기</h1>
    <label class="search-field search-field--page"><span aria-hidden="true">⌕</span><input type="search" id="catalogSearchInput" value="${esc(catalogSearch.query)}" placeholder="가수, 노래, 앨범 검색" autocomplete="off" enterkeyhint="search"><button type="button" class="mic" data-action="identify-start" title="주변 음악 인식" aria-label="주변 음악 인식">${ICON_MIC}</button></label>
    <div id="catalogResults"></div></section>`;
  renderCatalogResults();
}
const portraitCache = new Map();
const portraitOf = a => portraitCache.get(a.id)?.image || '';
/* Optional face photos via the server function; a namesake's photo is never substituted. */
let portraitTimer = 0;
function queuePortraits(artists, found) {
  clearTimeout(portraitTimer);
  if (IS_FILE) return;
  portraitTimer = setTimeout(() => {
    for (const a of artists.slice(0, 6)) {
      if (portraitCache.has(a.id)) continue;
      portraitCache.set(a.id, {image: null});
      const tracks = [...new Set(found.filter(t => String(t.artistId) === a.id).map(t => t.title))].slice(0, 4).join('|');
      fetchJSON('/.netlify/functions/artist-portrait?' + new URLSearchParams({name: a.name, genre: a.genre || '', tracks}), {timeout: 5200}).then(data => {
        if (!data?.image || !/^https:\/\//.test(data.image)) return;
        portraitCache.set(a.id, {image: data.image});
        for (const node of document.querySelectorAll(`[data-avatar-for="${CSS.escape(a.id)}"]`)) node.innerHTML = artistAvatar(a, data.image);
      }).catch(() => {});
    }
  }, 120);
}
const artistSub = a => ['아티스트', a.genre && a.genre !== UNKNOWN_GENRE && a.genre !== 'Music' ? a.genre : '', a.exampleTrack ? '곡 · ' + a.exampleTrack : ''].filter(Boolean).join(' · ');
function artistLine(a) {
  return `<button type="button" class="artist-card" data-action="open-artist" data-id="${esc(a.id)}" data-name="${esc(a.name)}"><span data-avatar-for="${esc(a.id)}">${artistAvatar(a, portraitOf(a))}</span><span class="artist-card__id"><span class="artist-card__name">${esc(a.name)}</span><span class="artist-card__sub">${esc(artistSub(a))}</span></span><small class="artist-card__hint">전체 발매곡 ↗</small></button>`;
}
function topResultCard(top) {
  if (!top) return '';
  if (top.kind === 'artist') {
    const a = top.artist;
    return `<p class="label label--caps">상위 결과</p><button type="button" class="top-hit" data-action="open-artist" data-id="${esc(a.id)}" data-name="${esc(a.name)}"><span class="top-hit__media" data-avatar-for="${esc(a.id)}">${artistAvatar(a, portraitOf(a))}</span><span class="top-hit__body"><strong>${esc(a.name)}</strong><small>${esc(artistSub(a))}</small></span><span class="top-hit__go">전체 곡 ↗</span></button>`;
  }
  const t = top.track, art = safeUrl(t.artworkUrl);
  // v120: say why a Korean search shows an English title (the store lists some Korean songs only in English).
  // Shown only if the Korean title could not be fetched (e.g. the server function is unavailable).
  const note = KoreanNames.unavailable && catalogSearch.translated?.has(songKey(t)) ? `<p class="top-hit__note">‘${esc(catalogSearch.query.trim())}’ 검색 결과예요 · 음원 스토어에 영어 제목으로 올라와 있어요</p>` : '';
  return `<p class="label label--caps">상위 결과</p><div class="top-hit"><button type="button" class="top-hit__open" data-action="open-track" data-id="${esc(t.id)}"><span class="top-hit__media">${art ? `<img src="${esc(art)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="song-tile__art"></span>'}</span><span class="top-hit__body"><strong>${esc(t.title)}</strong><small>노래 · ${esc(t.artist)}</small></span></button><button type="button" class="top-hit__play" data-action="toggle-preview" data-id="${esc(t.id)}" data-compact="1" aria-label="${esc(t.title)} 미리듣기">▶</button></div>${note}`;
}
function spellingHints(s) {
  const list = aliasSuggestions(s.query).filter(x => normalize(x.name) !== normalize(aliasOf(s.query)));
  if (!list.length) return '';
  return `<div class="hints">${list.map(x => `<button type="button" class="hint" data-action="autocomplete" data-query="${esc(x.name)}">${esc(x.name)} <small>${esc(x.ko)}</small></button>`).join('')}</div>`;
}
function renderCatalogResults() {
  const root = $('catalogResults');
  if (!root) return;
  const s = catalogSearch;
  if (!s.active) { setHTML(root, ''); return; }
  const found = s.results(), artists = s.artistMatches(found), albums = s.albums, f = searchView.filter;
  queuePortraits(artists, found);
  const top = s.topResult();
  const chips = `<div class="filters" role="tablist">${SEARCH_FILTERS.map(([id, label]) => `<button type="button" role="tab" class="filter" data-action="search-filter" data-id="${id}" aria-selected="${f === id}">${label}</button>`).join('')}</div>`;
  const more = (s.busy ? '<p class="note-line">노래를 더 찾고 있어요…</p>' : '') +
    (!s.busy && (found.length > s.visible || !s.exhausted) && found.length ? '<button type="button" class="btn btn--secondary btn--block btn--more" data-action="more-search">노래 더 보기 ↓</button>' : '');
  let body = '';
  if (f === 'all') {
    const songs = found.filter(t => !(top?.kind === 'song' && t === top.track)).slice(0, 5);
    body = topResultCard(top) +
      (songs.length ? `<section class="result-block"><div class="block-head"><p class="label label--caps">노래</p>${found.length > 6 ? '<button type="button" class="see-all" data-action="search-filter" data-id="songs">모두 보기</button>' : ''}</div>${songs.map(t => songTile(t)).join('')}</section>` : '') +
      (artists.length ? `<section class="result-block"><div class="block-head"><p class="label label--caps">아티스트</p>${artists.length > 4 ? '<button type="button" class="see-all" data-action="search-filter" data-id="artists">모두 보기</button>' : ''}</div>${artists.filter(a => !(top?.kind === 'artist' && a.id === top.artist.id)).slice(0, 4).map(artistLine).join('')}</section>` : '') +
      (albums.length ? `<section class="result-block"><div class="block-head"><p class="label label--caps">앨범</p>${albums.length > 4 ? '<button type="button" class="see-all" data-action="search-filter" data-id="albums">모두 보기</button>' : ''}</div>${albums.slice(0, 4).map(albumRow).join('')}</section>` : '');
  } else if (f === 'songs') {
    body = found.length ? `<section class="result-block">${found.slice(0, s.visible).map(t => songTile(t)).join('')}</section>` + more : '';
  } else if (f === 'artists') {
    body = artists.length ? `<section class="result-block">${artists.map(artistLine).join('')}</section>` : '';
  } else {
    body = albums.length ? `<section class="result-block">${albums.map(albumRow).join('')}</section>` : '';
  }
  const nothing = !body;
  const note = !nothing ? '' : s.loading ? '<p class="note-line">음악을 찾고 있어요…</p>'
    : s.error ? `<div class="recover"><p class="fine">${esc(s.error)}</p><button type="button" class="btn btn--secondary btn--block btn--more" data-action="retry-search">다시 검색</button></div>`
    : `<p class="note-line">일치하는 정식 발매 ${f === 'artists' ? '아티스트를' : f === 'albums' ? '앨범을' : '곡을'} 찾지 못했어요. 영문 표기나 다른 이름으로도 검색해 보세요.</p>${otherPlatformLinks(s.query)}`;
  setHTML(root, spellingHints(s) + chips + body + (s.loading && !nothing ? '<p class="note-line">더 찾는 중…</p>' : '') + note);
}
function searchFor(query) {
  searchView.filter = 'all';
  catalogSearch.input(query);
  goTab('search');
}

/* ---------- Music recognition (server function + AudD) ---------- */
const listen = {stream: null, recorder: null, timer: 0, progress: 0, busy: false};
function stopListening() {
  clearInterval(listen.progress); clearTimeout(listen.timer);
  try { if (listen.recorder?.state === 'recording') listen.recorder.stop(); } catch (_) {}
  try { listen.stream?.getTracks().forEach(t => t.stop()); } catch (_) {}
  Object.assign(listen, {stream: null, recorder: null, progress: 0, timer: 0});
}
sheetCloseHooks.push(closing => { if (closing.type === 'recognition') stopListening(); });
/* Downmix + resample to 11 kHz WAV: small, and decodable by the recognition API on every browser. */
async function toWav(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return {blob, mime: blob.type || 'audio/mp4'};
  const ctx = new AC();
  try {
    const decoded = await ctx.decodeAudioData((await blob.arrayBuffer()).slice(0));
    const rate = 11025, frames = Math.max(1, Math.ceil(decoded.duration * rate));
    const out = new ArrayBuffer(44 + frames * 2), view = new DataView(out);
    const write = (at, v) => { for (let i = 0; i < v.length; i++) view.setUint8(at + i, v.charCodeAt(i)); };
    write(0, 'RIFF'); view.setUint32(4, 36 + frames * 2, true); write(8, 'WAVE'); write(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true);
    view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, frames * 2, true);
    const channels = Array.from({length: decoded.numberOfChannels}, (_, i) => decoded.getChannelData(i));
    for (let i = 0; i < frames; i++) {
      const pos = i * decoded.sampleRate / rate, base = Math.floor(pos), frac = pos - base;
      let value = 0;
      for (const ch of channels) { const a = ch[Math.min(base, ch.length - 1)] || 0, b = ch[Math.min(base + 1, ch.length - 1)] || a; value += a + (b - a) * frac; }
      value = Math.max(-1, Math.min(1, value / channels.length));
      view.setInt16(44 + i * 2, Math.round(value < 0 ? value * 32768 : value * 32767), true);
    }
    return {blob: new Blob([out], {type: 'audio/wav'}), mime: 'audio/wav'};
  } finally { await ctx.close().catch(() => {}); }
}
function listenPhase(phase, message) {
  const box = document.querySelector('.recognize');
  if (!box) return;
  box.dataset.phase = phase;
  $('recognizeStatus').textContent = message;
  if (phase === 'checking') { $('recognizeBar').style.width = '100%'; $('recognizeCounter').textContent = '녹음 완료 · 음원 확인 중'; }
  if (phase === 'error') { $('recognizeBar').style.width = '0%'; $('recognizeCounter').textContent = '인식할 수 없었어요'; $('recognizeRetry').hidden = false; }
}
async function recognizeMusic() {
  if (listen.busy) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('이 브라우저는 음악 인식을 지원하지 않아요.'); return; }
  listen.busy = true;
  openSheet({type: 'recognition'}, `${sheetFrame('음악 인식')}<section class="recognize" data-phase="permission"><h2 class="sheet__title">지금 들리는 음악</h2>
    <div class="recognize__state" role="status" aria-live="polite"><span class="recognize__dot" aria-hidden="true"></span><p class="recognize__status" id="recognizeStatus">마이크 연결을 기다리고 있어요.</p></div>
    <div class="recognize__progress" aria-hidden="true"><span id="recognizeBar"></span></div>
    <p class="recognize__counter" id="recognizeCounter">마이크 권한을 허용해 주세요.</p>
    <p class="recognize__note">약 9초 동안 주변 음악을 듣고 식별해요. 녹음은 인식 서비스에만 전송되며 HALO에는 저장하지 않아요.</p>
    <button class="btn btn--primary btn--block" id="recognizeRetry" data-action="identify-again" type="button" hidden>다시 인식하기</button>
    <button class="btn btn--secondary btn--block" data-action="identify-cancel" type="button">취소</button></section>`);
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
    if (activeSheet?.type !== 'recognition') { stream.getTracks().forEach(t => t.stop()); return; }
    listen.stream = stream;
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].filter(t => MediaRecorder.isTypeSupported(t));
    const recorder = listen.recorder = new MediaRecorder(stream, types.length ? {mimeType: types[0]} : undefined);
    const parts = [];
    recorder.ondataavailable = e => { if (e.data?.size) parts.push(e.data); };
    const finished = new Promise((resolve, reject) => { recorder.onstop = resolve; recorder.onerror = () => reject(new Error('녹음 오류가 발생했어요.')); });
    recorder.start(250);
    listenPhase('listening', '주변 음악을 듣고 있어요…');
    const began = Date.now();
    listen.progress = setInterval(() => {
      if (activeSheet?.type !== 'recognition' || recorder.state !== 'recording') return;
      const elapsed = Math.min(9000, Date.now() - began);
      $('recognizeBar').style.width = (elapsed / 90).toFixed(1) + '%';
      $('recognizeCounter').textContent = `녹음 중 · ${Math.ceil((9000 - elapsed) / 1000)}초 남음`;
    }, 160);
    listen.timer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 9000);
    await finished;
    clearInterval(listen.progress);
    stream.getTracks().forEach(t => t.stop());
    if (activeSheet?.type !== 'recognition') return;
    if (!parts.length) throw new Error('녹음된 소리가 없어요. 다시 인식해 주세요.');
    listenPhase('checking', '녹음을 마쳤어요. 어떤 노래인지 확인하고 있어요…');
    const type = recorder.mimeType || parts[0].type || 'audio/webm', recorded = new Blob(parts, {type});
    const sample = await toWav(recorded).catch(() => ({blob: recorded, mime: type}));
    if (sample.blob.size > 8 * 1024 * 1024) throw new Error('녹음 용량이 너무 커요. 다시 인식해 주세요.');
    const response = await fetch('/.netlify/functions/recognize-music', {method: 'POST', headers: {'Content-Type': sample.mime}, body: sample.blob, signal: AbortSignal.timeout(24000)});
    const data = await response.json().catch(() => ({}));
    if (activeSheet?.type !== 'recognition') return;
    if (!response.ok || !data.enabled) throw new Error(data.message || '음악 인식 서비스에 연결하지 못했어요.');
    if (!data.artist || !data.title) { listenPhase('error', '어떤 노래인지 인식하지 못했어요. 음악이 잘 들리는 곳에서 다시 시도해 주세요.'); return; }
    stopListening();
    clarityEvent('halo_recognize_success');
    const query = `${data.artist} ${data.title}`.trim();
    openSheet({type: 'recognition-result', query}, `${sheetFrame('음악 인식 결과')}<section class="recognize"><p class="eyebrow">인식한 음악</p><h2 class="sheet__title recognize__title">${esc(data.title)}</h2><p class="listen__artist recognize__artist">${esc(data.artist)}</p><button class="btn btn--primary btn--block" type="button" data-action="identify-search">이 음악 보기 ↗</button><button class="btn btn--secondary btn--block" type="button" data-action="identify-again">다시 인식하기</button></section>`);
  } catch (err) {
    if (activeSheet?.type === 'recognition') listenPhase('error', err?.message || '음악을 인식하지 못했어요. 다시 시도해 주세요.');
  } finally { stopListening(); listen.busy = false; }
}

/* v120: when Korean titles arrive, redraw what is on screen. */
KoreanNames.onChange(() => {
  for (const session of [catalogSearch, typeof setupSearch !== 'undefined' ? setupSearch : null]) if (session?.active) { session.version++; session.notify(); }
  invalidateLights();
  if (state.tab === 'map' && state.onboarded && !activeSheet) refreshMapSoon();
  if (state.tab === 'archive' && !activeSheet) renderLibrary();
  persistSoon();
});
