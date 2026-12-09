/* HALO — preview playback.
   Mobile browsers (iOS Safari especially) only allow audio that starts inside the tap
   itself. The old player first awaited a network lookup and called play() afterwards,
   so the browser silently refused it. Now play() always runs synchronously in the tap:
   either with the known preview, or with a short silent clip that "unlocks" the
   element while the official preview is looked up; the real preview then replaces it. */
'use strict';

const Player = (() => {
  const audio = $('audioPlayer');
  const SILENT = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  let playingId = null, pendingId = null, request = 0;
  let queue = [], queueAt = 0, queueKey = null;   // 전체 재생: previews one after another

  const statusOf = id => (playingId === id && !audio.paused) ? 'playing' : pendingId === id ? 'loading' : 'idle';
  function paintButtons() {
    for (const btn of document.querySelectorAll('button[data-action="toggle-preview"]')) {
      const s = statusOf(btn.dataset.id);
      if (btn.dataset.compact) btn.textContent = s === 'playing' ? '■' : s === 'loading' ? '…' : '▶';
      else btn.textContent = s === 'playing' ? '■ 정지' : s === 'loading' ? '불러오는 중…' : '▶ 재생';
      btn.setAttribute('aria-pressed', String(s === 'playing'));
      btn.setAttribute('aria-label', s === 'playing' ? '재생 정지' : '음악 재생');
      btn.classList.toggle('is-loading', s === 'loading');
    }
    for (const btn of document.querySelectorAll('button[data-action="play-all"]')) {
      const on = queueKey === btn.dataset.id && Boolean(playingId || pendingId);
      btn.textContent = on ? '■ 정지' : '▶ 전체 재생';
      btn.setAttribute('aria-pressed', String(on));
    }
  }
  function mediaSession(t) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata !== 'function') return;
    try {
      const art = safeUrl(t.artworkUrl);
      navigator.mediaSession.metadata = new MediaMetadata({title: t.title, artist: t.artist, album: t.album || 'HALO', artwork: art ? [{src: art, sizes: '600x600'}] : []});
      navigator.mediaSession.setActionHandler('pause', () => stop());
      navigator.mediaSession.setActionHandler('stop', () => stop());
    } catch (_) { /* optional API */ }
  }
  function fail(t, reason) {
    if (reason === 'missing' && t) { t.noPreview = true; invalidateLights(); }   // v120: the map stops leading with it
    if (queueKey && reason !== 'blocked') { pendingId = null; playingId = null; next(); return; }
    pendingId = null; playingId = null; queue = []; queueKey = null;
    try { audio.pause(); } catch (_) {}
    paintButtons();
    toast(reason === 'blocked' ? '브라우저가 재생을 막았어요. 재생 버튼을 한 번 더 눌러 주세요.'
      : reason === 'missing' ? '이 곡은 공식 미리듣기가 없어요. 원곡 링크에서 듣거나 다른 곡을 골라 보세요.'
      : '재생할 수 없어요. 원곡 링크에서 들어보세요.');
  }
  function start(t, url, r) {
    audio.src = url;
    let started;
    try { started = audio.play(); } catch (err) { started = Promise.reject(err); }
    Promise.resolve(started).then(() => {
      if (r !== request) return;
      pendingId = null; playingId = t.id;
      mediaSession(t); paintButtons();
    }, err => { if (r === request) fail(t, err?.name === 'NotAllowedError' ? 'blocked' : 'error'); });
  }
  /* Must be called directly from the click handler (no await before it). */
  function toggle(id) {
    const t = TRACK_BY_ID[id];
    if (!t) return;
    if (statusOf(id) !== 'idle') { stop(); return; }
    stop();
    play(t);
  }
  function play(t) {
    const id = t.id;
    const r = ++request;
    pendingId = id;
    paintButtons();
    if (t.previewUrl) { start(t, t.previewUrl, r); return; }
    // Unlock the element inside the gesture, then swap in the real preview.
    try { audio.src = SILENT; audio.play()?.catch(() => {}); } catch (_) {}
    resolvePreview(t).then(url => {
      if (r !== request) return;
      if (!url) { fail(t, 'missing'); return; }
      persistSoon();
      start(t, url, r);
    }, () => { if (r === request) fail(t, 'error'); });
  }
  /* 전체 재생 (must also be called straight from the tap). Pressing it again stops. */
  function playAll(ids, key) {
    if (queueKey === key && (playingId || pendingId)) { stop(); return; }
    const list = ids.map(id => TRACK_BY_ID[id]).filter(Boolean);
    if (!list.length) return;
    stop();
    queue = list; queueAt = 0; queueKey = key;
    clarityEvent('halo_play_all');
    play(queue[0]);
  }
  function next() {
    queueAt++;
    if (!queueKey || queueAt >= queue.length) { queue = []; queueKey = null; playingId = null; pendingId = null; paintButtons(); return; }
    play(queue[queueAt]);
  }
  function stop() {
    queue = []; queueKey = null;
    request++;
    const wasActive = playingId || pendingId;
    playingId = null; pendingId = null;
    try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (_) {}
    if (wasActive) paintButtons();
  }
  /* Resolve previews ahead of the tap (sequential, idle-time, bounded). */
  let prefetchQueue = [], prefetching = false;
  function prefetch(tracks) {
    prefetchQueue = [...tracks.filter(t => t && !t.previewUrl), ...prefetchQueue].slice(0, 8);
    if (prefetching) return;
    prefetching = true;
    const idle = window.requestIdleCallback || (fn => setTimeout(fn, 200));
    const next = () => {
      const t = prefetchQueue.shift();
      if (!t) { prefetching = false; return; }
      resolvePreview(t, {deep: false}).catch(() => null).finally(() => idle(next));
    };
    idle(next);
  }

  audio.addEventListener('ended', () => { if (queueKey && audio.getAttribute('src') !== SILENT) { next(); return; } playingId = null; paintButtons(); });
  audio.addEventListener('pause', () => { if (playingId) paintButtons(); });
  audio.addEventListener('error', () => {
    const src = audio.getAttribute('src');
    if (!src || src === SILENT || !(playingId || pendingId)) return;
    fail(TRACK_BY_ID[playingId || pendingId], 'error');
  });
  return {toggle, playAll, stop, prefetch, paintButtons, get active() { return Boolean(playingId || pendingId); }};
})();
