/* HALO — app shell: routing, actions and boot. */
'use strict';

const TABS = ['map', 'search', 'genre', 'archive'];

/* v120: a white start page with the HALO logo, shown only on the very first visit; tapping the light enters the app.
   It is its own layer above the app, so background updates underneath never replace it. */
let landing = !state.landingSeen;
function renderLanding() {
  if ($('landing')) return;
  const layer = document.createElement('div');
  layer.id = 'landing';
  layer.className = 'landing-layer';
  document.body.appendChild(layer);
  // Just the light and the name: tapping the softly blinking light starts the app.
  layer.innerHTML = `<section class="landing">
    <button type="button" class="landing__mark" data-action="start-app" aria-label="HALO 시작하기"><span></span></button>
    <h1 class="landing__logo">HALO</h1>
  </section>`;
}
function startApp() {
  if (!landing) return;
  landing = false;
  state.landingSeen = true;
  persistSoon();
  document.body.classList.remove('is-landing');
  clarityEvent('halo_landing_start');
  const layer = $('landing');
  if (layer) { layer.classList.add('is-leaving'); setTimeout(() => layer.remove(), reducedMotion() ? 0 : 700); }
  render();
  window.scrollTo(0, 0);
}

/* v120: every change of screen fades in (opacity only, so fixed buttons inside the page never jump). */
let lastScreenKey = '';
function markScreen() {
  const key = landing ? 'landing' : !state.onboarded ? 'setup' : state.tab;
  if (key === lastScreenKey) return;
  lastScreenKey = key;
  main.classList.remove('screen-in');
  void main.offsetWidth;   // restart the animation
  main.classList.add('screen-in');
  main.classList.remove('screen-out');
}
function render() {
  document.body.classList.toggle('is-landing', landing);
  if (landing) renderLanding();
  markScreen();
  const ready = state.onboarded;
  $('bottomNav').hidden = !ready;
  $('mapGuideBtn').hidden = !(ready && state.tab === 'map');
  // v121: today's question lives in the top bar, so the area under the map belongs to the lights.
  Helper.sync();
  document.querySelectorAll('.tabbar__btn').forEach(b => {
    const on = b.dataset.tab === state.tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  if (!ready) { renderSetup(); return; }
  if (state.tab === 'archive') renderLibrary();
  else if (state.tab === 'search') renderSearchTab();
  else if (state.tab === 'genre') renderGenreTab();
  else renderMap();
}
let renderToken = 0;
function goTab(tab, {keepGenre = false} = {}) {
  if (typeof library !== 'undefined') { library.editing = false; library.menu = false; }
  if (!TABS.includes(tab)) return;
  closeSheet({stopAudio: true, restore: false});
  library.folderId = null;
  state.tab = tab;
  // Paint the navigation immediately; the heavier screen renders on the next frame.
  document.querySelectorAll('.tabbar__btn').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
  if (tab === 'genre' && !keepGenre) {
    Object.assign(genreView, {detail: '', open: '', visible: 45});
    genreView.expanded.clear();
    loadStories();
    MusicBrainz.loadGenreNames().then(added => { if (added && state.tab === 'genre' && !genreView.detail) renderGenreIndex(); });
  }
  persistSoon();
  const token = ++renderToken;
  // v120: the current screen fades out for a moment, then the next one fades in.
  const wait = reducedMotion() || lastScreenKey === tab ? 0 : 180;
  if (wait) main.classList.add('screen-out');
  setTimeout(() => requestAnimationFrame(() => { if (token === renderToken) { render(); window.scrollTo(0, 0); main.classList.remove('screen-out'); } }), wait);
}

/* ---------- Saving ---------- */
function markSaved(t) {
  for (const button of document.querySelectorAll('#sheetRoot [data-action="save-track"]')) {
    const other = TRACK_BY_ID[button.dataset.id];
    if (button.dataset.id === t.id || (other && songKey(other) === songKey(t))) {
      button.disabled = true; button.textContent = '✓ 저장됨'; button.setAttribute('aria-label', '보관함에 저장됨');
    }
  }
  pendingSaveGlow = true;   // the self-light reacts on the next map visit
}
function currentOrigin() {
  if (activeSheet?.type === 'profile') return {id: activeSheet.id, reason: findLight(activeSheet.id)?.reason || ''};
  return activeSheet?.origin || null;
}
function addToLibrary(t) {
  const origin = currentOrigin(), now = new Date().toISOString();
  state.saved.push(t.id);
  state.journey.push({track: t.id, date: now});
  state.connectionHistory.push({trackId: t.id, title: t.title, artist: t.artist, profile: origin?.id || 'search', reason: origin?.reason || '', date: now});
  state.discoverCycle = (Number(state.discoverCycle) || 0) + 1;
  // Analytics: counts successful additions only; no titles, artists or ids are sent.
  clarityEvent('halo_library_save');
  { const n = state.saved.length; if (n === 1 || n % 5 === 0) Helper.react(n === 1 ? '저장한 곡이 당신의 빛에 더해졌어요.' : `저장한 곡 ${n}개 · 빛이 더 선명해졌어요.`); }
  invalidateLights();
  markSaved(t);
  afterSave(t);
}
let enrichTimer = 0;
function afterSave(t) {
  clearTimeout(enrichTimer);
  enrichTimer = setTimeout(() => enrichTaste().catch(() => {}), 1400);
  setTimeout(() => {
    if (t.source === 'peer') verifyPeerSave(t.id);
    else if (!confirmedGenreTags(t).length) resolveTrackMeta(t).then(ok => ok && (invalidateLights(), persistSoon()));
  }, 1200);
}
function saveTrack(id) {
  const t = TRACK_BY_ID[id];
  if (!t || isOwned(t)) { toast('이미 저장한 곡이에요.'); return; }
  addToLibrary(t);
  toast('저장됨');
  persistSoon();
}
/* A song saved from another person's light is replaced by the verified catalogue release. */
async function verifyPeerSave(peerId) {
  const peer = TRACK_BY_ID[peerId];
  if (!peer || peer.source !== 'peer' || !/^\d+$/.test(String(peer.appleTrackId || ''))) return;
  try {
    const {results} = await Apple.lookup({id: String(peer.appleTrackId), entity: 'song', country: 'US'});
    const raw = results.find(r => String(r.trackId) === String(peer.appleTrackId) && isCatalogRelease(r) && songKey({title: r.trackName, artist: r.artistName}) === songKey(peer));
    const verified = raw && addCatalogTrack(raw);
    if (!verified || !state.saved.includes(peerId)) return;
    const swap = id => id === peerId ? verified.id : id;
    state.saved = [...new Set(state.saved.map(swap))];
    state.journey = state.journey.map(h => ({...h, track: swap(h.track)}));
    state.connectionHistory = state.connectionHistory.map(h => ({...h, trackId: swap(h.trackId)}));
    persist();
    if (state.tab === 'archive' && !activeSheet) renderLibrary();
  } catch (_) { /* stays in the library as shared */ }
}
function saveNote(id) {
  const field = $('noteInput'), t = TRACK_BY_ID[id], value = String(field?.value || '').trim();
  if (!t || !value) { toast('감상을 입력해 주세요.'); field?.focus(); return; }
  field.blur();   // dismiss the mobile keyboard within this tap
  const newSong = !libraryKeys().has(songKey(t));
  if (newSong) addToLibrary(t);
  state.notes[songKey(t)] = value;
  persist();
  const editor = sheetEl()?.querySelector('.note');
  if (editor) editor.outerHTML = noteEditor(t);
  toast(newSong ? '음악과 감상을 저장했어요.' : '감상을 저장했어요.');
}
function saveGenre(label) {
  const g = String(label || '').trim(), key = normalize(g);
  if (!g) return;
  const saved = [...state.savedGenres, ...state.seedGenres].some(v => normalize(v) === key);
  if (saved) {   // pressing again cancels
    state.savedGenres = state.savedGenres.filter(v => normalize(v) !== key);
    state.seedGenres = state.seedGenres.filter(v => normalize(v) !== key);
    invalidateLights(); persist(); closeSheet(); render();
    toast('관심 장르에서 뺐어요.');
    return;
  }
  state.savedGenres.push(g);
  invalidateLights(); persist(); closeSheet(); render();
  toast('관심 장르에 추가했어요.');
  enrichTaste().catch(() => {});
}
function toggleSetupPick(id) {
  if (state.selected.includes(id)) state.selected = state.selected.filter(x => x !== id);
  else if (state.selected.length < 3) state.selected.push(id);
  else { toast('세 곡을 먼저 선택해 주세요.'); return; }
  if (activeSheet) closeSheet({stopAudio: false, restore: false});
  setupTerm = ''; setupSearch.clear();
  persist(); renderSetup();
}
function toggleSetupGenre(g) {
  if (state.seedGenres.includes(g)) state.seedGenres = state.seedGenres.filter(x => x !== g);
  else if (state.seedGenres.length < 3) state.seedGenres.push(g);
  else { toast('장르는 세 개까지 선택할 수 있어요.'); return; }
  persist(); renderSetup();
}

/* ---------- Action dispatch (event delegation) ---------- */
const ACTIONS = {
  // sheets & navigation
  'close-sheet': () => closeSheet(),
  'start-app': () => startApp(),
  'toast-undo': () => runUndo(),
  'open-map-guide': () => openGuide(),
  'my-light': () => goTab('archive'),
  // setup
  'taste-mode': b => { state.tasteMode = b.dataset.mode === 'genres' ? 'genres' : 'songs'; setupTerm = ''; setupSearch.clear(); renderSetup(); },
  'select-track': (b, id) => toggleSetupPick(id),
  'remove-pick': (b, id) => { state.selected = state.selected.filter(x => x !== id); persist(); renderSetup(); },
  'select-genre-seed': (b, id) => toggleSetupGenre(String(id || '')),
  'remove-genre-pick': (b, id) => { state.seedGenres = state.seedGenres.filter(x => x !== id); persist(); renderSetup(); },
  'finish-onboarding': () => finishSetup(),
  'autocomplete': b => {
    const q = String(b.dataset.query || '').trim();
    if (!q) return;
    const input = $(state.onboarded ? 'catalogSearchInput' : 'searchInput');
    if (input) { input.value = q; input.focus(); }
    if (state.onboarded) catalogSearch.input(q); else { setupTerm = q; setupSearch.input(q); }
  },
  // map & live
  'open-profile': (b, id) => openLight(id),
  'open-peer-track': (b, id) => {
    const p = findLight(b.dataset.light);
    discoveryOrigin = p ? {id: p.id, reason: p.reason || '', isLiveUser: Boolean(p.isLiveUser)} : null;
    openTrack(id, Boolean(p));
  },
  'enable-live': () => askLiveConsent(),
  'confirm-live': () => { closeSheet({stopAudio: false}); Live.connect(); },
  'disable-live': () => Live.disconnect(),
  // playback & library
  'toggle-preview': (b, id) => Player.toggle(id),
  'play-all': (b, id) => {
    const f = id === 'all-music' ? {trackIds: state.saved} : folderById(id);
    if (f) Player.playAll(f.trackIds, id);
  },
  'save-track': (b, id) => saveTrack(id),
  'save-note': (b, id) => saveNote(id),
  'edit-note': (b, id) => {
    const t = TRACK_BY_ID[id], editor = sheetEl()?.querySelector('.note');
    if (!t || !editor) return;
    editor.outerHTML = noteEditor(t, true);
    $('noteInput')?.focus({preventScroll: true});
  },
  'open-track': (b, id) => openTrack(id),
  'track-options': (b, id) => openTrackOptions(id),
  'remove-from-folder': (b, id) => removeTrack(id, false),
  'remove-from-library': (b, id) => removeTrack(id, true),
  // search, artists, albums
  'identify-start': () => recognizeMusic(),
  'identify-cancel': () => { stopListening(); closeSheet(); },
  'identify-again': () => { closeSheet({stopAudio: false, restore: false}); recognizeMusic(); },
  'identify-search': () => { const q = activeSheet?.query; if (q) searchFor(q); },
  'retry-search': () => catalogSearch.retry(),
  'search-filter': (b, id) => { searchView.filter = id; catalogSearch.visible = id === 'songs' ? Math.max(catalogSearch.visible, 30) : catalogSearch.visible; renderCatalogResults(); window.scrollTo(0, 0); },
  'more-search': () => catalogSearch.loadMore(),
  'search-artist': b => searchFor(b.dataset.name || ''),
  'open-artist': (b, id) => openArtist(b.dataset.name || '아티스트', id || ''),
  'open-artist-name': b => openArtist(b.dataset.name || ''),
  'open-album': (b, id) => openAlbum(id, b.dataset.name || '음반'),
  'more-artist-songs': () => { if (artistView) { artistView.songsVisible += 70; paintArtistSheet(); } },
  'more-artist-albums': () => { if (artistView) { artistView.albumsVisible += 40; paintArtistSheet(); } },
  // genres
  'open-genre': (b, id) => openGenre(id),
  'pick-mood': (b, id) => pickMood(id),
  'gift-open': (b, id) => openGiftPicker(id),
  'gift-reaction': (b, id) => setGiftReaction(b, id),
  'gift-send': (b, id) => sendGiftFromPicker(b, id),
  'open-gift': (b, id) => openGift(id),
  'gift-inbox': () => openGiftInbox(),
  'genre-note-open': (b, id) => openGenreNoteEditor(id),
  'genre-note-submit': (b, id) => submitGenreNote(b, id),
  'song-request-open': (b, id) => openSongRequest(id),
  'song-request-submit': (b, id) => submitSongRequest(b, id),
  'genre-toggle': (b, id) => { genreView.open = genreView.open === id ? '' : id; renderGenreIndex(); },
  'genre-more': (b, id) => { genreView.expanded.add(id); renderGenreIndex(); },
  'more-hub-genres': () => { genreView.visible += 60; renderGenreIndex(); },
  'genre-detail-back': () => { genreView.detail = ''; renderGenreTab(); window.scrollTo(0, 0); },
  'more-genre-recordings': () => loadTaggedSongs(),
  'save-genre': (b, id) => saveGenre(id),
  // library
  'library-mode': b => { library.mode = b.dataset.mode === 'genres' ? 'genres' : 'playlists'; library.folderId = null; library.editing = false; library.menu = false; renderLibrary(); },
  'folder-new': () => { library.menu = false; openFolderEditor(); },
  'library-menu': () => { library.menu = !library.menu; renderLibrary(); },
  'disc-edit': () => { library.menu = false; library.editing = !library.editing; renderLibrary(); },
  'disc-tidy': () => { state.discLayout = Object.fromEntries(Object.entries(state.discLayout || {}).filter(([k]) => !k.startsWith(library.mode === 'genres' ? 'g:' : 'p:'))); persistSoon(); renderLibrary(); },
  'folder-open': (b, id) => { library.folderId = id; renderLibrary(); window.scrollTo(0, 0); },
  'folder-back': () => { library.folderId = null; renderLibrary(); window.scrollTo(0, 0); },
  'folder-edit': (b, id) => openFolderEditor(id || library.folderId),
  'folder-color': b => { if (library.draft) { library.draft.labelColor = b.dataset.color || ''; paintEditorPreview(); } },
  'folder-pick-photo': () => $('digFolderPhotoFile')?.click(),
  'folder-remove-photo': () => { if (library.draft) { library.draft.photo = ''; paintEditorPreview(); } },
  'folder-save': () => saveFolder(),
  'all-music-save': () => saveAllMusicName(),
  'folder-delete': () => deleteFolder(),
  'folder-add': (b, id) => openFolderPicker(id || library.folderId),
  'folder-toggle-track': (b, id) => {
    const set = library.picking;
    if (!set) return;
    set.has(id) ? set.delete(id) : set.add(id);
    b.setAttribute('aria-pressed', String(set.has(id)));
    $('digSelectedCount').textContent = `선택한 ${set.size}곡 저장`;
  },
  'folder-save-tracks': () => {
    const f = folderById(activeSheet?.id);
    if (!f || !library.picking) return;
    f.trackIds = [...library.picking];
    persist(); closeSheet(); renderLibrary(); toast('플리에 음악을 저장했어요.');
  },
  'open-genre-stack': (b, id) => openShelf(id),
  'demo-genre-stack': () => openShelf('전자음악', true),
  'shelf-track': b => {
    const t = library.stack?.tracks[Number(b.dataset.index)];
    if (t) { library.stack = null; closeSheet({stopAudio: false, restore: false}); openTrack(t.id); }
  },
  // daily question
  'daily-open': () => { dailyPickPending = false; openDaily(); },
  'daily-explore': b => { dailyPickPending = true; goTab(b.dataset.destination === 'genre' ? 'genre' : 'map'); toast('음악을 선택하면 오늘의 질문에 답할 수 있어요.'); },
  'daily-use-track': (b, id) => { dailyPickPending = false; openDaily(id); },
  'daily-choose': (b, id) => chooseDailySong(id),
  'daily-save': () => saveDailyAnswer()
};
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-tab]');
  if (nav) { goTab(nav.dataset.tab); return; }
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  ACTIONS[b.dataset.action]?.(b, b.dataset.id);
});
document.addEventListener('input', e => {
  const el = e.target;
  switch (el.id) {
    case 'searchInput':
      setupTerm = el.value;
      state.tasteMode === 'genres' ? renderSetupResults() : setupSearch.input(el.value);
      break;
    case 'catalogSearchInput': if (normalize(el.value) !== catalogSearch.ctx?.norm) searchView.filter = 'all'; catalogSearch.input(el.value); break;
    case 'genreHubSearch': genreView.search = el.value; genreView.visible = 45; renderGenreIndex(); break;
    case 'dailySongSearch': dailySearch(el.value); break;
    case 'digFolderFilter': filterFolders(el.value); break;
    case 'songRequestSearch': songRequestSearch(el.value); break;
    case 'digCustomColor': if (library.draft) { library.draft.labelColor = el.value; paintEditorPreview(); } break;
    case 'genreNoteBody': if ($('genreNoteCount')) $('genreNoteCount').textContent = `${el.value.length} / 1500`; break;
  }
});
document.addEventListener('change', e => {
  if (e.target?.id === 'digFolderPhotoFile') pickFolderPhoto(e.target.files?.[0]);
  else if (e.target?.id === 'digCustomColor' && library.draft) { library.draft.labelColor = e.target.value; paintEditorPreview(); }
});
$('logoBtn').addEventListener('click', () => landing ? startApp() : state.onboarded ? goTab('map') : render());
sheetCloseHooks.push((closing, {stopAudio, restore}) => {
  if (stopAudio && restore && pendingSaveGlow && state.tab === 'map') refreshMapSoon();
});

/* ---------- Boot ---------- */
render();
if (state.onboarded) {
  persist();
  setTimeout(() => enrichTaste().then(refreshMapSoon).catch(() => {}), 900);
  if (state.shareLive) setTimeout(() => Live.loadConfig().then(ok => { if (ok && state.shareLive) Live.connect(); }), 350);
}
// v121: wake the search server early (a cold server made the first search feel slow).
if (!IS_FILE) setTimeout(() => fetch('/.netlify/functions/apple-catalog?action=search&term=halo&entity=song&country=US&limit=1').catch(() => {}), 600);
// Genre stories are only needed on genre pages; fetch them once the app is idle.
setTimeout(() => (window.requestIdleCallback || setTimeout)(() => loadStories()), 4000);
// Earlier HALO builds registered a service worker; remove it so updates are never stuck.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
