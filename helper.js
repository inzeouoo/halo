/* HALO — the firefly helper.
   A small light that drifts softly around the lower-left of every screen and explains, in a
   speech bubble, what that screen is for: once the first time each screen is opened, once
   right after the live connection, once if someone seems stuck, and whenever it is tapped.
   "그만 보기" stops the automatic bubbles; the firefly stays so help is one tap away. */
'use strict';

const Helper = (() => {
  const IDLE_MS = 15000;   // no taps for this long → offer help (once per visit)
  let el = null, light = null, bubble = null, textEl = null, mainBtn = null, subBtn = null;
  let current = '', info = {}, prevLive = null, idleTimer = 0, nudged = false, pending = 0, lastScreen = '';

  const store = () => {
    if (!state.helper || typeof state.helper !== 'object') state.helper = {seen: [], off: false};
    if (!Array.isArray(state.helper.seen)) state.helper.seen = [];
    return state.helper;
  };
  const seen = key => store().seen.includes(key);
  const markSeen = key => { if (!seen(key)) { store().seen.push(key); persistSoon(); } };
  /* Which screen is showing: the first-run song picker, or one of the four tabs. */
  const screen = () => !state.onboarded ? 'setup' : state.tab === 'search' ? 'search' : state.tab === 'genre' ? (typeof genreView !== 'undefined' && genreView.detail ? 'genre-page' : 'genre') : state.tab === 'archive' ? 'archive' : 'map';
  const isOpen = () => !!current;

  /* Every message, worded for the screen as it is right now. */
  const ok = ['알겠어요', () => close()];
  const stop = ['그만 보기', () => turnOff()];
  /* v122: every bubble is at most two short lines (mobile tooltip guidance: keep it short). */
  function message(key) {
    const {live, online = 0, total = 0} = info;
    switch (key) {
      case 'setup-intro': return {
        text: 'HALO는 음악 취향을 빛으로 보여 줘요. 닮은 빛을 따라 새 노래를 찾아요.',
        main: ['다음', () => show('setup')]};
      case 'setup': return {
        text: '좋아하는 노래 3곡을 골라 주세요. 어렵다면 분위기를 눌러 보세요.',
        main: ok};
      case 'first': return {
        text: '가운데가 당신의 빛이에요. 주변 빛을 누르면 그 음악이 들려요.',
        main: ['다음', () => show(live ? 'live' : 'before')]};
      case 'before': return {
        text: '실시간 연결을 켜면 지금 접속한 사람들의 빛이 나타나요.',
        main: ['연결하기', () => { clarityEvent('halo_helper_connect'); close(); askLiveConsent(); }], sub: ['나중에', () => close()]};
      case 'live': return total ? {
        text: online ? `지금 ${online}명이 함께 있어요. 밝은 빛이 지금 접속한 사람이에요.` : `최근 7일 동안 ${total}명의 빛이 있어요. 눌러서 들어 보세요.`,
        main: ok, sub: ['빛 보내는 법', () => show('gift')]} : {
        text: '아직 다른 사람의 빛이 없어요. 누군가 연결하면 여기 나타나요.',
        main: ok};
      case 'gift': return {
        text: '빛을 누르고 "빛 보내기"로 내 노래 한 곡을 보낼 수 있어요.',
        main: ok};
      case 'search': return {
        text: '가수·곡·앨범으로 찾아보세요. 한글로 써도 영문 이름을 찾아요.',
        main: ok, sub: ['마이크는?', () => show('search-mic')]};
      case 'search-mic': return {
        text: '마이크를 누르면 지금 주변에서 들리는 노래를 찾아 줘요.',
        main: ok};
      case 'genre': return {
        text: '계열을 고르면 장르가 나와요. 관심 장르는 추천에 반영돼요.',
        main: ok};
      case 'genre-page': return {
        text: '음악을 눌러 들어 보세요. 빠진 곡은 "＋ 곡 신청"으로 알려 주세요.',
        main: ok};
      case 'archive': return {
        text: '플리 하나가 빛 하나예요. 링의 색은 장르, 굵기는 그 비중이에요.',
        main: ok};
      case 'daily': return {   // the daily question lives in the firefly, not as a button on the map
        text: `오늘의 질문 · ${dailyPrompt()}`,
        main: ['답하기', () => { clarityEvent('halo_daily_open'); close(); dailyPickPending = false; openDaily(); }],
        sub: ['화면 설명', () => show(info.live ? 'live' : 'first')]};
    }
    return null;
  }
  /* The message a tap opens on each screen. */
  const dailyOpen = () => state.onboarded && !state.dailyAnswers?.[localDay()];
  const topicFor = s => s === 'map' ? (dailyOpen() ? 'daily' : info.live ? 'live' : 'first') : s === 'setup' ? 'setup-intro' : s;

  /* ---------- Gentle drifting ----------
     The light wanders along a smooth, never-repeating path (a few slow sine waves) inside a
     small area above its home spot, and glides back home whenever it speaks. */
  const drift = {x: 0, y: 0, last: 0, raf: 0, seed: Math.random() * 100, home: false, homeY: 0};
  const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function wanderTarget(t) {
    const s = t / 1000 + drift.seed;
    const w = Math.min(130, (el.parentElement?.clientWidth || 360) * .3);
    return {
      x: w * (.5 + .32 * Math.sin(s * .21) + .18 * Math.sin(s * .53 + 1.7)),
      y: -80 * (.5 + .3 * Math.sin(s * .17 + 2.3) + .2 * Math.sin(s * .41 + .6)) - 4 * Math.sin(s * 1.3)  // slow wander + a light bob
    };
  }
  function frame(t) {
    drift.raf = 0;
    if (!el || el.hidden || document.hidden) return;
    const dt = Math.min(.1, drift.last ? (t - drift.last) / 1000 : 0);
    drift.last = t;
    const target = drift.home || still() ? {x: 0, y: drift.home ? drift.homeY : 0} : wanderTarget(t);   // v122: flies up with its bubble
    const k = 1 - Math.exp(-dt * (drift.home ? 4 : 1.4));   // frame-rate independent easing
    drift.x += (target.x - drift.x) * k;
    drift.y += (target.y - drift.y) * k;
    light.style.transform = `translate3d(${drift.x.toFixed(1)}px, ${drift.y.toFixed(1)}px, 0)`;
    drift.raf = requestAnimationFrame(frame);
  }
  function animate() {
    if (!drift.raf && el && !el.hidden && !document.hidden) { drift.last = 0; drift.raf = requestAnimationFrame(frame); }
  }

  function mount() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'helper';
    el.hidden = true;
    el.innerHTML = `<div class="helper__bubble" role="status" aria-live="polite" hidden>
        <p class="helper__text"></p>
        <div class="helper__actions"><button type="button" data-h="sub"></button><button type="button" data-h="main"></button></div>
      </div>
      <button type="button" class="helper__light" aria-label="빛 도우미: 이 화면 설명 듣기"><span></span></button>`;
    $('app').appendChild(el);
    light = el.querySelector('.helper__light');
    bubble = el.querySelector('.helper__bubble');
    textEl = el.querySelector('.helper__text');
    mainBtn = el.querySelector('[data-h="main"]');
    subBtn = el.querySelector('[data-h="sub"]');
    light.addEventListener('click', () => {
      if (isOpen()) { close(); return; }
      clarityEvent('halo_helper_open');
      show(topicFor(screen()));
    });
    mainBtn.addEventListener('click', () => message(current)?.main?.[1]());
    subBtn.addEventListener('click', () => message(current)?.sub?.[1]());
    document.addEventListener('pointerdown', resetIdle, {passive: true});
    // Tapping anywhere else closes the bubble (the tap still reaches what was under it), so it never blocks a button.
    document.addEventListener('pointerdown', e => { if (isOpen() && !el.contains(e.target)) close(); }, {passive: true, capture: true});
    // Step aside while someone is typing (the keyboard needs the space).
    document.addEventListener('focusin', e => { if (e.target.matches?.('input, textarea')) el.classList.add('is-typing'); });
    document.addEventListener('focusout', () => el.classList.remove('is-typing'));
    document.addEventListener('visibilitychange', animate);
  }

  function paint() {
    if (current === 'react') { textEl.textContent = reactText; mainBtn.hidden = true; subBtn.hidden = true; return; }
    mainBtn.hidden = false;
    const m = message(current);
    if (!m) return;
    textEl.textContent = m.text;
    mainBtn.textContent = m.main[0] + ' →';
    subBtn.hidden = !m.sub;
    subBtn.textContent = m.sub ? m.sub[0] : '';
  }
  function show(key) {
    mount();
    clearTimeout(pending);
    if (el.hidden || !message(key)) return;
    current = key;
    if (key === 'daily') { store().dailyShown = localDay(); persistSoon(); }
    else if (key !== 'nudge') markSeen(key);
    paint();
    drift.home = true;               // glide back to the corner, then speak
    el.classList.add('is-open');
    bubble.hidden = false;
    bubble.classList.remove('is-in'); void bubble.offsetWidth; bubble.classList.add('is-in');
    animate();
    requestAnimationFrame(avoidCovering);
  }
  /* The bubble stays at the firefly's home spot (moving it around read as restless); a tap outside closes it. */
  function avoidCovering() {}
  /* v122: a one-line reaction at a good moment (saved a song, got a light, connected) — no buttons, fades by itself. */
  let reactText = '', reactTimer = 0;
  function react(text) {
    mount();
    const go = (tries = 0) => {
      if (el.hidden || activeSheet || isOpen()) { if (tries < 40) setTimeout(() => go(tries + 1), 500); return; }
      reactText = text; current = 'react'; paint();
      drift.home = true; el.classList.add('is-open'); bubble.hidden = false;
      bubble.classList.remove('is-in'); void bubble.offsetWidth; bubble.classList.add('is-in');
      animate(); requestAnimationFrame(avoidCovering);
      clearTimeout(reactTimer); reactTimer = setTimeout(() => { if (current === 'react') close(); }, 3200);
    };
    go();
  }
  function close() {
    current = '';
    drift.home = false;
    if (!el) return;
    bubble.hidden = true;
    bubble.style.transform = '';
    drift.homeY = 0;
    el.classList.remove('is-open');
    resetIdle();
  }
  function turnOff() {
    store().off = true;
    persistSoon();
    clarityEvent('halo_helper_off');
    close();
    toast('빛 도우미는 계속 곁에 있어요. 필요할 때 눌러 주세요.');
  }
  /* Speak a moment later, once the screen has settled (and only if nothing else is open). */
  function later(key, ms) {
    clearTimeout(pending);
    pending = setTimeout(() => { if (!el.hidden && !activeSheet && !isOpen() && screen() === lastScreen) show(key); }, ms);
  }
  function resetIdle() { clearTimeout(idleTimer); }   // v122: no "도움이 필요하세요?" nudge (it interrupted, Clippy-style)

  /* Called by render() whenever the screen changes. */
  function sync() {
    mount();
    const s = screen();
    el.hidden = typeof landing !== 'undefined' && landing;   // the start page stays just the logo
    if (el.hidden) { clearTimeout(pending); return; }
    el.classList.toggle('helper--setup', s === 'setup');
    if (s !== lastScreen) {
      // A bubble belongs to the screen it explains.
      if (isOpen() && current !== 'nudge') { current = ''; bubble.hidden = true; el.classList.remove('is-open'); drift.home = false; }
      lastScreen = s;
      clearTimeout(pending);
      const first = s === 'setup' ? 'setup-intro' : s;   // the song picker begins by introducing HALO
      // v122: the firefly speaks first only at the very start (setup) and on the first map visit; other screens explain on tap.
      if (!store().off && s === 'setup' && !seen(first)) later(first, 1000);
      else resetIdle();
    }
    animate();
  }

  /* Called at the end of every light-map render with what the map is showing. */
  function onMap(next) {
    mount();
    const justConnected = prevLive === false && next.live;
    info = next;
    prevLive = !!next.live;
    sync();
    if (isOpen()) { paint(); return; }   // keep an open bubble in step with the map (e.g. the online count)
    const dailyDue = dailyOpen() && store().dailyShown !== localDay();
    if (store().off) { if (dailyDue) later('daily', 1800); return; }   // the question is content, not help: it still asks once a day
    if (!seen('first')) later('first', 900);
    else if (justConnected) setTimeout(() => react(next.online ? `연결됐어요. 지금 ${next.online}명이 함께 있어요.` : '연결됐어요. 밝은 빛이 지금 접속한 사람이에요.'), 1600);
    else if (dailyDue) later('daily', 1800);
  }

  return {sync, onMap, show, close, react};
})();
