/* HALO — today's music question. The answer is a chosen song (kept on this device). */
'use strict';

const dailyPrompt = () => DAILY_QUESTIONS[dayIndex(DAILY_QUESTIONS)].text;
const dailyKind = () => DAILY_QUESTIONS[dayIndex(DAILY_QUESTIONS)].kind;
const daily = {text: '', selected: '', results: [], loading: false, error: '', seq: 0, timer: 0};
sheetCloseHooks.push(closing => { if (closing.type === 'daily') { daily.seq++; clearTimeout(daily.timer); } });

function dailyExploreButton() {
  const kind = dailyKind();
  if (kind === 'discover') return '<button type="button" class="daily__explore" data-action="daily-explore" data-destination="genre">새로운 장르 탐색하기 <span aria-hidden="true">↗</span></button>';
  if (kind === 'connect') return '<button type="button" class="daily__explore" data-action="daily-explore" data-destination="map">빛 지도에서 찾아보기 <span aria-hidden="true">↗</span></button>';
  return '';
}
function selectedSongMarkup(t) {
  return `<span class="daily__picked-label">선택한 음악</span><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small>`;
}
function openDaily(presetId = '') {
  Object.assign(daily, {text: '', results: [], error: '', loading: false, selected: presetId && TRACK_BY_ID[presetId] ? presetId : ''});
  clearTimeout(daily.timer); daily.seq++;
  const entry = state.dailyAnswers[localDay()];
  if (!daily.selected && entry?.trackId && TRACK_BY_ID[entry.trackId]) daily.selected = entry.trackId;
  const chosen = TRACK_BY_ID[daily.selected];
  openSheet({type: 'daily'}, `${sheetFrame('오늘의 질문')}<div class="daily"><h2 class="daily__question">${esc(dailyPrompt())}</h2>
    <label class="daily__search" for="dailySongSearch"><span aria-hidden="true">⌕</span><input type="search" id="dailySongSearch" autocomplete="off" placeholder="노래 또는 아티스트 검색"></label>
    <div id="dailySearchResults" class="daily__results" aria-live="polite"></div>
    <div id="dailySelectedSong" class="daily__picked" ${chosen ? '' : 'hidden'}>${chosen ? selectedSongMarkup(chosen) : ''}</div>
    ${dailyExploreButton()}
    <div class="daily__actions"><button type="button" class="btn btn--secondary" data-action="close-sheet">건너뛰기</button><button type="button" class="btn btn--primary" id="dailySaveBtn" data-action="daily-save" ${chosen ? '' : 'disabled'}>${entry ? '변경하기' : '선택 완료'}</button></div></div>`);
  renderDailyResults();
}
function localDailyMatches(q) {
  const needle = normalize(q), alias = normalize(aliasOf(q));
  if (!needle) return [];
  return uniqueBy(TRACKS.filter(t => t.source === 'catalog' && isEligibleTrack(t) && (normalize(t.title + ' ' + t.artist).includes(needle) || (alias && normalize(t.title + ' ' + t.artist).includes(alias)))), songKey).slice(0, 35);
}
function renderDailyResults() {
  const root = $('dailySearchResults');
  if (!root) return;
  if (!daily.text.trim()) { root.innerHTML = '<p class="daily__hint">제목이나 아티스트를 검색해 주세요.</p>'; return; }
  const list = uniqueBy([...daily.results, ...localDailyMatches(daily.text)], songKey).slice(0, 22);
  root.innerHTML = (daily.loading ? '<p class="daily__hint">검색 중…</p>' : '') + (daily.error ? `<p class="daily__hint">${esc(daily.error)}</p>` : '') +
    list.map(t => `<button type="button" class="daily__result ${daily.selected === t.id ? 'is-selected' : ''}" data-action="daily-choose" data-id="${esc(t.id)}" aria-pressed="${daily.selected === t.id}"><span class="daily__dot"></span><span><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span><span>${daily.selected === t.id ? '✓' : '＋'}</span></button>`).join('') +
    (!list.length && !daily.loading ? '<p class="daily__hint">결과가 없어요. 다른 검색어를 입력해 보세요.</p>' : '');
}
function dailySearch(query) {
  Object.assign(daily, {text: String(query || ''), results: [], error: '', loading: false});
  clearTimeout(daily.timer);
  const seq = ++daily.seq;
  if (daily.text.trim().length < 2) { renderDailyResults(); return; }
  daily.loading = true;
  renderDailyResults();
  daily.timer = setTimeout(async () => {
    try {
      const found = await quickSongSearch(daily.text.trim());
      if (seq !== daily.seq) return;
      daily.results = found.slice(0, 45);
    } catch (_) {
      if (seq !== daily.seq) return;
      daily.error = '음원 검색에 연결할 수 없어요. 이미 확인된 곡 중에서 골라볼 수 있어요.';
    }
    daily.loading = false;
    renderDailyResults();
  }, 520);
}
function chooseDailySong(id) {
  const t = TRACK_BY_ID[id];
  if (!t) return;
  daily.selected = t.id;
  const box = $('dailySelectedSong');
  if (box) { box.innerHTML = selectedSongMarkup(t); box.hidden = false; }
  const save = $('dailySaveBtn');
  if (save) save.disabled = false;
  renderDailyResults();
}
function saveDailyAnswer() {
  const song = TRACK_BY_ID[daily.selected];
  if (!song) { toast('노래를 검색해 선택해 주세요.'); return; }
  clarityEvent('halo_daily_answer');
  state.dailyAnswers[localDay()] = {question: dailyPrompt(), answer: song.title + ' — ' + song.artist, trackId: song.id,
    song: {id: song.id, title: song.title, artist: song.artist, genre: song.genre, genreLabel: song.genreLabel || '', source: song.source || ''}};
  state.discoverCycle = (Number(state.discoverCycle) || 0) + 1;
  dailyPickPending = false;
  invalidateLights(); persist(); closeSheet(); render();
  toast('오늘의 음악을 저장했어요.');
  enrichTaste().then(refreshMapSoon);
}
