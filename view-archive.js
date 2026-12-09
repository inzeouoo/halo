/* HALO — library: playlists ("디깅 플리"), genre folders, notes and history. */
'use strict';

const library = {editing: false, mode: 'playlists', folderId: null, draft: null, picking: null, stack: null};

/* Broad Korean shelf names for saved songs, from their confirmed genre only. */
function shelfName(t) {
  const primary = confirmedGenreTags(t)[0] || '';
  if (!primary) return '장르 미확인';
  const label = normalize(primary).replace(/[-_]/g, ' '), group = genreGroupName(primary);
  if (/hip hop|rap|trap|drill|grime|phonk|힙합/.test(label)) return '힙합';
  if (/r b|r&b|soul|funk|알앤비|소울|gospel/.test(label)) return 'R&B · 소울';
  if (/dream pop|shoegaze|rock|indie|punk|grunge|metal|emo|slowcore|post rock|록|인디/.test(label)) return '록 · 인디';
  if (/electronic|house|techno|ambient|garage|dance|disco|idm|drum|break|jungle|dubstep|synth|electro|trance|trip hop|downtempo|전자|테크노|하우스/.test(label)) return '전자음악';
  if (/jazz|blues|classical|bossa|folk|재즈|클래식/.test(label)) return '재즈 · 어쿠스틱';
  if (/pop|ballad|korean|idol|케이팝|아이돌|발라드|팝/.test(label)) return '팝 · 아이돌';
  return {'전자·댄스': '전자음악', '록·인디': '록 · 인디', '힙합·알앤비': '힙합 · R&B', '재즈·포크·클래식': '재즈 · 클래식 · 어쿠스틱', '팝·세계': '팝 · 아이돌'}[group] || primary;
}
function shelves() {
  const groups = new Map();
  for (const id of state.saved) {
    const t = TRACK_BY_ID[id];
    if (!t) continue;
    const fam = trackFamily(t), name = fam === 'unknown' ? '장르 미확인' : (COLOR_LEGEND.find(c => c.id === fam)?.label || '기타 계열');
    const g = groups.get(name) || groups.set(name, {fam, tracks: []}).get(name);
    if (!g.tracks.some(x => songKey(x) === songKey(t))) g.tracks.push(t);
  }
  const order = COLOR_LEGEND.map(c => c.id);
  return [...groups].sort((a, b) => order.indexOf(a[1].fam) - order.indexOf(b[1].fam)).map(([name, g]) => [name, g.tracks, g.fam]);
}

