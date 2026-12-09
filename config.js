/* HALO — public client configuration.
   Live map (optional): Supabase URL + publishable key are normally served by the
   Netlify function `live-config` from environment variables. Values set here take
   precedence. Never put a service_role key or any secret in this file. */
window.HALO_LIVE_CONFIG = window.HALO_LIVE_CONFIG || {url: 'https://wqbhswidpccmwvoygrur.supabase.co', publishableKey: 'sb_publishable_pNGWcKb1WoCkq_jYFlisMA_CEEp-ljo'};

/* 발표 웹 주소 — HALO 안내 창(ⓘ) 아래 'How it evolved ↗' 링크로 연결돼요. 비워 두면 링크가 숨어요. */
window.HALO_STORY_URL = window.HALO_STORY_URL || 'story.html';
