/* HALO — the living light map, the guide, live consent and the light (profile) sheet. */
'use strict';

let pendingSaveGlow = false;    // the self-light glows once after a save
let dailyPickPending = false;   // the user is choosing a song for today's question
const sky = {token: 0, nodes: [], els: [], stage: null, svg: null, edges: new Map(), size: {w: 0, h: 0}, started: 0, lastFrame: 0, lastEdges: 0, edgeList: []};

function lightHint(p) {
  const kind = p.isLiveUser ? (p.online ? '접속 중' : '최근 공개') : '추천';
  return kind + ' · ' + familyLabel(p.colorGroup) + (p.sharedGenres?.length ? ' · 공통 ' + p.sharedGenres.slice(0, 2).join(', ') : '') + (p.isLiveUser && !p.eligible ? ' · 내 취향과 연결 없음' : '');
}
function nodeStart(p, i) {
  const seed = fnvHash(p.id), angle = i * 2.399963229728653 - 1.65;
  // Live: people with a shared taste sit close to me; unrelated people stay small on the outer ring.
  const r = p.isLiveUser && !p.eligible
    ? 37 + (seed % 9)
    : Math.max(20, Math.min(40, 40 - Math.min(15, Math.max(0, Number(p.score) || 0) * .35) + ((i * 7) % 11) + (seed % 5) * .45));
  return {x: Math.max(6, Math.min(94, 50 + Math.cos(angle) * r)), y: Math.max(8, Math.min(92, 50 + Math.sin(angle) * r))};
}
/* v120: the live connection is an on/off switch (not a link), so it no longer looks like "오늘의 질문". */
function liveSwitch(on, busy) {
  return `<button type="button" class="live-switch ${on ? 'is-on' : ''} ${busy ? 'is-busy' : ''}" role="switch" aria-checked="${on}" data-action="${on ? 'disable-live' : 'enable-live'}"><span>실시간 연결</span><span class="live-switch__track" aria-hidden="true"><i></i></span></button>`;
}
function renderMap() {
  const glow = pendingSaveGlow;
  // When the connection just changed, draw the switch in its old position and slide it on the next frame.
  const switchFrom = typeof sky.live === 'boolean' ? sky.live : Live.connected;
  pendingSaveGlow = false;
  const lights = currentLights(), live = Live.connected;
  const start = (Number(state.discoverCycle) || 0) % Math.max(1, lights.length);
  // Live shows everyone active in the last 7 days (up to 28, matches first); local recommendations rotate.
  const max = Math.min(live ? 28 : (coarsePointer() ? 10 : 14), lights.length);
  const visible = live ? lights.slice(0, max) : Array.from({length: max}, (_, i) => lights[(start + i) % lights.length]);
  const excluded = new Set([...tasteTracks().map(songKey), ...libraryKeys()]);
  const nodes = visible.map((p, i) => {
    const pos = nodeStart(p, i), seed = fnvHash(p.id), colorGroup = lightColorGroup(p);
    // v120: other people's lights are larger so sharing reads as light, not as dots (feedback: "작은 점처럼 보여요").
    const size = live ? (p.eligible ? 17 + Math.min(10, Math.max(0, (p.score || 0) * .13)) : 9 + Math.min(3, Math.max(0, (p.score || 0) * .08)))
      : 12 + Math.min(10, Math.max(0, (p.score || 5) * .28));
    const genres = p.isLiveUser ? Live.userGenreKeys(p.id)
      : [...new Set(p.songs.map(id => TRACK_BY_ID[id]).filter(t => t && !excluded.has(songKey(t))).flatMap(detailedGenres))];
    return {...p, x: pos.x, y: pos.y, baseX: pos.x, baseY: pos.y, phase: (seed % 628) / 100, speed: .65 + (seed % 9) * .08,
      colorGroup, color: familyColor(colorGroup), size, genreSet: new Set(genres), active: true};
  });
  // Genre overlap between lights, computed once per render (not per frame).
  nodes.forEach((a, i) => { a.overlap = nodes.map((b, j) => j <= i ? 0 : [...a.genreSet].filter(g => b.genreSet.has(g)).length); });

  const orbs = nodes.map((p, i) => `<button type="button" class="orb ${p.isLiveUser ? (p.online ? 'orb--online' : 'orb--earlier') : ''}" data-action="open-profile" data-id="${esc(p.id)}" data-node="${i}" data-hint="${esc(lightHint(p))}" style="--size:${p.size.toFixed(1)}px;--hit:${orbHit(p).toFixed(0)}px;--color:${p.color};--delay:-${(i * .23).toFixed(2)}s" aria-label="${p.isLiveUser ? (p.online ? '지금 접속한 익명 사용자' : '최근 취향을 공개한 익명 사용자') : '취향 기반 추천'} ${i + 1}의 음악 보기 · ${esc(familyLabel(p.colorGroup))}"><span></span></button>`).join('');
  const gifts = live ? Live.giftList().filter(g => !g.seen).slice(0, 6) : [];
  const giftOrbs = gifts.map((g, i) => {
    const angle = i * 2.399963229728653 + .4, r = 13 + (i % 3) * 2.5;
    const color = familyColor(familyFromTags([...confirmedGenreTags(g.track), ...(g.track.artistGenres || [])]));
    return `<button type="button" class="gift" data-action="open-gift" data-id="${esc(g.id)}" style="left:${(50 + Math.cos(angle) * r).toFixed(1)}%;top:${(50 + Math.sin(angle) * r).toFixed(1)}%;--color:${color};--delay:${(i * .35).toFixed(2)}s" aria-label="누군가 보낸 빛 열기 · ${esc(g.reaction)}"><span></span></button>`;
  }).join('');
  const giftCount = live ? Live.giftList().length : 0;
  const onlineCount = nodes.filter(p => p.isLiveUser && p.online).length;
  // v121: one short status line under the switch (feedback: the three lines under the map felt crammed together).
  const liveTag = live ? `${onlineCount}명 지금 활동 · 밝은 빛이 지금 접속한 사람` : (Live.connecting ? '연결 중…' : '');
  const empty = nodes.length ? '' : live
    ? '<div class="sky__empty">아직 음악을 공개한 사용자가 없어요.<br>다른 사람이 취향을 공개하면 빛이 나타나요.</div>'
    : '<div class="sky__empty">표시할 추천 음악이 없어요.<br>검색에서 곡을 저장해 보세요.<button type="button" class="sky__empty-link" data-tab="search">음악 찾기 ↗</button></div>';
  main.innerHTML = `<section class="discover">
    <div class="discover__caption">HALO / ${live ? 'LIVE' : 'DISCOVER'}</div>
    <div class="sky" role="group" aria-label="${live ? '실시간 연결을 공유한 사용자들의 빛' : '내 취향에서 생성된 음악 추천 지도'}">
      <svg class="sky__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
      <button type="button" class="sky__self ${glow ? 'is-glowing' : ''}" data-action="my-light" aria-label="내 음악 보관함 열기"><span></span></button>
      ${orbs}${giftOrbs}${empty}
    </div>
    <div class="discover__live">${liveSwitch(switchFrom, Live.connecting)}${liveTag ? `<span>${liveTag}</span>` : ''}${giftCount ? `<button type="button" data-action="gift-inbox">받은 빛 ${giftCount}${gifts.length ? ` · 새 빛 ${gifts.length}` : ''}</button>` : ''}</div>
  </section>`;
  const stage = main.querySelector('.sky');
  Object.assign(sky, {nodes, stage, svg: stage.querySelector('svg'), els: [...stage.querySelectorAll('.orb')], edges: new Map(), edgeList: [],
    started: performance.now(), lastFrame: 0, lastEdges: 0, live});
  if (switchFrom !== live) requestAnimationFrame(() => requestAnimationFrame(() => {
    const sw = stage.parentElement.querySelector('.live-switch');
    if (!sw) return;
    sw.classList.toggle('is-on', live);
    sw.setAttribute('aria-checked', String(live));
    sw.dataset.action = live ? 'disable-live' : 'enable-live';
  }));
  measureSky();
  spreadNodes();
  Helper.onMap({live, online: onlineCount, total: nodes.filter(p => p.isLiveUser).length});
  const token = ++sky.token;
  requestAnimationFrame(t => paintSky(t, token));
  // Warm up the previews of the first lights so a tap plays immediately.
  setTimeout(() => { if (token === sky.token) Player.prefetch(nodes.slice(0, 8).map(p => lightSongs(p)[0]).filter(Boolean)); }, 1200);
}
/* Lights never sit on top of each other (or on my light): every touch area stays free to tap.
   A few relaxation passes push overlapping lights apart, keeping each one near its spot. */