const folderById = id => state.digFolders.find(f => f.id === id) || null;
const firstArtwork = tracks => tracks.map(t => safeUrl(t?.artworkUrl)).find(Boolean) || '';
function allMusicFolder() {
  return {id: 'all-music', name: state.allMusicName ?? '전체 음악', color: '#DCDCDC', photo: firstArtwork(state.saved.map(id => TRACK_BY_ID[id])), trackIds: [...state.saved], builtIn: true};
}
function inkFor(hex) {
  const rgb = String(hex || '').replace('#', '');
  if (!/^[a-f\d]{6}$/i.test(rgb)) return '#111';
  const [r, g, b] = [0, 2, 4].map(i => parseInt(rgb.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return r * .2126 + g * .7152 + b * .0722 > .36 ? '#171717' : '#ffffff';
}
/* Folder cover: the face plus up to two sleeves of songs actually in the folder. */
function folderCover(f) {
  const color = /^#[0-9a-fA-F]{6}$/.test(f.color || '') ? f.color : '#B5EDAC';
  const tracks = (f.id === 'all-music' ? state.saved : f.trackIds || []).map(id => TRACK_BY_ID[id]).filter(Boolean).slice(-2);
  const sleeves = tracks.map((t, i) => {
    const url = safeUrl(t.artworkUrl);
    return `<span class="folder__sleeve ${i === tracks.length - 1 ? 'folder__sleeve--near' : ''}"><span class="folder__sleeve-text">${esc(t.title)}</span>${url ? `<img src="${esc(url)}" loading="lazy" alt="${esc(t.title)} 앨범 표지" onerror="this.hidden=true" referrerpolicy="no-referrer">` : ''}</span>`;
  }).join('');
  const photo = f.photo || '';
  return `<span class="folder ${tracks.length ? 'folder--sleeved' : ''}" style="--folder:${color};--folder-ink:${inkFor(color)}">${sleeves}<span class="folder__face ${photo ? 'has-photo' : ''}">${photo ? `<img src="${esc(photo)}" alt="${esc(f.name)} 표지" loading="lazy" onerror="this.remove()">` : `<span class="folder__title">${esc(f.name)}</span>`}</span></span>`;
}
function folderTile(f, action, extra = '') {
  return `<div class="folder-tile" data-name="${esc(f.name)}"><button type="button" class="folder-tile__open" data-action="${action}" data-id="${esc(f.id)}" aria-label="${esc(f.name)} 열기">${folderCover(f)}<span class="folder-tile__name"><strong>${esc(f.name)}</strong></span></button>${extra}</div>`;
}

/* ---------- Rings of light: each playlist is a disc whose rings are its genres (width = share) ---------- */
const UNKNOWN_FAMILY = 'unknown';
/* Colour only: confirmed genres first, then the genre the song was filed under in HALO's own catalogue. */
function trackFamily(t) {
  const tags = [...confirmedGenreTags(t), ...(t.artistGenres || [])];
  if (!tags.length && t.genre && t.genre !== 'unclassified') tags.push(GENRES[t.genre]?.name || t.genre);
  return familyFromTags(tags);
}
function genreShares(tracks) {
  const count = new Map();
  tracks.forEach(t => { const f = trackFamily(t); count.set(f, (count.get(f) || 0) + 1); });
  return [...count].map(([family, n]) => ({family, n, color: family === UNKNOWN_FAMILY ? '#d6d3cc' : familyColor(family), label: COLOR_LEGEND.find(c => c.id === family)?.label || '정보 미확인'}))
    .sort((a, b) => (a.family === UNKNOWN_FAMILY) - (b.family === UNKNOWN_FAMILY) || b.n - a.n);
}
/* Concentric rings, biggest share outermost; every ring stays visible (≥ 7 % of the radius). */
function ringPaint(shares, hole = '#262626', inner = 10) {
  if (!shares.length) return '';
  const total = shares.reduce((a, s) => a + s.n, 0), span = 100 - inner;
  let widths = shares.map(s => Math.max(7, span * s.n / total));
  const k = span / widths.reduce((a, b) => a + b, 0); widths = widths.map(w => w * k);
  const stops = [`${hole} 0 ${inner}%`];
  let r = inner;
  [...shares].reverse().forEach((s, i) => { const w = widths[shares.length - 1 - i]; stops.push(`${s.color} ${r.toFixed(2)}% ${(r + w).toFixed(2)}%`); r += w; });
  return `radial-gradient(circle closest-side, ${stops.join(', ')})`;
}
const DISC = 100;                 // every light is the same size
const discSize = () => DISC;
const displayName = f => String(f?.name || '').trim();
/* A playlist's own colour or photo, if chosen, covers the whole light (genre rings otherwise). */
const LABEL_RADIUS = 36;
const folderLabel = f => ({photo: safeUrl(f?.photo) || (String(f?.photo || '').startsWith('data:image/') ? f.photo : ''), color: isHexColor(f?.labelColor) ? f.labelColor : ''});
const isHexColor = c => /^#[0-9a-fA-F]{6}$/.test(String(c || ''));
const hasLabel = l => Boolean(l && (l.photo || l.color));
function discPaint(shares, l) {
  if (l?.photo) return '#eee';
  if (l?.color) return `radial-gradient(circle closest-side, #262626 0 10%, ${l.color} 10% 100%)`;
  return ringPaint(shares) || 'none';
}
function labelMarkup(l) {
  if (!l?.photo) return '';
  return `<span class="disc__photo"><img src="${esc(l.photo)}" alt="" loading="lazy" onerror="this.remove()"></span>`;
}
function discMarkup({key, action, id, name, paint, size, empty = false, vec = '', label = null}) {
  return `<div class="disc" data-key="${esc(key)}" data-vec="${esc(vec)}" style="--s:${size}px">
    <button type="button" class="disc__ring ${empty && !hasLabel(label) ? 'disc__ring--empty' : ''}" data-action="${action}" data-id="${esc(id)}" style="--ring:${paint}" aria-label="${esc(name || '이름 없는 빛')} 열기">${labelMarkup(label)}</button>
    ${name ? `<span class="disc__name">${esc(name)}</span>` : ''}</div>`;
}
/* Layout. Saved spots are kept; the rest fill a staggered grid in order of genre similarity,
   so playlists with a similar mix sit next to each other. */
const FAMILIES = ['electronic', 'rock', 'pop', 'hip', 'jazz', 'general', 'unknown'];
const shareVector = shares => { const total = shares.reduce((a, s) => a + s.n, 0) || 1; return FAMILIES.map(f => (shares.find(s => s.family === f)?.n || 0) / total).join(','); };
function similarityOrder(els) {
  const vec = el => (el.dataset.vec || '').split(',').map(Number);
  const cos = (a, b) => { let d = 0, x = 0, y = 0; a.forEach((v, i) => { d += v * (b[i] || 0); x += v * v; y += (b[i] || 0) ** 2; }); return x && y ? d / Math.sqrt(x * y) : 0; };
  const rest = [...els], out = rest.length ? [rest.shift()] : [];
  while (rest.length) {
    const last = vec(out[out.length - 1]);
    let best = 0, score = -1;
    rest.forEach((el, i) => { const c = cos(last, vec(el)); if (c > score) { score = c; best = i; } });
    out.push(rest.splice(best, 1)[0]);
  }
  return out;
}
/* Default spots: a plain grid, three lights per row, spread across the full width. */
function discSlots(W, rowH) {
  const cols = 3, gapX = Math.max(0, (W - cols * DISC) / (cols - 1)), slots = [];
  for (let r = 0; r < 80; r++) for (let c = 0; c < cols; c++) slots.push({x: Math.round(c * (DISC + gapX)), y: r * (rowH + 10)});
  return slots;
}
const DISC_LABEL = 34;   // room for the name under a light
const overlaps = (a, b, pad = 6) => Math.abs(a.x - b.x) < DISC + pad && Math.abs(a.y - b.y) < DISC + DISC_LABEL + pad;
function layoutBoard(board) {
  if (!board) return;
  const fixed = board.classList.contains('disc-board--fixed');
  const W = board.clientWidth, layout = fixed ? {} : (state.discLayout || {}), els = [...board.querySelectorAll('.disc')];
  const hasNames = els.some(el => el.querySelector('.disc__name')), rowH = DISC + (hasNames ? 30 : 12);
  const placed = [];
  const put = (el, p) => { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; placed.push(p); };
  els.forEach(el => {
    const saved = layout[el.dataset.key];
    el.style.zIndex = saved?.z || '';
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) put(el, {x: Math.max(0, Math.min(W - DISC, saved.x * Math.max(0, W - DISC))), y: Math.max(0, saved.y)});
  });
  const slots = discSlots(W, rowH);
  (fixed ? els : similarityOrder(els.filter(el => !layout[el.dataset.key]))).forEach(el => {
    const slot = slots.find(s => !s.taken && !placed.some(p => overlaps(p, s))) || slots[slots.length - 1];
    slot.taken = true; put(el, slot);
  });
  const bottom = placed.reduce((m, p) => Math.max(m, p.y + rowH), 0);
  board.style.height = Math.max(240, bottom + 30) + 'px';
}
/* Moving lights: only in 배치 편집 mode, so taps open and scrolling stays natural the rest of the time. */
let discDrag = null;
function discPointerDown(e) {
  const el = e.target.closest('.disc'), board = el?.closest('.disc-board.is-editing');
  if (!board || e.button > 0) return;
  e.preventDefault();
  discDrag = {el, board, sx: e.clientX, sy: e.clientY, ox: el.offsetLeft, oy: el.offsetTop, id: e.pointerId, moved: false};
  el.classList.add('is-dragging');
  try { el.setPointerCapture(e.pointerId); } catch (_) {}
}
function discPointerMove(e) {
  const d = discDrag;
  if (!d) return;
  const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
  if (Math.hypot(dx, dy) > 3) d.moved = true;
  const W = d.board.clientWidth, top = Math.max(0, d.oy + dy);
  d.el.style.left = Math.max(0, Math.min(W - DISC, d.ox + dx)) + 'px';
  d.el.style.top = top + 'px';
  if (top + DISC + 60 > d.board.offsetHeight) d.board.style.height = (top + DISC + 60) + 'px';
}
/* A light dropped on another is nudged aside until nothing overlaps. */
function settleDisc(el, board) {
  const W = board.clientWidth, others = [...board.querySelectorAll('.disc')].filter(o => o !== el).map(o => ({x: o.offsetLeft, y: o.offsetTop}));
  let p = {x: el.offsetLeft, y: el.offsetTop};
  if (others.some(o => overlaps(p, o))) {
    // Dropped on another light (or its name): take the nearest free spot of the grid.
    const free = discSlots(W, DISC + 30).filter(sl => !others.some(o => overlaps(sl, o)));
    p = free.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] || p;
  }
  el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  return p;
}
function discPointerUp() {
  const d = discDrag;
  if (!d) return;
  discDrag = null;
  d.el.classList.remove('is-dragging');
  if (!d.moved) return;
  const p = settleDisc(d.el, d.board), W = d.board.clientWidth;
  const z = Math.max(0, ...Object.values(state.discLayout || {}).map(v => Number(v?.z) || 0)) + 1;
  d.el.style.zIndex = z;
  state.discLayout = {...(state.discLayout || {}), [d.el.dataset.key]: {x: W > DISC ? p.x / (W - DISC) : 0, y: p.y, z}};
  persistSoon();
}
document.addEventListener('pointerdown', discPointerDown);
document.addEventListener('pointermove', discPointerMove);
document.addEventListener('pointerup', discPointerUp);
document.addEventListener('pointercancel', discPointerUp);
// While editing, a tap never opens a light.
document.addEventListener('click', e => { if (e.target.closest('.disc-board.is-editing .disc')) { e.stopPropagation(); e.preventDefault(); } }, true);
window.addEventListener('resize', () => layoutBoard(document.querySelector('.disc-board')));
const SHELF_FAMILY = {'전자음악': 'electronic', '록 · 인디': 'rock', '팝 · 아이돌': 'pop', '힙합': 'hip', 'R&B · 소울': 'hip', '힙합 · R&B': 'hip', '재즈 · 어쿠스틱': 'jazz', '장르 미확인': 'unknown'};
/* The how-to line shows only on a person's first visit to each tab (it stays for that visit). */
const discHelpThisVisit = new Set();
function discHelp(tab, text) {
  if (!(state.discHelpSeen || {})[tab]) { discHelpThisVisit.add(tab); state.discHelpSeen = {...(state.discHelpSeen || {}), [tab]: true}; persistSoon(); }
  return discHelpThisVisit.has(tab) ? `<p class="fine disc-help">${esc(text)}</p>` : '';
}
function layoutTools(withNew) {
  if (library.editing) return `<div class="library__tools library__tools--editing"><span class="fine">빛을 끌어서 옮겨 주세요</span><span class="library__tools-end"><button type="button" class="pill-button pill-button--line" data-action="disc-tidy">처음 배치로</button><button type="button" class="pill-button pill-button--dark" data-action="disc-edit">완료</button></span></div>`;
  return `<div class="library__tools library__tools--menu"><button type="button" class="pill-button lib-menu__toggle" data-action="library-menu" aria-expanded="${Boolean(library.menu)}" aria-label="보관함 메뉴">${library.menu ? '✕ 닫기' : '＋ 편집'}</button>
    ${library.menu ? `<div class="lib-menu" role="menu"><button type="button" role="menuitem" data-action="folder-new">새 플리 만들기</button><button type="button" role="menuitem" data-action="disc-edit">배치 편집</button></div>` : ''}</div>`
}
function playlistBoard() {
  const all = allMusicFolder();
  const items = [{f: all, tracks: state.saved.map(id => TRACK_BY_ID[id]).filter(Boolean)}, ...state.digFolders.map(f => ({f, tracks: f.trackIds.map(id => TRACK_BY_ID[id]).filter(Boolean)}))];
  return items.map(({f, tracks}) => {
    const shares = genreShares(tracks), label = f.id === 'all-music' ? null : folderLabel(f);
    const paint = discPaint(shares, label);
    return discMarkup({key: 'p:' + f.id, action: 'folder-open', id: f.id, name: displayName(f), paint, size: DISC, empty: !tracks.length, vec: shareVector(shares), label});
  }).join('');
}
function genreBoard(list) {
  return list.map(([name, tracks, fam]) => discMarkup({key: 'g:' + name, action: 'open-genre-stack', id: name, name,
    paint: `radial-gradient(circle closest-side, #262626 0 10%, ${fam === UNKNOWN_FAMILY ? '#d6d3cc' : familyColor(fam)} 10% 100%)`, size: DISC, vec: FAMILIES.map(f => f === fam ? 1 : 0).join(',')})).join('');
}

