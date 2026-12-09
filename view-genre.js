/* HALO — genre index (accordion + search) and genre story pages. */
'use strict';

const GENRE_PINNED = new Set(['Classical', 'Jazz', 'Folk', 'Rock', 'Indie Rock', 'Electronic', 'House', 'Hip Hop', 'R&B', 'Pop', 'K-Pop', 'J-Pop', 'Ballad']);

const genreView = {search: '', open: '', expanded: new Set(), visible: 45, detail: ''};
const genreTagged = new Map();   // label → {songs, seen, offset, total, loading, error, visible}

function renderGenreTab() {
  if (genreView.detail) { renderGenreDetail(); return; }
  main.innerHTML = `<section class="page"><h1 class="page__title">장르 탐색</h1>
    <label class="search-field search-field--page"><span aria-hidden="true">⌕</span><input id="genreHubSearch" type="search" value="${esc(genreView.search)}" autocomplete="off" placeholder="장르 검색"></label>
    <div id="genreHubResults" class="genre-index"></div></section>`;
  renderGenreIndex();
}
function renderGenreIndex() {
  const root = $('genreHubResults');
  if (!root) return;
  const q = normalize(genreView.search);
  if (q) {
    const entries = GENRE_CATALOG.filter(n => normalize(n).includes(q) || normalize(GENRES[GENRE_CANONICAL.get(normalize(n))]?.ko || '').includes(q));
    const max = Math.max(35, genreView.visible);
    root.innerHTML = `<p class="genre-index__count">검색 결과 ${entries.length}개</p>` +
      entries.slice(0, max).map(n => `<button type="button" class="line-row line-row--genre" data-action="open-genre" data-id="${esc(genreIdFor(n))}"><span>${esc(n)}</span><span class="row-chevron" aria-hidden="true">›</span></button>`).join('') +
      (entries.length > max ? '<button type="button" class="btn btn--secondary btn--block btn--more" data-action="more-hub-genres">장르 더 보기 ↓</button>' : '') +
      (!entries.length ? `<button type="button" class="line-row line-row--genre" data-action="open-genre" data-id="${esc(genreView.search)}">‘${esc(genreView.search)}’ 장르 검색 ↗</button>` : '');
    return;
  }
  root.innerHTML = GENRE_GROUPS.map(([key, label]) => {
    // v121: the best-known genres of a group come first (Classical was hidden in the alphabetical list).
    const genres = GENRE_CATALOG.filter(n => genreGroupName(n) === key).sort((x, y) => (GENRE_PINNED.has(y) ? 1 : 0) - (GENRE_PINNED.has(x) ? 1 : 0)), open = genreView.open === key;
    const visible = genreView.expanded.has(key) ? genres : genres.slice(0, 16);
    return `<section class="genre-group"><button type="button" class="genre-group__head" data-action="genre-toggle" data-id="${esc(key)}" aria-expanded="${open}"><span>${esc(label)}</span><span aria-hidden="true">${open ? '−' : '＋'}</span></button>${open ? `<div class="genre-group__body">${
      visible.map(n => `<button type="button" class="genre-group__item" data-action="open-genre" data-id="${esc(genreIdFor(n))}"><span>${esc(n)}</span><span class="row-chevron" aria-hidden="true">›</span></button>`).join('')}${
      genres.length > 16 && !genreView.expanded.has(key) ? `<button type="button" class="genre-group__more" data-action="genre-more" data-id="${esc(key)}">이 계열의 장르 ${genres.length - 16}개 더 보기 ↓</button>` : ''}${
      !genres.length ? '<p class="fine">등록된 장르가 없어요.</p>' : ''}</div>` : ''}</section>`;
  }).join('');
}