const orbHit = p => Math.max(30, (p.size || 10) + 14);
function spreadNodes() {
  const {w, h} = sky.size;
  if (!w || !h || !sky.nodes.length) return;
  const drift = 8, pts = sky.nodes.map(p => ({p, x: p.baseX / 100 * w, y: p.baseY / 100 * h, r: orbHit(p) / 2}));
  const self = {x: w / 2, y: h / 2, r: 30};
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      for (const b of [self, ...pts.slice(i + 1)]) {
        let dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
        const need = a.r + b.r + drift;
        if (d >= need) continue;
        if (d < .01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; }
        const push = (need - d) / (b === self ? 1 : 2);
        a.x += dx / d * push; a.y += dy / d * push;
        if (b !== self) { b.x -= dx / d * push; b.y -= dy / d * push; }
        moved = true;
      }
      a.x = Math.max(a.r, Math.min(w - a.r, a.x)); a.y = Math.max(a.r, Math.min(h - a.r, a.y));
    }
    if (!moved) break;
  }
  pts.forEach(({p, x, y}) => { p.baseX = p.x = x / w * 100; p.baseY = p.y = y / h * 100; });
}
function measureSky() {
  if (!sky.stage?.isConnected) return;
  const r = sky.stage.getBoundingClientRect();
  sky.size = {w: r.width, h: r.height};
}
window.addEventListener('resize', () => { measureSky(); spreadNodes(); }, {passive: true});

