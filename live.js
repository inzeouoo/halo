/* HALO — optional live map (Supabase). Users share only their public music taste
   (saved songs + confirmed genres), anonymously, after explicit consent. */
'use strict';

const Live = (() => {
  const hub = {connected: false, connecting: false, client: null, userId: null, users: new Map(), channel: null, refreshTimer: 0, heartbeat: 0, reason: ''};
  const config = window.HALO_LIVE_CONFIG || window.AFTERGLOW_LIVE_CONFIG || {url: '', publishableKey: ''};
  const listeners = [];
  let version = 0;
  const changed = () => { version++; listeners.forEach(fn => fn()); };
  const configured = () => /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(config.url || '').trim()) && /^sb_publishable_|^eyJ/.test(String(config.publishableKey || '').trim());

  let configLoading = null;
  async function loadConfig() {
    if (configured()) return true;
    if (IS_FILE) return false;
    configLoading ||= fetchJSON('/.netlify/functions/live-config', {timeout: 6000, cache: 'no-store'})
      .then(d => { if (typeof d?.url === 'string' && typeof d.publishableKey === 'string') Object.assign(config, d); return configured(); })
      .catch(() => false).finally(() => { configLoading = null; });
    return configLoading;
  }
  async function loadClient() {
    if (window.supabase?.createClient) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = resolve; s.onerror = () => reject(new Error('연결 라이브러리를 불러오지 못했어요.'));
      document.head.appendChild(s);
    });
    if (!window.supabase?.createClient) throw new Error('연결 라이브러리를 불러오지 못했어요.');
  }

  const safeGenres = arr => [...new Set((Array.isArray(arr) ? arr : []).map(x => storeGenreName(String(x || '').trim().slice(0, 60))).filter(Boolean))].slice(0, 40);
  const recentDaily = () => Object.values(state.dailyAnswers).slice(-4).map(a => TRACK_BY_ID[a.trackId] || a.song).filter(Boolean);
  const myTracks = () => [...state.selected, ...state.saved].map(id => TRACK_BY_ID[id]).filter(Boolean);
  const tagsOf = t => [...confirmedGenreTags(t), ...(t.artistGenres || [])];
  const myGenres = () => safeGenres([...state.seedGenres, ...state.savedGenres, ...myTracks().flatMap(tagsOf), ...recentDaily().flatMap(tagsOf)]);

  function sharedTrack(t) {
    const tags = safeGenres(confirmedGenreTags(t));
    // v122: share the store's own names, so everyone matches the same song whatever names their screen shows
    return {appleTrackId: appleIdOf(t).slice(0, 30), title: String(t.titleEn || t.title || '').slice(0, 190), artist: String(t.artistEn || t.artist || '').slice(0, 180),
      genreLabel: (tags[0] || '').slice(0, 90), genreSource: t.genreSource || 'unverified', verifiedRecordingGenres: tags.slice(0, 8),
      genre: 'unclassified', relatedGenres: [], previewUrl: safeUrl(t.previewUrl), storeUrl: safeUrl(t.storeUrl), artworkUrl: safeUrl(t.artworkUrl),
      artistId: t.artistId || null, releaseDate: t.releaseDate || '', tasteWeight: songWeight(t.id), artistGenres: safeGenres(t.artistGenres).slice(0, 6)};
  }
  function payload() {
    const tracks = uniqueBy(myTracks().filter(t => appleIdOf(t)), songKey).slice(-100).map(sharedTrack);
    return {id: hub.userId, genres: myGenres(), tracks, is_public: true, last_seen: new Date().toISOString()};
  }

  /* Public songs of a peer, registered as local "peer" tracks. */
  function peerTracks(row) {
    const unique = new Map();
    for (const raw of Array.isArray(row.tracks) ? row.tracks : []) {
      if (!raw || typeof raw !== 'object' || !/^\d+$/.test(String(raw.appleTrackId || '')) || typeof raw.title !== 'string' || typeof raw.artist !== 'string') continue;
      const title = raw.title.trim().slice(0, 190), artist = raw.artist.trim().slice(0, 180);
      if (!title || !artist) continue;
      const id = 'shared-' + stableStringHash(row.id + '|' + songKey({title, artist}));
      const item = {id, title, artist, genreLabel: storeGenreName(String(raw.genreLabel || '').slice(0, 90)), genreSource: ['apple', 'musicbrainz'].includes(raw.genreSource) ? raw.genreSource : 'unverified',
        verifiedRecordingGenres: safeGenres(raw.verifiedRecordingGenres).slice(0, 8), artistGenres: safeGenres(raw.artistGenres).slice(0, 6), genre: 'unclassified', relatedGenres: [],
        previewUrl: safeUrl(raw.previewUrl), storeUrl: safeUrl(raw.storeUrl), artworkUrl: safeUrl(raw.artworkUrl), artistId: raw.artistId || null,
        appleTrackId: String(raw.appleTrackId), releaseDate: String(raw.releaseDate || '').slice(0, 30),
        tasteWeight: Math.max(1, Math.min(1.7, Number(raw.tasteWeight) || 1)), source: 'peer'};
      koreanArtistName(item);   // v122: display name only (id above uses the shared store name)
      TRACK_BY_ID[id] = Object.assign(TRACK_BY_ID[id] || {}, item); // lookup only; peers never join the local pool
      unique.set(songKey(item), TRACK_BY_ID[id]);
    }
    return [...unique.values()];
  }

  /* Editorial artist→style bridges help when stores expose only umbrella genres. */
  const styleIndex = new Map();
  for (const [style, artists] of Object.entries(ARTIST_STYLE_BRIDGES)) for (const a of artists) {
    const k = canonicalArtist(a);
    (styleIndex.get(k) || styleIndex.set(k, new Set()).get(k)).add(style);
  }
  function styleBridge(mine, peer) {
    const collect = (list, weightOf) => {
      const m = new Map();
      for (const t of list) for (const s of styleIndex.get(canonicalArtist(t.artist)) || []) m.set(s, Math.max(m.get(s) || 0, Math.max(1, Math.min(1.7, weightOf(t)))));
      return m;
    };
    const ours = collect(mine, t => songWeight(t.id)), theirs = collect(peer, t => Number(t.tasteWeight) || 1);
    let best = {score: 0, style: ''};
    for (const [style, w] of ours) if (theirs.has(style)) {
      const score = Math.round(20 * Math.min(w, theirs.get(style)));
      if (score > best.score) best = {score, style};
    }
    return best;
  }
  function genreWeights() {
    const weights = new Map();
    const add = (g, w) => { const k = normalize(canonicalGenreName(g)); if (k && !isUmbrellaGenre(k)) weights.set(k, Math.max(w, weights.get(k) || 0)); };
    state.seedGenres.forEach(g => add(g, 1));
    state.savedGenres.forEach(g => add(g, 1.4));
    for (const id of [...state.selected, ...state.saved]) { const t = TRACK_BY_ID[id]; if (t) confirmedGenreTags(t).forEach(g => add(g, songWeight(id))); }
    return weights;
  }
  /* A visible connection needs evidence: shared songs, artists, detailed or related genres. */
  function compatibility(genres, mine, row) {
    const ours = safeGenres(genres).filter(g => !isUmbrellaGenre(g));
    const theirs = safeGenres(row.genres).filter(g => !isUmbrellaGenre(g));
    const peer = peerTracks(row);
    const mineW = genreWeights(), peerW = new Map();
    for (const g of theirs) peerW.set(normalize(canonicalGenreName(g)), 1);
    for (const t of peer) for (const g of tagsOf(t)) { const k = normalize(canonicalGenreName(g)); peerW.set(k, Math.max(peerW.get(k) || 0, t.tasteWeight || 1)); }
    const theirsAll = safeGenres([...(row.genres || []), ...peer.flatMap(tagsOf)]);
    const umbrellaShared = safeGenres(genres).filter(g => isUmbrellaGenre(g) && theirsAll.some(h => normalize(h) === normalize(g)));
    const strength = (a, b) => Math.min(1.7, Math.max(1, Math.min(a || 1, b || 1)));
    const wOf = (map, g) => map.get(normalize(canonicalGenreName(g)));
    const theirsDetailed = safeGenres([...theirs, ...peer.flatMap(tagsOf)]).filter(g => !isUmbrellaGenre(g));
    const shared = [...new Set(ours.filter(g => theirsDetailed.some(h => normalize(canonicalGenreName(g)) === normalize(canonicalGenreName(h)))))];
    const related = [];
    for (const a of ours) for (const item of GENRE_RELATIONS[canonicalGenreName(a)] || []) {
      const b = Array.isArray(item) ? item[0] : item;
      const found = theirsDetailed.find(g => normalize(canonicalGenreName(g)) === normalize(canonicalGenreName(b)));
      if (found) related.push({label: a + ' · ' + b, weight: strength(wOf(mineW, a), wOf(peerW, found))});
    }
    const mySongs = new Map(mine.map(t => [songKey(t), t])), myArtists = new Map();
    for (const t of mine) { const n = canonicalArtist(t.artist); if (n) myArtists.set(n, Math.max(myArtists.get(n) || 0, songWeight(t.id))); }
    const commonArtists = new Map(), commonSongs = new Map();
    for (const t of peer) {
      const a = canonicalArtist(t.artist), k = songKey(t);
      if (a && myArtists.has(a)) commonArtists.set(a, {name: t.artist, weight: strength(myArtists.get(a), t.tasteWeight)});
      if (mySongs.has(k)) commonSongs.set(k, {name: t.title, weight: strength(songWeight(mySongs.get(k).id), t.tasteWeight)});
    }
    const genreScore = shared.reduce((sum, g) => sum + 28 * strength(wOf(mineW, g), wOf(peerW, g)), 0);
    const relatedScore = Math.min(27, uniqueBy(related, x => x.label).reduce((sum, x) => sum + 9 * x.weight, 0));
    const artistScore = Math.min(54, [...commonArtists.values()].reduce((sum, x) => sum + 24 * x.weight, 0));
    const songScore = Math.min(90, [...commonSongs.values()].reduce((sum, x) => sum + 40 * x.weight, 0));
    const bridge = styleBridge(mine, peer);
    // Broad shared categories (K-Pop, R&B/Soul…) only nudge the ranking; alone they never draw a line.
    const umbrellaScore = Math.min(12, umbrellaShared.length * 6);
    const verified = genreScore + relatedScore + artistScore + songScore;
    const score = Math.round(verified + (verified ? Math.min(10, bridge.score * .4) : bridge.score) + umbrellaScore);
    const firstSong = [...commonSongs.values()][0], firstArtist = [...commonArtists.values()][0];
    const reason = firstSong ? '같이 좋아하는 곡 · ' + firstSong.name : firstArtist ? '공통 아티스트 · ' + firstArtist.name
      : shared.length ? '공통 세부 장르 · ' + shared.slice(0, 2).join(', ') : related.length ? '연관 세부 장르 · ' + related[0].label
      : bridge.style ? '연관 아티스트 스타일(참고) · ' + bridge.style : '';
    return {score, reason: reason || (umbrellaShared.length ? '같은 큰 장르 · ' + umbrellaShared.slice(0, 2).join(', ') : ''), sharedGenres: shared.slice(0, 2), eligible: score - umbrellaScore >= 18, peer};
  }

  function matches() {
    const mine = myTracks(), genres = myGenres();
    const excluded = new Set([...mine.map(songKey), ...libraryKeys()]);
    const artists = new Set(mine.map(t => canonicalArtist(t.artist))), genreSet = new Set(genres.map(normalize));
    const signals = dailySignals(), now = Date.now();
    return [...hub.users.values()].filter(row => row.id !== hub.userId && row.is_public !== false).map(row => {
      const m = compatibility(genres, mine, row);
      const songs = m.peer.filter(t => !excluded.has(songKey(t)))
        .filter(t => !m.eligible || tasteScore(t, mine, genreSet) > 0 || trackGenreKeys(t).some(g => genreSet.has(g)) || artists.has(canonicalArtist(t.artist)))
        .map(t => ({t, bonus: (artists.has(canonicalArtist(t.artist)) ? 0 : 18) + (trackGenreKeys(t).some(g => !genreSet.has(g)) ? 8 : 0) +
          (trackGenreKeys(t).some(g => genreSet.has(g)) ? 7 : 0) + Math.min(22, tasteScore(t, mine, genreSet)) + dailyScore(t, signals)}))
        .sort((a, b) => b.bonus - a.bonus || stableStringHash(a.t.title) - stableStringHash(b.t.title)).slice(0, 7);
      const lastSeen = Date.parse(row.last_seen || '') || 0;
      return {id: 'user-' + row.id, songs: songs.map(x => x.t.id), score: m.score, eligible: m.eligible, sharedGenres: m.sharedGenres, reason: m.reason,
        isLiveUser: true, online: now - lastSeen <= 180000, lastSeen, novelty: songs[0]?.bonus || 0};
    }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || Number(b.online) - Number(a.online) || b.score - a.score || b.novelty - a.novelty || a.id.localeCompare(b.id)).slice(0, 28);
  }
  function userColorGroup(id) {
    const row = hub.users.get(String(id || '').replace(/^user-/, ''));
    if (!row) return 'unknown';
    // v121: one vote per saved song (names unified first), so a K-Pop-heavy list isn't coloured by one R&B song.
    const votes = new Map(); let lead = 'unknown';
    for (const t of Array.isArray(row.tracks) ? row.tracks : []) {
      const tags = safeGenres(Array.isArray(t.verifiedRecordingGenres) && t.verifiedRecordingGenres.length ? t.verifiedRecordingGenres : (t.genreSource === 'apple' && t.genreLabel ? [t.genreLabel] : []));
      const fam = familyFromTags(tags);
      if (fam === 'unknown') continue;
      if (lead === 'unknown') lead = fam;
      votes.set(fam, (votes.get(fam) || 0) + (t.tasteWeight > 1 ? 1.5 : 1));
    }
    if (!votes.size) return familyFromTags(safeGenres(row.genres));
    const high = Math.max(...votes.values()), top = [...votes].filter(([, n]) => n === high).map(([f]) => f);
    return top.includes(lead) ? lead : top[0];
  }
  const userGenreKeys = id => safeGenres(hub.users.get(String(id).replace(/^user-/, ''))?.genres).map(normalize).filter(g => !isUmbrellaGenre(g));

  let order = 0;
  async function refresh() {
    if (!hub.connected || !hub.client) return;
    const mine = ++order;
    const {data, error} = await hub.client.from('afterglow_tastes').select('id,genres,tracks,is_public,last_seen')
      .gte('last_seen', new Date(Date.now() - 7 * 86400000).toISOString()).order('last_seen', {ascending: false}).limit(300);
    if (mine !== order || !hub.connected) return;
    if (error) { hub.reason = error.message; return; }
    hub.users = new Map((data || []).filter(r => r.is_public !== false).map(r => [r.id, r]));
    changed();
  }
  async function publish() {
    if (!hub.connected || !hub.userId || !state.shareLive) return;
    const {error} = await hub.client.from('afterglow_tastes').upsert(payload(), {onConflict: 'id'});
    if (error) { hub.reason = error.message; toast('실시간 동기화 실패'); return; }
    changed();
  }
  let lastSignature = '', syncTimer = 0;
  persistListeners.push(() => {
    if (!hub.connected || !state.shareLive) return;
    const next = JSON.stringify([state.selected, state.seedGenres, state.saved, state.savedGenres, state.dailyAnswers]);
    if (next === lastSignature) return;
    lastSignature = next;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(publish, 350);
  });

  /* ---------- 빛 보내기: send one song to another listener as a light ---------- */
  const GIFT_REACTIONS = ['이거 들어봐', '네 취향일 것 같아', '같이 듣고 싶어'];
  const gifts = new Map();   // id → {id, sender, track, reaction, at, seen}
  let giftChannel = null;
  function addGift(row) {
    if (!row || row.receiver !== hub.userId || gifts.has(String(row.id))) return null;
    const [track] = peerTracks({id: 'gift-' + row.sender, tracks: [row.track]});
    if (!track) return null;
    const g = {id: String(row.id), sender: String(row.sender), track, reaction: GIFT_REACTIONS[row.reaction] || GIFT_REACTIONS[0], at: String(row.created_at || ''), seen: Boolean(row.seen)};
    gifts.set(g.id, g);
    return g;
  }
  async function loadGifts() {
    if (!hub.client || !hub.userId) return;
    let data, error;
    try {
      ({data, error} = await hub.client.from('halo_light_gifts').select('id,sender,receiver,track,reaction,seen,created_at')
        .eq('receiver', hub.userId).order('created_at', {ascending: false}).limit(30));
    } catch (_) { return; }   // table not set up yet: the live map keeps working without lights
    if (error) return;
    (data || []).reverse().forEach(addGift);
    changed();
  }
  function listenGifts() {
    if (!hub.client || !hub.userId || giftChannel) return;
    try { giftChannel = hub.client.channel('halo-gifts-' + hub.userId).on('postgres_changes',
      {event: 'INSERT', schema: 'public', table: 'halo_light_gifts', filter: 'receiver=eq.' + hub.userId},
      ({new: row}) => { const g = addGift(row); if (g) { if (typeof Helper !== 'undefined') Helper.react('누군가 당신에게 빛을 보냈어요 ✦'); else toast('누군가 빛을 보냈어요 ✦'); changed(); } }).subscribe(); } catch (_) { giftChannel = null; }
  }
  async function sendGift(lightId, trackId, reaction) {
    const receiver = String(lightId || '').replace(/^user-/, ''), t = TRACK_BY_ID[trackId];
    if (!hub.connected || !hub.client || !receiver || receiver === hub.userId || !t || !appleIdOf(t)) return {ok: false, reason: 'error'};
    let error;
    try { ({error} = await hub.client.from('halo_light_gifts').insert({receiver, track: sharedTrack(t), reaction: Math.max(0, Math.min(GIFT_REACTIONS.length - 1, Number(reaction) || 0))})); }
    catch (err) { error = err; }
    if (error) return {ok: false, reason: /too many/i.test(error.message || '') ? 'limit' : 'error'};
    return {ok: true};
  }
  async function markGiftSeen(id) {
    const g = gifts.get(String(id));
    if (!g || g.seen) return;
    g.seen = true; changed();
    if (hub.client) try { await hub.client.from('halo_light_gifts').update({seen: true}).eq('id', g.id); } catch (_) {}
  }
  const giftList = () => [...gifts.values()].sort((a, b) => b.at.localeCompare(a.at));

  /* One Supabase client for the whole app, signed in anonymously (live map + genre contributions). */
  let clientTask = null;
  function signedInClient() {
    clientTask ||= (async () => {
      if (!await loadConfig()) throw new Error('not-configured');
      await loadClient();
      const client = hub.client || window.supabase.createClient(String(config.url).replace(/\/$/, ''), config.publishableKey, {auth: {persistSession: true, autoRefreshToken: true}});
      hub.client = client;
      let {data: {session}, error} = await client.auth.getSession();
      if (error) throw error;
      if (!session?.user) { const res = await client.auth.signInAnonymously(); if (res.error) throw res.error; session = res.data.session; }
      if (!session?.user?.id) throw new Error('익명 로그인에 실패했어요.');
      return {client, userId: session.user.id};
    })().catch(err => { clientTask = null; throw err; });
    return clientTask;
  }
  /* Read-only client for public rows (no sign-in needed). */
  let readTask = null;
  function readClient() {
    readTask ||= (async () => {
      if (hub.client) return hub.client;
      if (!await loadConfig()) throw new Error('not-configured');
      await loadClient();
      return hub.client ||= window.supabase.createClient(String(config.url).replace(/\/$/, ''), config.publishableKey, {auth: {persistSession: true, autoRefreshToken: true}});
    })().catch(err => { readTask = null; throw err; });
    return readTask;
  }

  async function connect() {
    if (hub.connected || hub.connecting) return;
    if (!await loadConfig()) { toast('실시간 서버 연결 정보가 없어요. Netlify 설정을 확인해 주세요.'); return; }
    hub.connecting = true; changed();
    try {
      const {client, userId} = await signedInClient();
      Object.assign(hub, {userId, connected: true, reason: ''});
      clarityEvent('halo_live_connect');
      state.shareLive = true; persist();
      await publish(); await refresh();
      loadGifts(); listenGifts();
      hub.channel = client.channel('afterglow-tastes-live').on('postgres_changes', {event: '*', schema: 'public', table: 'afterglow_tastes'}, () => {
        clearTimeout(hub.refreshTimer); hub.refreshTimer = setTimeout(refresh, 380);
      }).subscribe();
      hub.heartbeat = setInterval(() => { if (document.visibilityState === 'visible') publish(); refresh(); }, 45000);
      toast('실시간 연결됨');
    } catch (err) {
      hub.reason = String(err?.message || err); hub.connected = false; state.shareLive = false; persist();
      toast('실시간 연결에 실패했어요. 설정을 확인해 주세요.');
    } finally { hub.connecting = false; changed(); }
  }
  async function disconnect() {
    clearTimeout(syncTimer); clearTimeout(hub.refreshTimer); clearInterval(hub.heartbeat);
    if (hub.client && hub.userId) {
      try { await hub.client.from('afterglow_tastes').delete().eq('id', hub.userId); } catch (_) {}
      if (hub.channel) try { await hub.client.removeChannel(hub.channel); } catch (_) {}
      if (giftChannel) try { await hub.client.removeChannel(giftChannel); } catch (_) {}
    }
    Object.assign(hub, {connected: false, connecting: false, channel: null});
    giftChannel = null; gifts.clear();
    hub.users.clear();
    state.shareLive = false; persist(); invalidateLights(); changed();
    toast('실시간 연결을 해제했어요.');
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && hub.connected) refresh(); });

  return {
    get connected() { return hub.connected; }, get connecting() { return hub.connecting; }, get version() { return version; },
    configured, loadConfig, signedInClient, readClient, connect, disconnect, sendGift, markGiftSeen, giftList, GIFT_REACTIONS,
    get userId() { return hub.userId; }, refresh, matches, userColorGroup, userGenreKeys,
    onChange: fn => listeners.push(fn)
  };
})();