/* Edited stories live in a separate file, fetched the first time a genre page opens. */
let storiesState = 'idle', storiesTask = null;   // idle | loading | ready | failed
function loadStories() {
  if (window.HALO_STORIES) { storiesState = 'ready'; return Promise.resolve(); }
  if (storiesState !== 'loading') {
    storiesState = 'loading';
    storiesTask = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'js/data-stories.js';
      s.onload = () => { storiesState = window.HALO_STORIES ? 'ready' : 'failed'; resolve(); };
      s.onerror = () => { storiesState = 'failed'; s.remove(); resolve(); };
      document.head.appendChild(s);
    });
  }
  return storiesTask;
}
/* HALO's own edited text (composite store labels, edited stories, GENRES histories). No wiki sources. */
function editedGenreText(label, id) {
  const key = normalize(label), stories = window.HALO_STORIES || {};
  const pick = obj => { const k = Object.keys(obj || {}).find(name => normalize(name) === key); return k ? obj[k] : null; };
  return pick(stories.composite) || pick(stories.edited) || (GENRES[id] || GENRES[GENRE_CANONICAL.get(key)])?.history || pick(stories.extra);
}
/* Genres registered together with this one on the same recordings (≥ 2 songs). */
function coOccurringGenres(label) {
  const selected = normalize(canonicalGenreName(label)), counts = new Map(), names = new Map();
  for (const t of Object.values(TRACK_BY_ID)) {
    const tags = (Array.isArray(t.verifiedRecordingGenres) ? t.verifiedRecordingGenres : []).filter(x => typeof x === 'string' && x.trim());
    if (!tags.some(g => normalize(g) === selected)) continue;
    for (const other of new Set(tags.map(x => x.trim()))) {
      const k = normalize(other);
      if (k === selected) continue;
      counts.set(k, (counts.get(k) || 0) + 1); names.set(k, other);
    }
  }
  return [...counts].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => [names.get(k), `실제 ${c}곡에 함께 등록된 장르`]);
}
/* Alternate artists so one artist does not fill the list. */
function diversify(items) {
  const groups = new Map();
  for (const t of items) { const k = canonicalArtist(t.artist) || '?'; (groups.get(k) || groups.set(k, []).get(k)).push(t); }
  if (groups.size < 2) return items.slice();
  const keys = [...groups.keys()], out = [], recent = [];
  while (out.length < items.length) {
    const available = keys.filter(k => groups.get(k).length);
    if (!available.length) break;
    const next = available.find(k => k !== recent.at(-1) && !recent.slice(-2).includes(k)) || available.find(k => k !== recent.at(-1)) || available[0];
    out.push(groups.get(next).shift()); recent.push(next);
  }
  return out;
}
function diverseTop(items, limit = 12) {
  const first = [], overflow = [], counts = new Map();
  for (const t of diversify(items)) { const k = canonicalArtist(t.artist); const n = counts.get(k) || 0; (n < 2 ? first : overflow).push(t); counts.set(k, n + 1); }
  return diversify(first.concat(overflow).slice(0, limit));
}