/* Recomputes which lights are linked: the closest/strongest to me, plus genre-sharing neighbours. */
function computeEdges() {
  const n = sky.nodes, live = sky.live, edges = [];
  const ranked = n.map((p, i) => ({p, i})).filter(({p}) => p.active);
  ranked.filter(({p}) => !live || p.eligible)
    .sort((a, b) => (b.p.score || 0) - (a.p.score || 0) || Math.hypot(a.p.x - 50, a.p.y - 50) - Math.hypot(b.p.x - 50, b.p.y - 50))
    .slice(0, Math.min(9, ranked.length)).forEach(({p, i}) => edges.push({a: null, b: p, key: 'c' + i, peer: false}));
  if (!live) {
    const used = new Set();
    for (let i = 0; i < n.length; i++) {
      if (!n[i].active) continue;
      const related = [];
      for (let j = 0; j < n.length; j++) {
        if (i === j || !n[j].active) continue;
        const overlap = i < j ? n[i].overlap[j] : n[j].overlap[i];
        const distance = Math.hypot(n[i].x - n[j].x, n[i].y - n[j].y);
        if (overlap > 0 && distance < 49) related.push({j, overlap, distance});
      }
      related.sort((a, b) => b.overlap - a.overlap || a.distance - b.distance);
      for (const {j} of related.slice(0, 2)) {
        const key = [i, j].sort((a, b) => a - b).join('-');
        if (!used.has(key)) { used.add(key); edges.push({a: n[i], b: n[j], key, peer: true}); }
      }
    }
  }
  return edges;
}
function syncEdgeElements(edges) {
  const active = new Set();
  for (const e of edges) {
    active.add(e.key);
    let line = sky.edges.get(e.key);
    if (!line) {
      line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('class', e.peer ? 'sky__link sky__link--peer' : 'sky__link');
      sky.svg.appendChild(line);
      sky.edges.set(e.key, line);
      requestAnimationFrame(() => line.classList.add('is-on'));
    } else line.classList.add('is-on');
    line.dataset.removing = '';
  }
  for (const [key, line] of sky.edges) {
    if (active.has(key) || line.dataset.removing) continue;
    line.classList.remove('is-on');
    line.dataset.removing = '1';
    setTimeout(() => { if (line.dataset.removing) { line.remove(); sky.edges.delete(key); } }, 700);
  }
  sky.edgeList = edges;
}
function paintSky(time, token) {
  if (token !== sky.token || state.tab !== 'map' || !sky.stage?.isConnected) return;
  if (document.visibilityState === 'hidden') { sky.paused = token; return; }
  const still = reducedMotion();
  if (sky.lastFrame && time - sky.lastFrame < (coarsePointer() ? 40 : 30) && !still) { requestAnimationFrame(t => paintSky(t, token)); return; }
  sky.lastFrame = time;
  const elapsed = still ? 0 : (time - sky.started) / 1000, {w, h} = sky.size;
  sky.nodes.forEach((p, i) => {
    const el = sky.els[i];
    if (!el) return;
    p.x = Math.max(8, Math.min(92, p.baseX + Math.sin(elapsed * .12 * p.speed + p.phase) * 1.25 + Math.sin(elapsed * .045 + p.phase) * .6));
    p.y = Math.max(8, Math.min(92, p.baseY + Math.cos(elapsed * .10 * p.speed + p.phase) * 1.1));
    // Recommendation previews gently come and go; live users follow real presence.
    const cycle = ((time - sky.started) / 24000 + i * .618) % 1;
    const fade = !sky.live && !still && i >= 6 ? (cycle < .07 ? cycle / .07 : cycle > .92 ? (1 - cycle) / .08 : 1) : 1;
    const opacity = Math.max(0, Math.min(1, fade * (p.isLiveUser ? (p.online ? 1 : .52) : 1)));
    el.style.transform = `translate3d(${(p.x / 100 * w).toFixed(1)}px,${(p.y / 100 * h).toFixed(1)}px,0) translate(-50%,-50%)`;
    el.style.opacity = opacity.toFixed(3);
    el.style.pointerEvents = fade < .2 ? 'none' : '';
    p.active = fade > .25;
  });
  if (!sky.lastEdges || time - sky.lastEdges >= 300 || still) { syncEdgeElements(computeEdges()); sky.lastEdges = time; }
  for (const e of sky.edgeList) {
    const line = sky.edges.get(e.key);
    if (!line) continue;
    line.setAttribute('x1', (e.a ? e.a.x : 50).toFixed(2)); line.setAttribute('y1', (e.a ? e.a.y : 50).toFixed(2));
    line.setAttribute('x2', e.b.x.toFixed(2)); line.setAttribute('y2', e.b.y.toFixed(2));
  }
  if (!still) requestAnimationFrame(t => paintSky(t, token));
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && sky.paused === sky.token && state.tab === 'map') {
    sky.paused = null;
    const t = sky.token;
    requestAnimationFrame(time => paintSky(time, t));
  }
});