function renderLibrary() {
  if (library.folderId) { renderFolder(); return; }
  const saved = state.saved.map(id => TRACK_BY_ID[id]).filter(Boolean);
  backfillArtwork(saved);
  const answers = Object.entries(state.dailyAnswers).filter(([, e]) => e && (e.trackId || String(e.answer || '').trim())).sort(([a], [b]) => b.localeCompare(a));
  const genres = [...new Map([...state.seedGenres, ...state.savedGenres].map(g => [normalize(g), canonicalGenreName(g)])).values()];
  const notes = [...new Map([...saved, ...Object.values(TRACK_BY_ID)].filter(t => t && String(state.notes[songKey(t)] || '').trim())
    .map(t => [songKey(t), {t, note: String(state.notes[songKey(t)]).trim()}])).values()].reverse();
  const shelvesMarkup = () => {
    const list = shelves();
    if (!list.length) return '<button type="button" class="shelf-demo" data-action="demo-genre-stack"><strong>장르별 음악 모아보기 ↗</strong><small>음악을 저장하면 장르에 따라 자동으로 모여요.</small></button>';
    return `<div class="disc-board disc-board--fixed">${genreBoard(list)}</div>`;
  };
  const folders = [allMusicFolder(), ...state.digFolders];
  main.innerHTML = `<section class="page library"><h1 class="page__title">보관함</h1>
    <div class="tabs tabs--inline" role="tablist" aria-label="저장한 음악 보기 방식"><button type="button" role="tab" aria-selected="${library.mode === 'playlists'}" data-action="library-mode" data-mode="playlists">플리</button><button type="button" role="tab" aria-selected="${library.mode === 'genres'}" data-action="library-mode" data-mode="genres">장르별</button></div>
    ${library.mode === 'genres' ? `<section class="library__shelves" role="tabpanel" aria-label="장르별 저장한 음악">${shelvesMarkup()}</section>` : `<section aria-label="나의 빛">
      ${layoutTools(true)}
      <div class="disc-board ${library.editing ? 'is-editing' : ''}">${playlistBoard()}</div></section>`}
    <details class="history"><summary>내 기록 <span aria-hidden="true">＋</span></summary><div class="history__body">
      ${notes.length ? `<details class="history__group history__notes"><summary><strong>내 감상</strong><span class="history__count">${notes.length}</span></summary><div>${notes.map(({t, note}) => `<details class="note-item"><summary><span><span class="note-item__title">${esc(t.title)} <small>${esc(t.artist)}</small></span><span class="note-item__preview">${esc(note)}</span></span><span class="note-item__chevron" aria-hidden="true">⌄</span></summary><p class="note-item__full">${esc(note)}</p><button type="button" class="note-item__link" data-action="open-track" data-id="${esc(t.id)}">곡 보기 · 감상 수정 ↗</button></details>`).join('')}</div></details>` : ''}
      <details class="history__group"><summary>처음 선택한 음악 <span>${state.selected.length}곡</span></summary><div class="history__tracks">${state.selected.map(id => TRACK_BY_ID[id]).filter(Boolean).map(t => `<button type="button" class="history__track" data-action="open-track" data-id="${esc(t.id)}"><span>${esc(t.title)} <small>· ${esc(t.artist)}</small></span><span aria-hidden="true">↗</span></button>`).join('') || '<p class="empty-line">처음 선택한 음악 기록이 없어요.</p>'}</div><p class="fine history__caption">취향을 설정할 때 선택한 음악 · 보관함에 자동 저장되지는 않아요.</p></details>
      <details class="history__group"><summary>관심 장르 <span>${genres.length}</span></summary><div class="history__genres">${genres.map(g => `<button type="button" class="chip" data-action="open-genre" data-id="${esc(g)}">${esc(g)} <span>↗</span></button>`).join('') || '<p class="empty-line">저장한 관심 장르가 없어요.</p>'}</div></details>
      <details class="history__group"><summary>오늘의 질문 <span>${answers.length}</span></summary><div class="history__daily">${answers.map(([date, entry]) => {
        const t = TRACK_BY_ID[entry.trackId] || entry.song || null, info = t ? `${t.title} · ${t.artist}` : entry.answer || '';
        return `<div class="daily-log"><time>${esc(date)}</time><strong>${esc(entry.question || '')}</strong>${t?.id && TRACK_BY_ID[t.id] ? `<button type="button" class="daily-log__track" data-action="open-track" data-id="${esc(t.id)}">${esc(info)} <span>↗</span></button>` : `<p>${esc(info)}</p>`}</div>`;
      }).join('') || '<p class="empty-line">아직 답한 질문이 없어요.</p>'}</div></details>
    </div></details></section>`;
  layoutBoard(main.querySelector('.disc-board'));
}
function filterFolders(value) {
  const q = normalize(value);
  let count = 0;
  for (const el of document.querySelectorAll('.library .folder-tile')) { const ok = !q || normalize(el.dataset.name).includes(q); el.hidden = !ok; if (ok) count++; }
  const empty = $('digNoSearchResults');
  if (empty) empty.hidden = Boolean(count);
}
function trackListRow(t, action, extra = '') {
  return `<div class="track-line"><button type="button" class="track-line__open" data-action="${action}" data-id="${esc(t.id)}" ${extra}>${songThumb(t)}<span class="track-line__text"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span></button><button type="button" class="track-line__more" data-action="track-options" data-id="${esc(t.id)}" aria-label="${esc(t.title)} 음악 관리">···</button></div>`;
}
function renderFolder() {
  const all = library.folderId === 'all-music', f = all ? allMusicFolder() : folderById(library.folderId);
  if (!f) { library.folderId = null; renderLibrary(); return; }
  const songs = (all ? state.saved : f.trackIds).map(id => TRACK_BY_ID[id]).filter(Boolean);
  backfillArtwork(songs);
  const shares = genreShares(songs), name = displayName(f);
  setTimeout(() => Player.paintButtons(), 0);
  main.innerHTML = `<section class="page folder-page"><button type="button" class="back-link back-link--library" data-action="folder-back">← 보관함</button>
    <div class="disc-hero">${(() => { const l = all ? null : folderLabel(f); return `<span class="disc disc--hero" style="--s:212px"><span class="disc__ring ${songs.length || hasLabel(l) ? '' : 'disc__ring--empty'}" style="--ring:${discPaint(shares, l)}">${labelMarkup(l)}</span></span>`; })()}</div>
    <div class="folder-page__head folder-page__head--disc"><div class="folder-page__copy"><h1>${esc(name || '이름 없는 빛')}</h1><p>${songs.length}곡</p></div><button type="button" class="folder-page__edit" data-action="folder-edit" data-id="${esc(f.id)}" aria-label="플리 편집">편집</button></div>
    ${songs.length ? `<button type="button" class="btn btn--primary folder-page__playall" data-action="play-all" data-id="${esc(f.id)}">▶ 전체 재생</button>` : ''}
    ${shares.length && (all || !hasLabel(folderLabel(f))) ? `<div class="disc-legend">${shares.map(x => `<span><i style="background:${x.color}"></i>${esc(x.label)}</span>`).join('')}</div>` : ''}
    ${all ? '' : `<button type="button" class="fab-add" data-action="folder-add" data-id="${esc(f.id)}" aria-label="이 플리에 음악 추가">＋</button>`}
    <div class="track-lines">${songs.length ? songs.map(t => trackListRow(t, 'open-track')).join('') : '<p class="empty-box">아직 담긴 음악이 없어요.</p>'}</div></section>`;
}

