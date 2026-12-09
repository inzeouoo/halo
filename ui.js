/* HALO — UI primitives: modal sheet, toast, and shared markup snippets. */
'use strict';

const main = $('main');

/* ---------- Toast ---------- */
let toastTimer = 0, undoHandler = null;
function toast(message) {
  const el = $('toast');
  clearTimeout(toastTimer);
  undoHandler = null;
  el.classList.remove('toast--undo');
  el.textContent = message;
  el.classList.add('is-shown');
  toastTimer = setTimeout(() => el.classList.remove('is-shown'), 2500);
}
function undoToast(message, onUndo) {
  const el = $('toast');
  clearTimeout(toastTimer);
  undoHandler = onUndo;
  el.classList.add('toast--undo', 'is-shown');
  el.innerHTML = `<span>${esc(message)}</span><button type="button" data-action="toast-undo">실행 취소</button>`;
  toastTimer = setTimeout(() => {
    undoHandler = null;
    el.classList.remove('is-shown');
    setTimeout(() => { el.classList.remove('toast--undo'); el.textContent = ''; }, 250);
  }, 6000);
}
function runUndo() {
  const fn = undoHandler;
  undoHandler = null;
  clearTimeout(toastTimer);
  $('toast').classList.remove('toast--undo');
  fn?.();
}

/* ---------- Modal sheet ---------- */
let activeSheet = null;          // {type, id, …} of the open sheet
let sheetReturn = null;          // artist/album list to return to after closing a song opened from it
const sheetCloseHooks = [];
function sheetFrame(label) {
  return `<div class="sheet__top"><span>${esc(label)}</span><button class="sheet__close" type="button" data-action="close-sheet" aria-label="닫기">×</button></div>`;
}
function openSheet(meta, html, {variant = ''} = {}) {
  const keepReturn = sheetReturn, wasOpen = Boolean(sheetEl());
  closeSheet({stopAudio: false, restore: false, replacing: true});
  sheetReturn = keepReturn;
  activeSheet = meta;
  const root = $('sheetRoot');
  root.innerHTML = `<div class="sheet-backdrop ${wasOpen ? 'is-steady' : ''}" data-action="close-sheet"></div><section class="sheet ${variant}" role="dialog" aria-modal="true" aria-label="음악과 취향 정보" tabindex="-1">${html}</section>`;
  document.body.classList.add('has-sheet');
  const dialog = root.querySelector('.sheet');
  dialog.scrollTop = 0;
  requestAnimationFrame(() => dialog.focus({preventScroll: true}));
  if (typeof Player !== 'undefined') Player.paintButtons();   // v122: a song already playing shows ■ 정지 in the window too
  return dialog;
}
const sheetEl = () => $('sheetRoot').querySelector('.sheet');
/* v120: a closing sheet is moved to a short-lived layer that fades it out, so nothing just vanishes. */
function fadeOutSheet(replacing) {
  const root = $('sheetRoot'), old = root.querySelector('.sheet');
  if (!old || reducedMotion()) return;
  const ghost = document.createElement('div');
  ghost.className = 'sheet-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  if (!replacing) { const backdrop = root.querySelector('.sheet-backdrop'); if (backdrop) ghost.appendChild(backdrop); }
  ghost.appendChild(old);
  document.body.appendChild(ghost);
  setTimeout(() => ghost.remove(), 230);
}
function closeSheet({stopAudio = true, restore = true, replacing = false} = {}) {
  if (restore && stopAudio && activeSheet?.type === 'track' && sheetReturn) {
    const back = sheetReturn;
    sheetReturn = null;
    Player.stop();
    openSheet(back.meta, back.html);
    back.after?.();
    requestAnimationFrame(() => { const d = sheetEl(); if (d) d.scrollTop = back.scrollTop; });
    return;
  }
  if (stopAudio) sheetReturn = null;
  const closing = activeSheet;
  activeSheet = null;
  fadeOutSheet(replacing);
  $('sheetRoot').innerHTML = '';
  document.body.classList.remove('has-sheet');
  if (closing) for (const hook of sheetCloseHooks) hook(closing, {stopAudio, restore});
  if (stopAudio && (closing || Player.active)) Player.stop();
}
/* Remember the current list sheet so a song opened from it can return there. */
function rememberSheetForReturn(after) {
  const dialog = sheetEl();
  sheetReturn = dialog && activeSheet ? {meta: activeSheet, html: dialog.innerHTML, scrollTop: dialog.scrollTop, after} : null;
}