/* Re-render the map only when it is the visible, idle screen. */
let mapRefreshQueued = false;
function refreshMapSoon() {
  if (mapRefreshQueued) return;
  mapRefreshQueued = true;
  requestAnimationFrame(() => setTimeout(() => {
    mapRefreshQueued = false;
    if (state.tab === 'map' && state.onboarded && !activeSheet) renderMap();
  }, 0));
}
Live.onChange(() => { invalidateLights(); refreshMapSoon(); });

function openGuide() {
  openSheet({type: 'map-guide'}, `${sheetFrame('HALO 안내')}<h2 class="guide__title">빛으로 발견하는 음악</h2>
    <p class="guide__lead">다른 사람의 음악 취향을 따라 새로운 노래를 발견해요.</p>
    <div class="guide__section"><h3>사용 방법</h3><div class="guide__steps"><span>01. 빛 선택</span><span>02. 음악 재생</span><span>03. 보관함 저장</span></div></div>
    <div class="guide__section"><h3>지도 읽기</h3><p>가운데가 내 빛이에요. 주변 빛을 누르면 그 빛의 음악이 들려요. 빛이 클수록 나와 취향이 닮았어요.${Live.connected ? ' 밝은 빛은 지금 접속한 사람, 흐린 빛은 최근 7일 안에 다녀간 사람이에요.' : ''}</p></div>
    <div class="guide__section"><h3>빛의 색상</h3>${legendMarkup()}<p class="guide__fine">빛의 색은 그 빛에서 처음 들리는 곡의 장르예요.</p></div>
    ${Live.connected ? '<p class="guide__status">지금 실시간 연결 중이에요</p>' : ''}
    <button type="button" class="btn btn--primary btn--block guide__done" data-action="close-sheet">확인</button>
    ${window.HALO_STORY_URL ? `<a class="guide__story" href="${esc(window.HALO_STORY_URL)}" target="_blank" rel="noopener">How it evolved ↗</a>` : ''}`);
}

