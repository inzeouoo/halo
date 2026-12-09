(function () {
  const C = CONTENT;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const br = s => esc(s).replace(/\n/g, '<br>');
  const haloLink = tab => HALO_URL + (tab ? '?tab=' + tab : '');
  const go = (text, tab, big) => `<a class="go${big ? ' go--big' : ''}" href="${haloLink(tab)}" target="_blank" rel="noopener">${esc(text)} <span aria-hidden="true">↗</span></a>`;
  const head = ch => `<p class="no">${ch.no}<span>${esc(ch.label)}</span></p><h2>${br(ch.title)}</h2>`;
  const phone = (src, alt) => `<figure class="phone"><img src="${src}" alt="${esc(alt || '')}"></figure>`;
  const bubble = b => `<div class="bubble"><p class="bubble__who">${esc(b.who)} · ${esc(b.v)}</p><p class="bubble__text">${esc(b.text)}</p></div>`;

  const hero = `
  <header class="hero">
    <div class="hero__orb" aria-hidden="true"></div>
    <h1>${br(C.hero.title)}</h1>
    <p class="hero__sub">${esc(C.hero.sub)}</p>
    ${go(C.hero.cta)}
  </header>`;

  const ab = C.about;
  const about = `
  <section id="about" class="ch">
    <h2>${br(ab.title)}</h2>
    <p class="lead">${esc(ab.body)}</p>
    <div class="card card--target"><p class="tag">${esc(ab.target.tag)}</p><p class="card__mid">${br(ab.target.text)}</p></div>
    <ol class="flow">${ab.flow.map((t, i) => `<li><span>${i + 1}</span>${esc(t)}</li>`).join('')}</ol>
  </section>`;

  const c1 = C.ch1;
  const ch1 = `
  <section id="ch1" class="ch">
    ${head(c1)}
    <div class="lead">${c1.body.map(p => `<p>${esc(p)}</p>`).join('')}</div>
    <div class="past">
      <p class="cap">${esc(c1.past.caption)}</p>
      <div class="past__imgs">${c1.past.images.map(i => `<img src="${i.src}" alt="${esc(i.alt)}">`).join('')}</div>
      <p class="cap">${esc(c1.past.note)}</p>
    </div>
    <div class="split">
      <div>
        <h3>${br(c1.idea.title)}</h3>
        <p class="muted">${esc(c1.idea.body)}</p>
        ${go(c1.link.text, c1.link.tab)}
      </div>
      <figure class="phone phone--video"><video src="${c1.idea.video}" poster="${c1.idea.poster}" autoplay muted loop playsinline aria-label="${esc(c1.idea.caption)}"></video><figcaption>${esc(c1.idea.caption)}</figcaption></figure>
    </div>
  </section>`;

  const c2 = C.ch2;
  const m = c2.metrics;
  const ch2 = `
  <section id="ch2" class="ch">
    ${head(c2)}
    <ol class="releases">${c2.releases.map(r => `<li><b>${esc(r.v)}</b><span>${esc(r.date)}</span><span>${esc(r.where)}</span></li>`).join('')}</ol>
    <div class="metrics" role="table">
      <div class="metrics__row metrics__head" role="row"><span role="columnheader"></span>${m.cols.map(c => `<span role="columnheader">${esc(c)}</span>`).join('')}</div>
      ${m.rows.map(r => `<div class="metrics__row" role="row"><span role="rowheader">${esc(r.name)}</span>${r.values.map(v => `<span role="cell"><i>${esc(v)}</i></span>`).join('')}</div>`).join('')}
      <p class="fine">${esc(m.note)}</p>
    </div>
    <div class="chat">${c2.bubbles.map(bubble).join('')}</div>
  </section>`;

  const c3 = C.ch3;
  const ch3 = `
  <section id="ch3" class="ch">
    ${head(c3)}
    <div class="versus">
      <div class="card"><p class="tag">${esc(c3.expected.tag)}</p><p class="card__big">${br(c3.expected.text)}</p></div>
      <div class="card card--dark"><p class="tag">${esc(c3.actual.tag)}</p><p class="card__big">${br(c3.actual.text)}</p></div>
    </div>
    <div class="chat">${bubble(c3.bubble)}</div>
    <p class="lead"><b>${esc(c3.body)}</b></p>
    <div class="split">
      <div>
        <h3>${br(c3.light.title)}</h3>
        <p class="muted">${esc(c3.light.body)}</p>
      </div>
      ${phone('v3-map.jpg', 'V3 빛 지도')}
    </div>
  </section>`;

  const c4 = C.ch4;
  const ch4 = `
  <section id="ch4" class="ch ch--wide">
    ${head(c4)}
    <div class="strip">
      ${c4.versions.map(v => `
      <article class="ver">
        <p class="ver__v">${esc(v.v)}</p>
        <div class="ver__heard">${v.heard ? `<div class="bubble bubble--sm"><p class="bubble__text">${esc(v.heard)}</p></div>` : ''}</div>
        ${phone(v.image, v.alt)}
        <ul class="ver__changed">${v.changed.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </article>`).join('')}
    </div>
    <div class="decisions">
      ${c4.decisions.map(d => `<div><p class="tag">${esc(d.tag)}</p><ul>${d.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}
    </div>
    <div class="block">
      <h3>${esc(c4.notFollowed.title)}</h3>
      <ul class="nf">${c4.notFollowed.rows.map(r => `<li><div class="bubble bubble--sm"><p class="bubble__text">${esc(r.heard)}</p></div><p>${esc(r.decision)}</p></li>`).join('')}</ul>
    </div>
    ${go(c4.link.text, c4.link.tab)}
  </section>`;

  const c5 = C.ch5;
  const ch5 = `
  <section id="ch5" class="ch">
    ${head(c5)}
    <div class="callout">
      ${phone(c5.phone, '최종 빛 지도')}
      <ol>${c5.callouts.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    </div>
    <div class="stat">
      <p class="stat__label">${esc(c5.stat.label)}</p>
      <p class="stat__num"><s>${esc(c5.stat.from)}</s><span aria-hidden="true">→</span><b>${esc(c5.stat.to)}</b></p>
    </div>
    <div class="block">
      <h3>${esc(c5.ai.title)}</h3>
      <ul class="rows">${c5.ai.rows.map(r => `<li><span class="tag">${esc(r.tag)}</span><span>${esc(r.text)}</span></li>`).join('')}</ul>
    </div>
    <div class="block">
      <ul class="rows">${c5.reflect.map(r => `<li><span class="tag">${esc(r.tag)}</span><span>${esc(r.text)}</span></li>`).join('')}</ul>
    </div>
    <div class="block">
      <h3>${esc(c5.next.title)}</h3>
      <ul class="rows">${c5.next.items.map((t, i) => `<li><span class="tag">${String(i + 1).padStart(2, '0')}</span><span>${esc(t)}</span></li>`).join('')}</ul>
    </div>
    <p class="last">${br(c5.last)}</p>
    <div class="end">${go(c5.cta, '', true)}</div>
  </section>`;

  document.getElementById('app').innerHTML = hero + about + ch1 + ch2 + ch3 + ch4 + ch5;

  const links = [...document.querySelectorAll('.toc a')];
  const io = new IntersectionObserver(es => {
    es.forEach(e => {
      if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-on', a.dataset.ch === e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('.ch').forEach(s => io.observe(s));

  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('.ch > *, .hero > *').forEach(el => { el.classList.add('rv'); rv.observe(el); });
})();
