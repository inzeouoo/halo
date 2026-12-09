/* HALO — first-run taste setup: pick three songs or three genres. */
'use strict';

const setupSearch = new SearchSession(() => renderSetupResults());
let setupTerm = '';
/* Mood cards: tap one to fill three real songs from the app catalogue (each can be swapped out). */
const SETUP_MOODS = [
  ['신나는 아이돌', ['starter-nj-super-shy', 'editorial-603435564', 'editorial-1928341901']],
  ['잔잔한 밤', ['starter-iu-night-letter', 'starter-iu-love-wins', 'editorial-1678104064']],
  ['몽환적인', ['space-song', 'fade-into-you', 'when-sun-hits']],
  ['춤추고 싶은', ['one-more-time', 'i-feel-love', 'le-freak']],
  ['드라이브', ['plastic-love', 'sparkle', 'stay-with-me']],
  ['느긋한 재즈', ['my-funny-valentine', 'naima', 'chega']],
  ['힙합 · R&B', ['electric-relaxation', 'good-days', 'on-on']],
  ['밴드 사운드', ['505', 'someday', 'archie']],
  ['제이팝', ['editorial-329438144', 'editorial-2666030892', 'editorial-904717590']],
  ['클래식', ['editorial-1134801731', 'editorial-2258157983', 'editorial-688640606']]   // v121 (feedback: "장르에 클래식이 없네요")   // v120 (feedback: "제이팝 장르도 있으면")
].map(([name, ids]) => [name, ids.filter(id => TRACK_BY_ID[id])]).filter(([, ids]) => ids.length === 3);
function pickMood(name) {
  const mood = SETUP_MOODS.find(([n]) => n === name);
  if (!mood) return;
  state.selected = [...mood[1]];
  persistSoon(); renderSetup();
  toast('세 곡을 담았어요. 바꾸고 싶은 곡은 ×를 누르고 검색해서 골라 주세요.');
}
const SETUP_GENRE_CHIPS = [['Electronic', '전자음악'], ['R&B', 'R&B'], ['K-Pop', '아이돌'], ['Ballad', '발라드'], ['Hip Hop', '힙합'], ['Indie Rock', '인디 록'], ['House', 'House'], ['Jazz', 'Jazz'], ['J-Pop', '제이팝'], ['Classical', '클래식']];

function renderSetup() {
  const isGenre = state.tasteMode === 'genres';
  const chosen = isGenre ? state.seedGenres : state.selected;
  const topic = isGenre ? '장르' : '음악';
  const pills = chosen.map(value => {
    const t = isGenre ? null : TRACK_BY_ID[value];
    return `<div class="pill"><span class="pill__name">${esc(isGenre ? value : t?.title || value)}${isGenre ? '' : `<small>${esc(t?.artist || '')}</small>`}</span><button type="button" data-action="${isGenre ? 'remove-genre-pick' : 'remove-pick'}" data-id="${esc(value)}" aria-label="선택 취소">×</button></div>`;
  }).join('');
  main.innerHTML = `<section class="setup">
    <div class="setup__step"><span>MY TASTE / SETUP</span><span>${String(chosen.length).padStart(2, '0')} / 03</span></div>
    <h1 class="setup__title">좋아하는 ${topic}을<br>3개 골라주세요.</h1>
    <p class="setup__intro">당신의 취향을 빛으로 만들어요.</p>
    <div class="tabs tabs--split" role="tablist"><button type="button" role="tab" data-action="taste-mode" data-mode="songs" aria-selected="${!isGenre}">음악 3곡</button><button type="button" role="tab" data-action="taste-mode" data-mode="genres" aria-selected="${isGenre}">장르 3개</button></div>
    <label class="search-field"><span aria-hidden="true">⌕</span><input id="searchInput" type="search" placeholder="${isGenre ? '장르 검색' : '노래 또는 아티스트 검색'}" autocomplete="off" value="${esc(setupTerm)}"></label>
    ${!isGenre ? `<div id="setupMoods" ${setupTerm.trim() ? 'hidden' : ''}><p class="label">고르기 어렵다면 · 분위기로 시작하기</p><div class="chips">${SETUP_MOODS.map(([name]) => `<button type="button" class="chip" data-action="pick-mood" data-id="${esc(name)}">${esc(name)}</button>`).join('')}</div></div>` : ''}
    ${isGenre && !setupTerm.trim() ? `<p class="label">장르 탐색</p><div class="chips">${SETUP_GENRE_CHIPS.map(([g, ko]) => `<button type="button" class="chip" data-action="select-genre-seed" data-id="${esc(g)}">${esc(ko)}</button>`).join('')}</div>` : ''}
    <div id="searchResults" class="setup__results"></div>
    <p class="label">선택한 ${topic} ${chosen.length} / 3</p>
    <div class="picked">${pills || '<p class="picked__empty">검색해서 세 가지를 골라주세요.</p>'}</div>
    <button type="button" class="btn btn--primary btn--block btn--tall setup__go" data-action="finish-onboarding" ${chosen.length === 3 ? '' : 'disabled'}>나의 빛 만들기 <span aria-hidden="true">→</span></button>
  </section>`;
  renderSetupResults();
}