function taggedState(label) {
  const k = normalize(label);
  if (!genreTagged.has(k)) genreTagged.set(k, {songs: [], seen: new Set(), offset: 0, total: null, loading: false, error: '', visible: 60});
  return genreTagged.get(k);
}
function renderTaggedSongs(label) {
  if (state.tab !== 'genre' || normalize(genreView.detail) !== normalize(label)) return;
  const root = $('genreTracks');
  if (!root) return;
  const d = taggedState(label), seeds = new Set(genreReferenceTracks(label).map(songKey));
  const songs = d.songs.filter(t => isEligibleTrack(t) && !seeds.has(songKey(t)));
  root.innerHTML = (songs.length ? '<div>' + diversify(songs).slice(0, d.visible).map(t => songRow(t)).join('') + '</div>' : '') +
    (d.loading ? '<p class="fine">같은 장르의 음악을 확인하고 있어요…</p>' : '') +
    (d.error ? `<p class="fine">${esc(d.error)}</p>` : '') +
    (d.total !== null && (d.offset < d.total || songs.length > d.visible) ? '<button type="button" class="btn btn--secondary btn--block btn--more" data-action="more-genre-recordings">같은 장르의 노래 더 보기 ↓</button>' : '') +
    (!songs.length && !d.loading && d.total !== null ? '<p class="fine">등록된 장르 태그 곡이 없거나 데이터 제공이 제한되어 있어요.</p>' : '');
}
async function loadTaggedSongs() {
  const label = genreView.detail;
  if (!label) return;
  const d = taggedState(label);
  if (d.loading) return;
  if (d.songs.length > d.visible) { d.visible += 60; renderTaggedSongs(label); return; }
  if (d.total !== null && d.offset >= d.total) return;
  d.visible += 60; d.loading = true; d.error = '';
  renderTaggedSongs(label);
  try {
    const page = await genreTaggedPage(label, d.offset);
    for (const t of page.tracks) { const k = songKey(t); if (!d.seen.has(k)) { d.songs.push(t); d.seen.add(k); } }
    d.offset += 100; d.total = page.total;
  } catch (_) { d.error = '음악 태그 서버에 연결할 수 없어요. 잠시 후 다시 확인해 주세요.'; d.total ??= 0; }
  finally { d.loading = false; renderTaggedSongs(label); }
}

/* Music for a genre: verified examples, editorial example songs, and the popular songs of the
   genre's representative artists (editorial list, else artists tagged with the genre on MusicBrainz). */