/* Saved songs without artwork / genre get them from the catalogue (a few at a time). */
let backfilling = false;
function backfillArtwork(tracks) {
  if (backfilling || !navigator.onLine) return;
  const missing = tracks.filter(t => !safeUrl(t.artworkUrl)).slice(0, 12);
  if (!missing.length) return;
  backfilling = true;
  (async () => {
    let changed = false;
    for (const t of missing) changed = (await resolveTrackMeta(t)) || changed;
    if (changed) { invalidateLights(); persist(); if (state.tab === 'archive' && !activeSheet) renderLibrary(); }
  })().finally(() => { backfilling = false; });
}

/* ---------- Genre shelf sheet ---------- */
function openShelf(name, demo = false) {
  const tracks = demo ? [...TRACKS.filter(t => t.genre === 'house').slice(0, 3), ...TRACKS.filter(t => t.genre === 'techno').slice(0, 2)] : (shelves().find(([n]) => n === name)?.[1] || []);
  if (!tracks.length) { toast('저장된 음악이 없어요.'); return; }
  library.stack = {name: demo ? '미리보기 · 전자음악' : name, tracks, demo};
  openSheet({type: 'genre-stack', id: name}, `${sheetFrame('장르별 음악')}<div class="shelf"><header class="shelf__head"><div><h2>${esc(library.stack.name)}</h2></div><small>${tracks.length} TRACK${tracks.length > 1 ? 'S' : ''}</small></header>
    <div class="track-lines">${tracks.map((t, i) => demo ? `<div class="track-line"><button type="button" class="track-line__open" data-action="shelf-track" data-index="${i}">${songThumb(t)}<span class="track-line__text"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span></button></div>` : trackListRow(t, 'shelf-track', `data-index="${i}"`)).join('')}</div>
    ${demo ? '<p class="fine shelf__hint">예시 컬렉션입니다. 실제 보관함은 저장한 곡으로 만들어져요.</p>' : ''}</div>`, {variant: 'sheet--wide'});
}