/* Suggestions come only from songs, artists and releases the catalogue actually returned. */
function autocompleteMarkup(session) {
  const query = normalize(session.query);
  if (query.length < 2) return '';
  const seen = new Set(), items = [];
  const add = (value, kind, info = '') => {
    const v = String(value || '').trim(), n = normalize(v);
    if (n.length < 2 || !n.includes(query) || n === query || seen.has(kind + '|' + n)) return;
    seen.add(kind + '|' + n);
    items.push({value: v, kind, info, score: (n.startsWith(query) ? 100 : 0) + (kind === '곡' ? 30 : kind === '아티스트' ? 22 : 10) - Math.min(n.length, 100) * .1});
  };
  for (const t of session.results().slice(0, 65)) { add(t.title, '곡', t.artist); add(t.artist, '아티스트'); if (t.album) add(t.album, '앨범', t.artist); }
  session.artists.forEach(a => add(a.name, '아티스트'));
  session.albums.forEach(a => add(a.collectionName, '앨범', a.artistName));
  for (const x of aliasSuggestions(session.query)) items.push({value: x.name, kind: '아티스트', info: x.ko, score: 120});
  const chosen = items.sort((a, b) => b.score - a.score || a.value.length - b.value.length).slice(0, 5);
  if (!chosen.length) return '';
  // v120: compact chips, so the songs (not the suggestions) fill the results area (feedback: "연관검색만 보여 답답").
  return `<div class="suggest suggest--chips"><span class="suggest__label">연관 검색</span>${chosen.map(item => `<button type="button" class="chip suggest__chip" data-action="autocomplete" data-query="${esc(item.value)}" aria-label="${esc(item.value)} ${esc(item.kind)} 검색">${esc(item.value)}<small>${esc(item.kind)}</small></button>`).join('')}</div>`;
}

function renderSetupResults() {
  const target = $('searchResults');
  if (!target) return;
  if (state.tasteMode === 'genres') {
    const query = normalize(setupTerm);
    if (!query) { setHTML(target, ''); return; }
    const list = GENRE_CATALOG.filter(n => normalize(n).includes(query)).slice(0, 40);
    setHTML(target, list.map(n => `<button type="button" class="line-row" data-action="select-genre-seed" data-id="${esc(n)}"><span>${esc(n)}</span><span>＋</span></button>`).join('') ||
      '<p class="fine">일치하는 장르가 없어요. 다른 표기도 검색해 보세요.</p>');
    return;
  }
  const s = setupSearch;
  // v120: the mood cards step aside while searching, so the songs get the room.
  const moods = $('setupMoods');
  if (moods) moods.hidden = Boolean(setupTerm.trim());
  if (!s.active) { setHTML(target, ''); return; }
  // v120: songs with album artwork first (official releases read at a glance); order otherwise unchanged.
  const all = s.results(), withArt = all.filter(t => safeUrl(t.artworkUrl));
  const list = [...withArt, ...all.filter(t => !safeUrl(t.artworkUrl))].slice(0, 45);
  const artists = s.query.trim().length >= 2 ? s.artistMatches(list).slice(0, 6) : [];
  setHTML(target, (s.loading ? '<p class="fine">음악 검색 중…</p>' : '') +
    (s.error ? `<p class="fine">${esc(s.error)}</p>` : '') +
    autocompleteMarkup(s) +
    (list.length ? '<p class="label">노래</p>' + list.map(t => songTile(t, 'select-track')).join('') : '') +
    (s.query.trim().length >= 2 ? `<p class="label label--caps">아티스트</p><div class="artist-list">${artists.map(a =>
      `<button type="button" class="artist-row" data-action="open-artist" data-id="${esc(a.id)}" data-name="${esc(a.name)}"><span>${esc(a.name)}</span><small>전체 곡과 앨범 ↗</small></button>`).join('')}<button type="button" class="artist-row artist-row--wide" data-action="open-artist-name" data-name="${esc(s.query.trim())}"><span>‘${esc(s.query.trim())}’ 아티스트의 전체 곡 보기</span><small>앨범 · 정식 발매곡 ↗</small></button></div>` : '') +
    (!list.length && !s.loading ? '<p class="fine">찾는 곡이 없다면 아티스트명이나 영문 표기로 검색해 보세요.</p>' : ''));
}

function finishSetup() {
  const count = state.tasteMode === 'genres' ? state.seedGenres.length : state.selected.length;
  if (count !== 3) { toast('취향 세 개를 선택해 주세요.'); return; }
  Object.assign(state, {onboarded: true, started: true, introSeen: true, tab: 'map', lastVisitDate: localDay()});
  clarityEvent('halo_setup_complete');
  setupTerm = '';
  setupSearch.clear();
  persist(); render(); window.scrollTo(0, 0);
  setTimeout(() => {
    enrichTaste().then(() => refreshMapSoon());
    // Catalogue ids + genres for the picks, so they can be matched (and shared on the live map).
    tasteTracks().filter(t => !confirmedGenreTags(t).length || !appleIdOf(t)).forEach(t => resolveTrackMeta(t).then(ok => ok && (invalidateLights(), persistSoon())));
    tasteTracks().forEach(t => MusicBrainz.trackGenres(t).then(({genres, level}) => { if (!genres.length) return; if (level === 'artist') t.artistGenres = genres; else t.verifiedRecordingGenres = genres; invalidateLights(); persistSoon(); }));
  }, 700);
}