const genreMusicCache = new Map();
function genreArtistsFor(label) {
  const key = normalize(canonicalGenreName(label));
  const entry = Object.entries(GENRE_ARTISTS).find(([name]) => normalize(name) === key || normalize(canonicalGenreName(name)) === key);
  return entry ? entry[1].split('|') : null;
}
function genreMusic(label) {
  const key = normalize(label);
  if (genreMusicCache.has(key)) return genreMusicCache.get(key);
  const task = (async () => {
    let artists = genreArtistsFor(label), source = artists ? 'halo' : 'musicbrainz';
    if (!artists) {
      const d = await MusicBrainz.json('https://musicbrainz.org/ws/2/artist/?' + new URLSearchParams({query: 'tag:"' + String(label).replace(/["\\]/g, ' ') + '"', fmt: 'json', limit: '15'}), 8500).catch(() => ({}));
      artists = (d.artists || []).filter(a => a.name && Number(a.score || 0) >= 60).map(a => a.name).slice(0, 6);
    }
    const lists = await Promise.all(artists.slice(0, 6).map(async name => {
      const {rows} = await Apple.across(['US', 'JP'], {term: name, entity: 'song', attribute: 'artistTerm', limit: '25'}).catch(() => ({rows: []}));
      return uniqueBy(catalogTrackList(rows.filter(r => artistNameMatches(r.artistName, name))), songKey).slice(0, 3);
    }));
    return {artists, source, tracks: lists.flat()};
  })();
  genreMusicCache.set(key, task);
  return task;
}
function genreExampleSongs(label, id) {
  const verified = genreReferenceTracks(label, id);
  const seeds = (GENRE_SEED_INDEX.get(normalize(canonicalGenreName(label)))?.songs || [])
    .map(([title, artist]) => TRACKS.find(t => normalize(t.title) === normalize(title) && canonicalArtist(t.artist) === canonicalArtist(artist))).filter(Boolean);
  return uniqueBy([...verified, ...seeds], songKey);
}
function paintGenreMusic(label, id) {
  const root = $('genreMusic');
  if (!root || normalize(genreView.detail) !== normalize(label)) return;
  const local = genreExampleSongs(label, id);
  let extra = null, requested = [];
  const render = () => {
    if (normalize(genreView.detail) !== normalize(label)) return;
    const songs = diverseTop(uniqueBy([...local, ...requested, ...(extra?.tracks || [])], songKey), 18);
    const who = extra?.artists?.length ? `<p class="fine genre-page__artists">${extra.source === 'musicbrainz' ? 'MusicBrainz에서 이 장르로 태그된 아티스트' : '대표 아티스트'} · ${esc(extra.artists.slice(0, 6).join(' · '))}</p>` : '';
    const shown = new Set(requested.map(appleIdOf)), waiting = Community.mySongs(label).filter(x => !shown.has(x.id));
    const note = songs.length ? '' : '아직 이 장르의 곡을 찾지 못했어요. 알고 있는 곡이 있다면 위의 ＋ 곡 신청으로 알려 주세요.';
    const pend = waiting.length ? `내가 신청한 곡 ${waiting.length}개 · 확인 대기 중` : '';
    const ask = note || pend ? `<div class="contrib"><p class="fine">${[note, pend].filter(Boolean).join(' · ')}</p></div>` : '';
    setHTML($('genreMusic'), (songs.length ? who + songs.map(t => songTile(t)).join('') : extra ? '' : '<p class="fine">이 장르의 음악을 찾고 있어요…</p>') + (extra || songs.length ? ask : ''));
    Player.prefetch(songs.slice(0, 4));
  };
  render();
  Community.songs(label).then(list => { requested = list; render(); });
  genreMusic(label).then(r => { extra = r; render(); });
}
/* Description area: HALO's edited text, then descriptions written by listeners (approved only). */
function paintGenreStory(label, edited) {
  const body = $('genreStoryBody'), src = $('genreStorySource'), more = $('genreContrib');
  if (!body || normalize(genreView.detail) !== normalize(label)) return;
  Community.notes(label).then(notes => {
    if (normalize(genreView.detail) !== normalize(label) || !$('genreStoryBody')) return;
    const approved = new Set(notes.map(n => n.body.trim()));
    const mine = Community.myNotes(label).filter(n => !approved.has(String(n.body).trim()));
    const pendingLine = mine.length ? `<p class="fine">내가 보낸 설명 ${mine.length}개 · 운영자 확인 대기 중</p>` : '';
    if (!edited && notes.length) {
      body.textContent = notes[0].body;
      src.textContent = `이 장르를 아는 분이 쓴 설명 · 운영자 확인${notes[0].sources ? ' · 참고: ' + notes[0].sources : ''}`;
    } else if (!edited) {
      body.textContent = '아직 확인된 설명이 없어요. 이 장르를 잘 안다면 직접 설명을 써 주세요. 운영자가 확인한 뒤 모두에게 보여요.';
    } else {
      src.textContent = 'HALO 편집 설명';
    }
    const others = (edited ? notes : notes.slice(1)).map(n => `<blockquote class="contrib__note"><p>${esc(n.body)}</p><small>이 장르를 아는 분이 쓴 설명 · 운영자 확인${n.sources ? ' · 참고: ' + esc(n.sources) : ''}</small></blockquote>`).join('');
    setHTML(more, `${others}<div class="contrib">${pendingLine}<button type="button" class="pill-button" data-action="genre-note-open" data-id="${esc(label)}">${edited || notes.length ? '✎ 설명 보태기 · 틀린 곳 알려주기' : '✎ 이 장르 설명 쓰기'}</button></div>`);
  });
}
function openGenreNoteEditor(label) {
  openSheet({type: 'genre-note', id: label}, `${sheetFrame('장르 설명 쓰기')}<section class="editor"><h2 class="sheet-title">${esc(label)}</h2>
    <p class="fine editor__help">이 장르를 잘 아는 분이 직접 써 주세요. 보내 주신 글은 운영자가 확인한 뒤에만 공개돼요. 위키백과·나무위키 내용을 옮겨 오는 글은 받지 않아요.</p>
    <label class="editor__label" for="genreNoteBody">어떤 음악인가요?</label>
    <textarea class="editor__input editor__textarea" id="genreNoteBody" rows="7" maxlength="1500" placeholder="언제, 어디서 시작됐는지, 어떤 소리가 특징인지, 들어볼 만한 음악가는 누구인지 (30자 이상)"></textarea>
    <p class="fine" id="genreNoteCount">0 / 1500</p>
    <label class="editor__label" for="genreNoteSources">참고한 자료 (선택)</label>
    <input class="editor__input" id="genreNoteSources" type="text" maxlength="500" autocomplete="off" placeholder="예: 책 이름, 기사, 앨범 해설지, 직접 활동한 경험">
    <div class="editor__actions"><button type="button" class="btn btn--secondary" data-action="close-sheet">취소</button><button type="button" class="btn btn--primary" data-action="genre-note-submit" data-id="${esc(label)}">보내기</button></div></section>`);
}
async function submitGenreNote(b, label) {
  const body = $('genreNoteBody')?.value || '', sources = $('genreNoteSources')?.value || '';
  if (body.trim().length < 30) { toast('설명을 30자 이상 써 주세요.'); $('genreNoteBody')?.focus(); return; }
  b.disabled = true; b.textContent = '보내는 중…';
  const res = await Community.submitNote(label, body, sources);
  if (res.ok) { closeSheet(); toast('고마워요! 운영자가 확인한 뒤 공개돼요.'); clarityEvent('halo_genre_note_sent'); if (normalize(genreView.detail) === normalize(label)) renderGenreDetail(); return; }
  b.disabled = false; b.textContent = '보내기';
  toast({wiki: '위키백과·나무위키 내용은 받지 않아요. 직접 아는 내용으로 써 주세요.', short: '설명을 30자 이상 써 주세요.', limit: '오늘은 더 보낼 수 없어요. 내일 다시 보내 주세요.', offline: '지금은 저장소가 연결되어 있지 않아 보낼 수 없어요.'}[res.reason] || '보내지 못했어요. 잠시 후 다시 시도해 주세요.');
}
const songRequest = {label: '', results: [], timer: 0, gen: 0};
function openSongRequest(label) {
  Object.assign(songRequest, {label, results: []});
  openSheet({type: 'song-request', id: label}, `${sheetFrame('곡 신청')}<section class="editor"><h2 class="sheet-title">${esc(label)}에 어울리는 곡</h2>
    <p class="fine editor__help">곡을 검색해서 신청해 주세요. 운영자가 확인한 뒤 이 장르의 음악에 추가돼요.</p>
    <label class="search-field"><span aria-hidden="true">⌕</span><input id="songRequestSearch" type="search" autocomplete="off" placeholder="곡 이름이나 아티스트"></label>
    <div id="songRequestResults" class="song-request"></div></section>`);
  $('songRequestSearch')?.focus();
}
function songRequestSearch(q) {
  clearTimeout(songRequest.timer);
  const gen = ++songRequest.gen, root = $('songRequestResults');
  if (!root) return;
  if (normalize(q).length < 2) { setHTML(root, ''); return; }
  setHTML(root, '<p class="fine">찾는 중…</p>');
  songRequest.timer = setTimeout(async () => {
    const list = await quickSongSearch(q).catch(() => null);
    if (gen !== songRequest.gen || !$('songRequestResults')) return;
    songRequest.results = (list || []).filter(t => appleIdOf(t)).slice(0, 12);
    const sent = new Set(Community.mySongs(songRequest.label).map(s => s.id));
    setHTML($('songRequestResults'), list === null ? '<p class="fine">검색하지 못했어요. 잠시 후 다시 시도해 주세요.</p>' : songRequest.results.length
      ? songRequest.results.map(t => `<div class="song-request__row">${songThumb(t)}<span class="song-tile__body"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span><button type="button" class="pill-button" data-action="song-request-submit" data-id="${esc(t.id)}" ${sent.has(appleIdOf(t)) ? 'disabled' : ''}>${sent.has(appleIdOf(t)) ? '신청됨' : '신청'}</button></div>`).join('')
      : '<p class="fine">검색 결과가 없어요.</p>');
  }, 320);
}
async function submitSongRequest(b, id) {
  const t = TRACK_BY_ID[id];
  if (!t) return;
  b.disabled = true; b.textContent = '보내는 중…';
  const res = await Community.requestSong(songRequest.label, t);
  if (res.ok) { b.textContent = '신청됨'; if (!res.duplicate) clarityEvent('halo_song_request_sent'); toast(res.duplicate ? '이미 신청한 곡이에요.' : '신청했어요! 운영자가 확인한 뒤 추가돼요.'); return; }
  b.disabled = false; b.textContent = '신청';
  toast({limit: '오늘은 더 신청할 수 없어요. 내일 다시 시도해 주세요.', offline: '지금은 저장소가 연결되어 있지 않아 신청할 수 없어요.'}[res.reason] || '신청하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

function renderGenreDetail() {
  const label = genreView.detail;
  if (!window.HALO_STORIES && storiesState !== 'failed') {
    loadStories().then(() => { if (state.tab === 'genre' && genreView.detail === label) renderGenreDetail(); });
    return;
  }
  const id = Object.keys(GENRES).find(k => normalize(GENRES[k].name) === normalize(label)) || label;
  const g = GENRES[id] || null, edited = editedGenreText(label, id);
  const already = [...state.savedGenres, ...state.seedGenres].some(x => normalize(x) === normalize(label));
  const related = coOccurringGenres(label);
  main.innerHTML = `<section class="page genre-page"><button type="button" class="back-link" data-action="genre-detail-back">← 장르 탐색</button>
    <h1 class="page__title">${esc(label)}</h1>
    <div class="genre-page__story"><p class="genre-page__eyebrow">이 장르는 어떤 음악일까?</p><p class="genre-page__body" id="genreStoryBody">${esc(edited || '설명을 확인하고 있어요…')}</p><p class="genre-page__source" id="genreStorySource"></p><div id="genreContrib"></div>
      ${g?.hear?.length ? `<div class="genre-page__hear"><p class="genre-page__eyebrow">들어볼 부분</p><p>${esc(g.hear.slice(0, 3).join(' · '))}</p></div>` : ''}</div>
    <button type="button" class="genre-page__save ${already ? 'is-saved' : ''}" data-action="save-genre" data-id="${esc(label)}" aria-pressed="${already}">${already ? '✓ 관심 장르 · 누르면 취소' : '＋ 관심 장르 추가'} <span>${already ? '' : '↗'}</span></button>
    <div class="genre-page__music"><div class="genre-page__heading genre-page__heading--row"><span>이 장르의 음악</span><button type="button" class="heading-ask" data-action="song-request-open" data-id="${esc(label)}">＋ 곡 신청</button></div><div id="genreMusic"></div></div>
    <div class="genre-page__music"><p class="genre-page__heading">더 많은 음악</p><div id="genreTracks"></div></div>
    ${related.length ? `<div class="genre-page__music"><p class="genre-page__heading">함께 확인된 장르</p><div class="related">${related.map(([name, why]) => `<button type="button" data-action="open-genre" data-id="${esc(name)}"><strong>${esc(name)}</strong><small>${esc(why)}</small><span class="row-chevron" aria-hidden="true">›</span></button>`).join('')}</div></div>` : '<p class="fine">확인된 유사 장르 없음</p>'}
  </section>`;
  renderTaggedSongs(label);
  paintGenreMusic(label, id);
  paintGenreStory(label, edited);
  if (taggedState(label).total === null) loadTaggedSongs();
}
function openGenre(id) {
  const label = canonicalGenreName(storeGenreName(GENRES[id]?.name || String(id || '').trim()));
  if (!label || !normalize(label)) return;
  closeSheet();
  genreView.detail = label;
  goTab('genre', {keepGenre: true});
}