async function askLiveConsent() {
  if (!Live.configured() && !await Live.loadConfig()) { toast('실시간 연결 설정이 필요해요.'); return; }
  openSheet({type: 'live-consent'}, `${sheetFrame('익명 취향 연결')}<h2 class="sheet__title">음악만으로 연결해요.</h2><p class="prose">저장한 음악과 확인된 장르만 익명으로 공유해요. 개인 감상과 질문 원문은 다른 사용자에게 전송하지 않아요. 공개한 취향은 마지막 활동 후 최대 7일 동안 최근 공개 취향으로 표시될 수 있어요.</p><button class="btn btn--primary btn--block" data-action="confirm-live" type="button">실시간 연결 시작</button>`);
}

/* ---------- Light (profile) sheet ---------- */
let discoveryOrigin = null;   // the light a song was discovered from
function openLight(id) {
  const p = findLight(id);
  if (!p) return;
  const songs = lightSongs(p), lead = songs[0];
  discoveryOrigin = {id: p.id, reason: p.reason || '', isLiveUser: Boolean(p.isLiveUser), online: Boolean(p.online)};
  const label = p.isLiveUser ? '다른 사람의 빛' : '음악 발견';
  if (!lead) {
    const why = p.isLiveUser ? (p.eligible ? (p.reason || '음악 취향이 비슷한 사용자예요.') : '현재 나와 겹치는 음악 취향이 확인되지 않았어요.') : '새로 발견할 음악이 없어요.';
    openSheet({type: 'profile', id, leadId: null}, `${sheetFrame(label)}<div class="listen">${p.isLiveUser ? '<p class="eyebrow">실제 사용자의 공개 취향</p>' : ''}<h2 class="listen__title">${p.isLiveUser && !p.eligible ? '아직 닿지 않은 빛' : p.eligible ? '취향이 닮은 빛' : '새 음악 발견'}</h2><p class="listen__reason">${esc(why)}</p><p class="prose">${p.isLiveUser && !p.eligible ? '이 사람이 공개한 새로운 음악이 아직 없어요.' : '아직 소개할 새로운 곡이 없어요.'} 이미 보관함에 저장한 곡은 다시 표시하지 않아요.</p>${p.isLiveUser && Live.connected ? `<button type="button" class="listen__genre listen__gift" data-action="gift-open" data-id="${esc(p.id)}">✦ 이 사람에게 빛 보내기 <span>↗</span></button>` : ''}</div>`);
    return;
  }
  const genre = genreDisplay(lead), genreLabel = genre !== UNKNOWN_GENRE ? genre : (!UNKNOWN_LABEL_RE.test(String(lead.genreLabel || '')) && lead.genreLabel ? lead.genreLabel : '');
  const status = p.isLiveUser ? (p.online ? '지금 접속 중' : '최근 공개한 취향') : '';
  const reason = p.sharedLead ? '다른 빛과 같은 곡을 좋아하는 사람이에요 · ' + (p.reason || '공개 취향') : p.isLiveUser ? (p.eligible ? (p.reason || '공통 음악 취향') : '아직 닿지 않은 빛 · 공통 취향은 없지만 공개 음악을 들어볼 수 있어요') : (p.reason && !p.reason.startsWith('새로운 음악 탐색') ? p.reason : '취향 기반 자동 추천');
  const others = songs.slice(1).map(t => songRow(t, dailyPickPending ? 'daily-use-track' : 'open-peer-track', dailyPickPending ? '' : `data-light="${esc(id)}"`)).join('');
  openSheet({type: 'profile', id, leadId: lead.id}, `${sheetFrame(label)}<div class="listen listen--light">
    <div class="listen__origin-orb" style="--origin:${esc(familyColor(lightColorGroup(p)))}"><span></span></div>
    ${status ? `<p class="eyebrow">이 빛에서 발견한 음악 · ${esc(status)}</p>` : ''}
    <h2 class="listen__title">${esc(lead.title)}</h2><p class="listen__artist">${esc(lead.artist)}</p>${releaseLine(lead)}
    <p class="listen__reason">${esc(reason)}</p><p class="listen__meta" data-genre-for="${esc(lead.id)}">${esc(genreLineText(lead))}</p>
    ${dailyPickPending ? `<div class="daily-context"><p class="eyebrow">오늘의 질문 · 빛에서 음악 고르기</p><p class="daily-context__q">${esc(dailyPrompt())}</p><p class="daily-context__hint">이 빛의 음악 중 한 곡을 선택해 답할 수 있어요.</p></div>` : ''}
    ${playControls(lead)}
    ${dailyPickPending ? `<button type="button" class="pick-answer pick-answer--strong" data-action="daily-use-track" data-id="${esc(lead.id)}">오늘의 질문에 이 곡 선택하기 <span aria-hidden="true">↗</span></button>` : ''}
    <div class="listen__links">${externalLinks(lead)}</div>
    <details class="fold"><summary>${state.notes[songKey(lead)] ? '내 감상 보기' : '내 감상 남기기'} <span aria-hidden="true">＋</span></summary>${noteEditor(lead)}</details>
    <details class="fold"><summary>${dailyPickPending ? '이 빛에서 다른 곡 고르기' : '이 빛에서 다른 음악 발견'} <small>${Math.max(0, songs.length - 1)}곡</small><span aria-hidden="true">＋</span></summary><div class="fold__list">${others || '<p class="fine">더 보여줄 곡이 없어요.</p>'}</div></details>
    ${genreLabel ? `<button type="button" class="listen__genre" data-action="open-genre" data-id="${esc(genreLabel)}">${esc(genreLabel)} 장르 알아보기 <span>↗</span></button>` : ''}
    ${p.isLiveUser && Live.connected ? `<button type="button" class="listen__genre listen__gift" data-action="gift-open" data-id="${esc(p.id)}">✦ 이 사람에게 빛 보내기 <span>↗</span></button>` : ''}
  </div>`);
  fillTrackDetails(lead);
}