document.addEventListener('keydown', e => {
  if (!activeSheet) return;
  if (e.key === 'Escape') { closeSheet(); return; }
  if (e.key !== 'Tab') return;
  const dialog = sheetEl();
  if (!dialog) return;
  const focusable = [...dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el => el.getClientRects().length);
  if (!focusable.length) { e.preventDefault(); dialog.focus(); return; }
  const first = focusable[0], last = focusable.at(-1);
  if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

/* Replaces innerHTML only when the markup changed (keeps taps and scroll stable while results stream in). */
function setHTML(el, html) {
  if (!el || el.__html === html) return;
  el.__html = html;
  el.innerHTML = html;
}

/* ---------- Shared markup ---------- */
const ICON_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/></svg>';

function songRow(t, action = 'open-track', extra = '') {
  if (!t) return '';
  const art = safeUrl(t.artworkUrl);
  return `<button type="button" class="song-row" data-action="${esc(action)}" data-id="${esc(t.id)}" ${extra}>${art ? `<img class="song-row__art" loading="lazy" alt="" src="${esc(art)}" referrerpolicy="no-referrer">` : '<span class="song-row__art" aria-hidden="true"></span>'}<span class="song-row__main"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}${t.noPreview ? ' · 미리듣기 없음' : ''}</small></span><span class="row-chevron" aria-hidden="true">›</span></button>`;
}
/* Song row with artwork (search results): tap the row to open, ▶ to preview right away. */
function songTile(t, action = 'open-track') {
  if (!t) return '';
  const art = safeUrl(t.artworkUrl);
  return `<div class="song-tile"><button type="button" class="song-tile__open" data-action="${esc(action)}" data-id="${esc(t.id)}">${art ? `<img loading="lazy" alt="" src="${esc(art)}" referrerpolicy="no-referrer">` : '<span class="song-tile__art" aria-hidden="true"></span>'}<span class="song-tile__body"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}${t.album ? ' · ' + esc(t.album) : ''}</small></span></button><button type="button" class="song-tile__play" data-action="toggle-preview" data-id="${esc(t.id)}" data-compact="1" aria-label="${esc(t.title)} 미리듣기">▶</button></div>`;
}
const initialOf = name => esc((String(name || '?').trim().match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase());
function artistAvatar(a, image) {
  return image ? `<img class="avatar" src="${esc(image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="avatar avatar--initial" aria-hidden="true">${initialOf(a.name)}</span>`;
}
function albumRow(a) {
  const art = safeUrl(String(a.artworkUrl100 || '').replace(/100x100/, '200x200'));
  return `<button type="button" class="album-tile" data-action="open-album" data-id="${esc(a.collectionId)}" data-name="${esc(a.collectionName)}">${art ? `<img loading="lazy" alt="" src="${esc(art)}" referrerpolicy="no-referrer">` : '<span class="song-tile__art" aria-hidden="true"></span>'}<span class="song-tile__body"><strong>${esc(a.collectionName)}</strong><small>앨범 · ${esc(a.artistName)}${a.releaseDate ? ' · ' + esc(String(a.releaseDate).slice(0, 4)) : ''}</small></span><span class="song-tile__chev" aria-hidden="true">↗</span></button>`;
}
function songThumb(t) {
  const url = safeUrl(t?.artworkUrl);
  return `<span class="thumb">${url ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true">` : '♫'}</span>`;
}

const linkOut = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const appleSearchUrl = q => 'https://music.apple.com/kr/search?term=' + encodeURIComponent(q);
const spotifySearchUrl = q => 'https://open.spotify.com/search/' + encodeURIComponent(q);
function externalLinks(t) {
  const q = `${t.artist || ''} ${t.title || ''}`.trim();
  if (t.source === 'soundcloud' && safeUrl(t.soundcloudUrl || t.storeUrl)) {
    return `<div class="links">${linkOut(safeUrl(t.soundcloudUrl || t.storeUrl), 'SoundCloud에서 듣기 ↗')}${linkOut(appleSearchUrl(q), 'Apple Music 검색 ↗')}</div>`;
  }
  const direct = t.source === 'spotify' ? null : safeUrl(t.storeUrl), spotify = safeUrl(t.spotifyUrl);
  return `<div class="links">${linkOut(direct || appleSearchUrl(q), direct ? 'Apple Music 곡 열기 ↗' : 'Apple Music 검색 ↗')}${linkOut(spotify || spotifySearchUrl(q), spotify ? 'Spotify 곡 열기 ↗' : 'Spotify 검색 ↗')}</div>`;
}
function otherPlatformLinks(query) {
  const q = String(query || '').trim();
  if (!q) return '';
  const e = encodeURIComponent(q);
  return `<div class="elsewhere"><p class="fine">목록에 없는 정식 발매 음악은 다른 플랫폼의 발매 기록에서도 찾아보세요.</p><div class="links links--wrap">${
    linkOut(appleSearchUrl(q), 'Apple Music 검색 ↗')}${linkOut(spotifySearchUrl(q), 'Spotify 검색 ↗')}${
    linkOut('https://soundcloud.com/search/sounds?q=' + e, 'SoundCloud 검색 ↗')}${
    linkOut('https://www.discogs.com/search/?q=' + e + '&type=all', 'Discogs 발매 기록 ↗')}${
    linkOut('https://bandcamp.com/search?q=' + e, 'Bandcamp 검색 ↗')}</div></div>`;
}

/* Release year only from catalogue metadata — never guessed. */
const releaseYear = t => String(t?.releaseDate || '').match(/^(19\d{2}|20\d{2}|21\d{2})(?:[-T]|$)/)?.[1] || '';
function releaseLine(t) {
  const year = releaseYear(t);
  return `<p class="listen__release" data-release-for="${esc(t.id)}" ${year ? '' : 'hidden'}>${year ? '발매 · ' + esc(year) : ''}</p>`;
}
function paintReleaseYear(t) {
  const node = [...document.querySelectorAll('[data-release-for]')].find(x => x.dataset.releaseFor === String(t.id));
  const year = releaseYear(t);
  if (node && year) { node.textContent = '발매 · ' + year; node.hidden = false; }
}

function noteEditor(t, editing = false) {
  const existing = String(state.notes[songKey(t)] || '').trim();
  if (existing && !editing) {
    return `<section class="note" aria-label="저장한 음악 감상"><p class="note__read" role="status">${esc(existing)}</p><div class="note__actions"><button type="button" class="btn btn--ghost btn--small" data-action="edit-note" data-id="${esc(t.id)}">감상 수정</button></div></section>`;
  }
  return `<section class="note" aria-label="음악 감상 기록"><label class="sr-only" for="noteInput">${esc(t.title)} 감상 작성</label><textarea class="note__input" id="noteInput" maxlength="140" rows="2" placeholder="이 곡에서 마음에 남은 소리를 적어보세요">${esc(existing)}</textarea><button class="btn btn--primary btn--block note__save" type="button" data-action="save-note" data-id="${esc(t.id)}">${existing ? '수정 저장' : '감상 저장'}</button></section>`;
}

function legendMarkup() {
  return `<div class="legend" role="group" aria-label="빛의 색상과 장르 분류">${COLOR_LEGEND.map(e => `<span class="legend__item"><i aria-hidden="true" style="background:${e.color}"></i>${e.label}</span>`).join('')}</div>`;
}
