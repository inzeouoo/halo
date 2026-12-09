/* HALO — genre contributions from listeners.
   People who know a genre can write its description, and anyone can request songs for it.
   Everything is stored as "pending" and only shown to others after the site owner approves it
   in Supabase (status → 'approved'). Nothing from Wikipedia or other wikis is used. */
'use strict';

const Community = (() => {
  const LOCAL_KEY = 'halo_contrib_v1';
  const notesCache = new Map(), songsCache = new Map();
  const keyOf = label => normalize(canonicalGenreName(label)).slice(0, 80);

  /* What this device has sent (shown to the sender as "waiting for review"). */
  function readLocal() {
    try { const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); return {notes: Array.isArray(v.notes) ? v.notes : [], songs: Array.isArray(v.songs) ? v.songs : []}; }
    catch (_) { return {notes: [], songs: []}; }
  }
  function writeLocal(v) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify({notes: v.notes.slice(-60), songs: v.songs.slice(-200)})); } catch (_) {}
  }
  const myNotes = label => readLocal().notes.filter(n => n.key === keyOf(label));
  const mySongs = label => readLocal().songs.filter(n => n.key === keyOf(label));

  async function available() {
    if (IS_FILE) return false;
    return Live.loadConfig().catch(() => false);
  }

  /* Approved descriptions for a genre. */
  function notes(label) {
    const key = keyOf(label);
    if (!notesCache.has(key)) notesCache.set(key, (async () => {
      if (!await available()) return [];
      const client = await Live.readClient();
      const {data, error} = await client.from('halo_genre_notes').select('id, body, sources, created_at')
        .eq('genre_key', key).eq('status', 'approved').order('created_at', {ascending: true}).limit(5);
      if (error) throw error;
      return (data || []).map(r => ({id: r.id, body: String(r.body || ''), sources: String(r.sources || ''), date: String(r.created_at || '').slice(0, 10)})).filter(r => r.body);
    })().catch(() => { notesCache.delete(key); return []; }));
    return notesCache.get(key);
  }

  /* Approved song requests, resolved to real catalogue tracks by their Apple id. */
  function songs(label) {
    const key = keyOf(label);
    if (!songsCache.has(key)) songsCache.set(key, (async () => {
      if (!await available()) return [];
      const client = await Live.readClient();
      const {data, error} = await client.from('halo_song_requests').select('apple_track_id')
        .eq('genre_key', key).eq('status', 'approved').order('created_at', {ascending: true}).limit(40);
      if (error) throw error;
      const ids = [...new Set((data || []).map(r => String(r.apple_track_id || '')).filter(id => /^\d{1,20}$/.test(id)))];
      if (!ids.length) return [];
      const {rows} = await Apple.across(['US', 'JP'], {id: ids.join(','), entity: 'song'}, 'lookup').catch(() => ({rows: []}));
      return uniqueBy(catalogTrackList(rows.filter(r => r.wrapperType === 'track' || r.kind === 'song')), songKey);
    })().catch(() => { songsCache.delete(key); return []; }));
    return songsCache.get(key);
  }

  async function insert(table, row) {
    if (!await available()) return {ok: false, reason: 'offline'};
    try {
      const {client} = await Live.signedInClient();
      const {error} = await client.from(table).insert(row);
      if (error) return {ok: false, reason: /too many/i.test(error.message || '') ? 'limit' : 'error'};
      return {ok: true};
    } catch (_) { return {ok: false, reason: 'error'}; }
  }

  async function submitNote(label, body, sources) {
    const text = String(body || '').replace(/\s+\n/g, '\n').trim(), src = String(sources || '').trim();
    if (text.length < 30) return {ok: false, reason: 'short'};
    if (/wikipedia\.org|namu\.wiki|위키백과|나무위키/i.test(src + ' ' + text)) return {ok: false, reason: 'wiki'};
    const res = await insert('halo_genre_notes', {genre: canonicalGenreName(label).slice(0, 80), genre_key: keyOf(label), body: text.slice(0, 1500), sources: src.slice(0, 500)});
    if (res.ok) { const v = readLocal(); v.notes.push({key: keyOf(label), body: text.slice(0, 1500), at: Date.now()}); writeLocal(v); }
    return res;
  }

  async function requestSong(label, t) {
    const id = appleIdOf(t);
    if (!id) return {ok: false, reason: 'error'};
    if (mySongs(label).some(s => s.id === id)) return {ok: true, duplicate: true};
    const res = await insert('halo_song_requests', {genre: canonicalGenreName(label).slice(0, 80), genre_key: keyOf(label), apple_track_id: id, title: String(t.title).slice(0, 200), artist: String(t.artist).slice(0, 200)});
    if (res.ok) { const v = readLocal(); v.songs.push({key: keyOf(label), id, title: t.title, artist: t.artist, at: Date.now()}); writeLocal(v); }
    return res;
  }

  return {notes, songs, submitNote, requestSong, myNotes, mySongs, available};
})();