/* ---------- 빛 보내기 ---------- */
const giftDraft = {to: '', reaction: 0};
function giftableSongs() {
  return uniqueBy([...state.selected, ...state.saved].map(id => TRACK_BY_ID[id]).filter(t => t && appleIdOf(t)), songKey).reverse();
}
function openGiftPicker(lightId) {
  if (!Live.connected) { toast('실시간 연결 중에만 빛을 보낼 수 있어요.'); return; }
  Object.assign(giftDraft, {to: lightId, reaction: 0});
  const songs = giftableSongs();
  openSheet({type: 'gift-pick', id: lightId}, `${sheetFrame('빛 보내기')}<section class="editor"><h2 class="sheet-title">내 곡 하나를 빛으로 보내요</h2>
    <p class="fine editor__help">받는 사람의 지도에 새 빛이 날아가요. 이름이나 글 없이, 곡과 짧은 한마디만 전해져요.</p>
    <div class="chips" role="radiogroup" aria-label="함께 보낼 한마디">${Live.GIFT_REACTIONS.map((r, i) => `<button type="button" class="chip" role="radio" data-action="gift-reaction" data-id="${i}" aria-checked="${i === 0}">${esc(r)}</button>`).join('')}</div>
    <div class="song-request">${songs.length ? songs.map(t => `<div class="song-request__row">${songThumb(t)}<span class="song-tile__body"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span><button type="button" class="pill-button" data-action="gift-send" data-id="${esc(t.id)}">보내기</button></div>`).join('')
      : '<p class="fine">보낼 수 있는 곡이 없어요. 검색에서 곡을 보관함에 저장해 주세요.</p>'}</div></section>`);
}
function setGiftReaction(b, i) {
  giftDraft.reaction = Number(i) || 0;
  b.parentElement.querySelectorAll('[data-action="gift-reaction"]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
}
async function sendGiftFromPicker(b, trackId) {
  b.disabled = true; b.textContent = '보내는 중…';
  const res = await Live.sendGift(giftDraft.to, trackId, giftDraft.reaction);
  if (res.ok) { closeSheet(); toast('빛을 보냈어요 ✦'); clarityEvent('halo_light_sent'); return; }
  b.disabled = false; b.textContent = '보내기';
  toast(res.reason === 'limit' ? '오늘은 더 보낼 수 없어요. 내일 다시 보내 주세요.' : '보내지 못했어요. 상대가 연결을 해제했을 수 있어요.');
}
function openGift(id) {
  const g = Live.giftList().find(x => x.id === String(id));
  if (!g) return;
  Live.markGiftSeen(g.id);
  const t = g.track, replyTo = 'user-' + g.sender, canReply = Live.connected && findLight(replyTo);
  openSheet({type: 'gift', id: g.id}, `${sheetFrame('받은 빛')}<div class="listen listen--light">
    <div class="listen__origin-orb" style="--origin:${esc(familyColor(familyFromTags([...confirmedGenreTags(t), ...(t.artistGenres || [])])))}"><span></span></div>
    <p class="eyebrow">누군가 보낸 빛${g.at ? ' · ' + esc(g.at.slice(0, 10)) : ''}</p>
    <h2 class="listen__title">${esc(t.title)}</h2><p class="listen__artist">${esc(t.artist)}</p>${releaseLine(t)}
    <p class="listen__reason">“${esc(g.reaction)}”</p><p class="listen__meta" data-genre-for="${esc(t.id)}">${esc(genreLineText(t))}</p>
    ${playControls(t)}
    <div class="listen__links">${externalLinks(t)}</div>
    ${canReply ? `<button type="button" class="listen__genre listen__gift" data-action="gift-open" data-id="${esc(replyTo)}">✦ 나도 빛 보내기 <span>↗</span></button>` : ''}
  </div>`);
  fillTrackDetails(t);
}
function openGiftInbox() {
  const list = Live.giftList();
  openSheet({type: 'gift-inbox'}, `${sheetFrame('받은 빛')}<section class="editor"><h2 class="sheet-title">받은 빛 ${list.length}</h2>
    <div class="song-request">${list.map(g => `<div class="song-request__row">${songThumb(g.track)}<span class="song-tile__body"><strong>${esc(g.track.title)}</strong><small>${esc(g.track.artist)} · “${esc(g.reaction)}”${g.seen ? '' : ' · 새 빛'}</small></span><button type="button" class="pill-button" data-action="open-gift" data-id="${esc(g.id)}">열기</button></div>`).join('') || '<p class="fine">아직 받은 빛이 없어요.</p>'}</div></section>`);
}
function playControls(t) {
  const owned = isOwned(t);
  return `<div class="listen__actions"><button type="button" class="btn btn--primary" data-action="toggle-preview" data-id="${esc(t.id)}">▶ 재생</button><button type="button" class="btn btn--secondary" data-action="save-track" data-id="${esc(t.id)}" ${owned ? 'disabled' : ''}>${owned ? '✓ 저장됨' : '＋ 보관함에 저장'}</button></div>`;
}