/* ---------- Folder editor ---------- */
function openFolderEditor(id) {
  if (id === 'all-music') { openAllMusicEditor(); return; }
  const f = id ? folderById(id) : null;
  if (id && !f) return;
  library.draft = {id: f?.id || null, name: f?.name || '', labelColor: isHexColor(f?.labelColor) ? f.labelColor : '', photo: f?.photo || ''};
  const d = library.draft;
  openSheet({type: 'folder-editor', id: d.id}, `${sheetFrame(f ? '플리 편집' : '새 플리')}<section class="editor"><h2 class="sr-only">${f ? '나의 플리 편집' : '새 플리 만들기'}</h2>
    <label class="editor__label" for="digFolderName">플리 이름 (선택)</label><input class="editor__input" id="digFolderName" type="text" maxlength="44" autocomplete="off" placeholder="비워 두면 원만 보여요" value="${esc(d.name)}">
    <div class="pick-circles">
      <div class="pick-circle"><label class="pick-circle__dot" id="digColorDot" aria-label="가운데 색 고르기"><input type="color" id="digCustomColor" value="${d.labelColor || '#27a6cb'}"></label><span>색</span><button type="button" class="pick-circle__clear" id="digClearColor" data-action="folder-color" data-color="" aria-label="색 지우기">×</button></div>
      <div class="pick-circle"><button type="button" class="pick-circle__dot" id="digPhotoDot" data-action="folder-pick-photo" aria-label="가운데 사진 고르기"></button><span>사진</span><button type="button" class="pick-circle__clear" id="digRemovePhoto" data-action="folder-remove-photo" aria-label="사진 지우기">×</button></div>
    </div>
    <input type="file" id="digFolderPhotoFile" class="sr-file" accept="image/*" aria-label="플리 사진 선택">
    <div class="editor__actions"><button type="button" class="btn btn--secondary" data-action="close-sheet">취소</button><button type="button" id="digEditorSave" class="btn btn--primary" data-action="folder-save">${f ? '변경 저장' : '플리 만들기'}</button></div>
    ${f ? '<button type="button" class="editor__delete" data-action="folder-delete">플리 삭제</button>' : ''}</section>`);
  paintEditorPreview();
}
function openAllMusicEditor() {
  const name = state.allMusicName ?? '전체 음악';
  openSheet({type: 'folder-editor', id: 'all-music'}, `${sheetFrame('플리 편집')}<section class="editor"><h2 class="sr-only">전체 음악 이름 바꾸기</h2>
    <label class="editor__label" for="allMusicName">플리 이름 (선택)</label><input class="editor__input" id="allMusicName" type="text" maxlength="44" autocomplete="off" placeholder="비워 두면 이름 없이 빛만 보여요" value="${esc(name)}">
    <p class="fine editor__help">보관함에 저장한 모든 곡이 담긴 빛이에요. 이름만 바꿀 수 있어요.</p>
    <div class="editor__actions"><button type="button" class="btn btn--secondary" data-action="close-sheet">취소</button><button type="button" class="btn btn--primary" data-action="all-music-save">변경 저장</button></div></section>`);
}
function saveAllMusicName() {
  state.allMusicName = String($('allMusicName')?.value || '').trim().slice(0, 44);
  persist(); closeSheet(); renderLibrary(); toast('이름을 바꿨어요.');
}
function paintEditorPreview() {
  const d = library.draft;
  if (!d) return;
  const color = $('digColorDot'), photo = $('digPhotoDot');
  if (color) { color.style.background = d.labelColor || ''; color.classList.toggle('is-empty', !d.labelColor); }
  if (photo) { photo.innerHTML = d.photo ? `<img src="${esc(d.photo)}" alt="">` : ''; photo.classList.toggle('is-empty', !d.photo); }
  $('digClearColor')?.toggleAttribute('hidden', !d.labelColor);
  $('digRemovePhoto')?.toggleAttribute('hidden', !d.photo);
}
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('이미지를 선택해 주세요.'));
    if (file.size > 20 * 1024 * 1024) return reject(new Error('20MB 이하 사진을 선택해 주세요.'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('지원하지 않는 이미지 파일이에요.')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = 512, cv = document.createElement('canvas');
      cv.width = cv.height = size;
      const ctx = cv.getContext('2d', {alpha: false});
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
      const scale = Math.max(size / img.width, size / img.height), w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      let uri = cv.toDataURL('image/webp', .73);
      if (!uri.startsWith('data:image/webp')) uri = cv.toDataURL('image/jpeg', .72);
      resolve(uri);
    };
    img.src = url;
  });
}
async function pickFolderPhoto(file) {
  if (!library.draft || !file) return;
  const save = $('digEditorSave');
  if (save) save.disabled = true;
  try { library.draft.photo = await resizeImage(file); paintEditorPreview(); toast('사진을 선택했어요. 저장하면 반영돼요.'); }
  catch (err) { toast(err.message || '사진을 읽지 못했어요.'); }
  finally { if (save) save.disabled = false; }
}
function saveFolder() {
  const d = library.draft;
  if (!d) return;
  const name = String($('digFolderName')?.value || '').trim();
  const old = folderById(d.id), fresh = !old;
  const folder = {...(old || {}), id: old?.id || 'dig-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8), name: name.slice(0, 44), labelColor: d.labelColor || '', photo: d.photo || '', trackIds: old?.trackIds || [], createdAt: old?.createdAt || new Date().toISOString()};
  const before = state.digFolders;
  state.digFolders = fresh ? [...before, folder] : before.map(f => f.id === folder.id ? folder : f);
  if (!persist()) { state.digFolders = before; persist(); toast('저장 공간이 부족해요. 더 작은 사진을 선택해 주세요.'); return; }
  library.draft = null; library.folderId = folder.id;
  closeSheet(); renderLibrary();
  toast(fresh ? '새 플리를 만들었어요.' : '플리를 수정했어요.');
}
function deleteFolder() {
  const id = library.draft?.id;
  if (!id || !confirm('플리를 삭제할까요? 저장한 음악 자체는 삭제되지 않아요.')) return;
  state.digFolders = state.digFolders.filter(f => f.id !== id);
  library.folderId = null; library.draft = null;
  persist(); closeSheet(); renderLibrary(); toast('플리를 삭제했어요.');
}
function openFolderPicker(id) {
  const f = folderById(id);
  if (!f) return;
  library.picking = new Set(f.trackIds.filter(x => state.saved.includes(x)));
  const saved = state.saved.map(x => TRACK_BY_ID[x]).filter(Boolean);
  openSheet({type: 'folder-pick', id}, `${sheetFrame('음악 추가')}<section class="editor"><h2 class="editor__title">${esc(displayName(f) || '이름 없는 빛')}</h2><p class="fine editor__help">보관함에 저장한 음악을 골라 이 플리에 넣어주세요.</p>
    <div class="pick-list">${saved.length ? saved.map(t => `<button type="button" class="pick-list__item" aria-pressed="${library.picking.has(t.id)}" data-action="folder-toggle-track" data-id="${esc(t.id)}">${songThumb(t)}<span class="pick-list__text"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span><span class="pick-list__check">✓</span></button>`).join('') : '<p class="empty-box">저장한 음악이 아직 없어요.<br>빛이나 검색에서 음악을 먼저 저장해 주세요.</p>'}</div>
    <div class="editor__actions"><button type="button" class="btn btn--secondary" data-action="close-sheet">취소</button><button type="button" class="btn btn--primary" data-action="folder-save-tracks" id="digSelectedCount">선택한 ${library.picking.size}곡 저장</button></div></section>`);
}

/* ---------- Track options & removal with undo ---------- */
function openTrackOptions(id) {
  const t = TRACK_BY_ID[id];
  if (!t) return;
  const inFolder = library.folderId && library.folderId !== 'all-music';
  openSheet({type: 'track-options', id}, `${sheetFrame('음악 관리')}<section class="options"><h2>${esc(t.title)}</h2><p class="options__artist">${esc(t.artist)}</p>
    ${inFolder ? `<button type="button" data-action="remove-from-folder" data-id="${esc(id)}">이 플리에서 제거</button>` : ''}
    ${state.saved.includes(id) ? `<button type="button" class="options__danger" data-action="remove-from-library" data-id="${esc(id)}">보관함에서 제거</button>` : ''}
    <p class="options__help">보관함에서 제거하면 모든 플리에서도 빠져요.<br>기존 음악 감상 기록은 유지돼요.</p></section>`);
}
function removeTrack(id, fromLibrary) {
  if (!TRACK_BY_ID[id]) return;
  const folder = folderById(library.folderId);
  if (!fromLibrary && !folder) return;
  const snapshot = {saved: [...state.saved], folders: state.digFolders.map(f => ({id: f.id, trackIds: [...f.trackIds]})), folderId: library.folderId};
  if (fromLibrary) {
    state.saved = state.saved.filter(x => x !== id);
    for (const f of state.digFolders) f.trackIds = f.trackIds.filter(x => x !== id);
  } else folder.trackIds = folder.trackIds.filter(x => x !== id);
  invalidateLights(); persist(); closeSheet(); renderLibrary();
  undoToast(fromLibrary ? '보관함에서 제거했어요.' : '플리에서 제거했어요.', () => {
    state.saved = snapshot.saved;
    for (const f of state.digFolders) { const was = snapshot.folders.find(x => x.id === f.id); if (was) f.trackIds = was.trackIds; }
    invalidateLights(); persist(); library.folderId = snapshot.folderId; renderLibrary();
    toast('제거를 취소했어요.');
  });
}
