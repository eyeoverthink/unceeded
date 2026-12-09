/* DueLittle Records: shared code for all 5 pages of the music store.
   - CATALOG: the Dough-Bots (Vaughn's hand-drawn CSS robots, AI artists) and albums sold as Vinyl, CD or MP3.
   - Song previews are played live by a tiny synth (Web Audio), so there are no audio files.
   - Cart, wishlist and the preview player are saved in localStorage, so they carry across pages. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- artists = robots
  // expr: happy | angry | sleepy | dizzy · body: any color · act: '' | is-walking | is-jumping
  const ARTISTS = [
    { id: 'lavender-loop', name: 'Lavender Loop', role: 'Keys & lo-fi beats', instrument: '🎹', body: '#b9a8ff', expr: 'happy', act: '', bio: 'Plays late-night piano through a cassette deck. Every album is recorded in one take on a desk full of sketches.' },
    { id: 'pixel-puddle', name: 'Pixel Puddle', role: '8-bit synths', instrument: '🕹️', body: '#7ed957', expr: 'dizzy', act: 'is-jumping', bio: 'Turns game sounds into songs. Has never finished a level but has written a theme for every one.' },
    { id: 'bolt-bloop', name: 'Bolt & Bloop', role: 'Electro duo', instrument: '🎛️', body: '#ff8fc7', expr: 'happy', act: 'is-walking', bio: 'Two robots, one dance floor. Their antennas glow in time with the kick drum.' },
    { id: 'ink-cloud', name: 'Ink Cloud', role: 'Ambient guitar', instrument: '🎸', body: '#8fd3ff', expr: 'sleepy', act: '', bio: 'Slow guitar loops for rainy days. Recorded on paper-thin reverb.' },
    { id: 'the-doodles', name: 'The Doodles', role: 'Pop band · vocals', instrument: '🎤', body: '#ffd166', expr: 'happy', act: 'is-jumping', bio: 'Catchy hooks, hand-drawn harmonies. Their first single went platinum in the sketchbook charts.' },
    { id: 'rust-riff', name: 'Rust Riff', role: 'Rock guitar & drums', instrument: '🥁', body: '#ff7b54', expr: 'angry', act: '', bio: 'Loud, fast, and slightly squeaky. Oils the joints between every set.' },
  ];

  // ---------------------------------------------------------------- albums (formats + prices)
  const ALBUMS = [
    { id: 'moon-tapes', title: 'Moon Tapes', artist: 'lavender-loop', genre: 'Lo-fi', year: 2026, emoji: '🌙', color: '#d8d3f5', price: { vinyl: 29.99, cd: 12.99, mp3: 7.99 }, tag: 'New' },
    { id: 'star-bits', title: 'Star Bits', artist: 'pixel-puddle', genre: 'Chiptune', year: 2025, emoji: '⭐', color: '#eaff8a', price: { vinyl: 27.99, cd: 11.99, mp3: 6.99 } },
    { id: 'robot-dance', title: 'Robot Dance Club', artist: 'bolt-bloop', genre: 'Electro', year: 2026, emoji: '🤖', color: '#ffd0e4', price: { vinyl: 32.99, cd: 13.99, mp3: 8.99 }, tag: 'Best seller' },
    { id: 'paper-rain', title: 'Paper Rain', artist: 'ink-cloud', genre: 'Ambient', year: 2024, emoji: '🌧️', color: '#cfe9ff', price: { vinyl: 24.99, cd: 10.99, mp3: 5.99 } },
    { id: 'sketchbook', title: 'Sketchbook Sessions', artist: 'lavender-loop', genre: 'Lo-fi', year: 2025, emoji: '✏️', color: '#fff3b0', price: { vinyl: 26.99, cd: 11.99, mp3: 6.99 } },
    { id: 'cart-wheels', title: 'Cart Wheels', artist: 'the-doodles', genre: 'Pop', year: 2026, emoji: '🛒', color: '#c9f7d4', price: { vinyl: 29.99, cd: 12.99, mp3: 7.99 }, tag: 'Signed vinyl' },
    { id: 'squeaky-joints', title: 'Squeaky Joints', artist: 'rust-riff', genre: 'Rock', year: 2026, emoji: '🔩', color: '#ffc9b5', price: { vinyl: 30.99, cd: 12.99, mp3: 7.99 }, tag: 'New' },
  ];
  const FORMATS = { vinyl: { label: 'Vinyl LP', icon: '💿', note: '12" record · ships in 2–4 days' }, cd: { label: 'CD', icon: '📀', note: 'jewel case · ships in 2–4 days' }, mp3: { label: 'MP3', icon: '🎧', note: 'instant download · 320 kbps' } };
  const NAMES = {
    'moon-tapes': ['Crescent Nap', 'Tape Hiss Lullaby', 'Night Desk', 'Moonlit Margins'],
    'star-bits': ['Level One', 'Coin Rain', 'Boss Theme (Nice)', 'Save Point'],
    'robot-dance': ['Beep Boop Bounce', 'Antenna Groove', 'Glow Off', 'Jump x15'],
    'paper-rain': ['Drizzle', 'Folded Clouds', 'Wet Ink'],
    'sketchbook': ['Warm Up Lines', 'Eraser Crumbs', 'Final Draft', 'Coffee Stain'],
    'cart-wheels': ['Add To Cart', 'Checkout Chorus', 'Free Shipping', 'Receipt'],
    'squeaky-joints': ['Oil Change', 'Loose Bolt', 'Feedback Loop', 'Encore.exe'],
  };
  const GENRE = { // preview synth: tempo, wave, scale (semitones), base note (MIDI)
    'Lo-fi': { bpm: 78, wave: 'triangle', scale: [0, 3, 5, 7, 10], base: 57 },
    'Chiptune': { bpm: 140, wave: 'square', scale: [0, 2, 4, 7, 9], base: 64 },
    'Electro': { bpm: 118, wave: 'sawtooth', scale: [0, 3, 5, 6, 7, 10], base: 52 },
    'Ambient': { bpm: 60, wave: 'sine', scale: [0, 2, 4, 7, 9, 11], base: 60 },
    'Pop': { bpm: 104, wave: 'triangle', scale: [0, 2, 4, 5, 7, 9], base: 60 },
    'Rock': { bpm: 132, wave: 'sawtooth', scale: [0, 3, 5, 7, 10], base: 52 },
  };
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const TRACKS = [];
  ALBUMS.forEach((a) => NAMES[a.id].forEach((name, i) => {
    const id = `${a.id}-${i + 1}`;
    TRACKS.push({ id, name, albumId: a.id, n: i + 1, len: 150 + (hash(id) % 120), preview: 30 });
  }));
  const album = (id) => ALBUMS.find((a) => a.id === id);
  const artist = (id) => ARTISTS.find((a) => a.id === id);
  const track = (id) => TRACKS.find((t) => t.id === id);
  const albumTracks = (id) => TRACKS.filter((t) => t.albumId === id);
  const artistAlbums = (id) => ALBUMS.filter((a) => a.artist === id);
  const money = (n) => '$' + n.toFixed(2);

  // ---------------------------------------------------------------- saved state
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem('duelittle.' + k)); return v ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem('duelittle.' + k, JSON.stringify(v)); } catch { /* private mode */ } };
  const state = { queue: load('queue', []), index: load('index', -1), pos: load('pos', 0), wish: new Set(load('wish', [])), cart: load('cart', []), orders: load('orders', []) };
  const persist = () => { save('queue', state.queue); save('index', state.index); save('pos', state.pos); save('wish', [...state.wish]); save('cart', state.cart); save('orders', state.orders); };

  // ---------------------------------------------------------------- cart
  function addToCart(albumId, format, qty = 1) {
    const line = state.cart.find((l) => l.albumId === albumId && l.format === format);
    if (line) line.qty = format === 'mp3' ? 1 : line.qty + qty; else state.cart.push({ albumId, format, qty });
    persist(); emit(); toast(`Added ${album(albumId).title} (${FORMATS[format].label}) 🛒`);
  }
  function setQty(albumId, format, qty) {
    state.cart = state.cart.map((l) => (l.albumId === albumId && l.format === format ? { ...l, qty } : l)).filter((l) => l.qty > 0);
    persist(); emit();
  }
  function cartTotals() {
    const sub = state.cart.reduce((s, l) => s + album(l.albumId).price[l.format] * l.qty, 0);
    const physical = state.cart.some((l) => l.format !== 'mp3');
    const shipping = !physical || sub >= 50 ? 0 : 4.99;
    const tax = Math.round(sub * 0.08625 * 100) / 100; // San Francisco sales tax
    return { count: state.cart.reduce((s, l) => s + l.qty, 0), sub, shipping, tax, total: sub + shipping + tax, physical };
  }
  function placeOrder(info) {
    const t = cartTotals();
    const order = { id: 'DL-' + Date.now().toString(36).toUpperCase(), at: Date.now(), items: state.cart, totals: t, name: info.name, email: info.email };
    state.orders.unshift(order); state.cart = []; persist(); emit(); return order;
  }
  function wish(albumId) { state.wish.has(albumId) ? state.wish.delete(albumId) : state.wish.add(albumId); persist(); emit(); }

  // ---------------------------------------------------------------- preview synth
  let ctx = null, master = null, analyser = null, timer = null, startedAt = 0, scheduledUntil = 0, playing = false, voices = [], notes = [];
  function ensureAudio() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.18;
    analyser = ctx.createAnalyser(); analyser.fftSize = 256;
    master.connect(analyser); analyser.connect(ctx.destination);
  }
  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function notesFor(t) {
    const g = GENRE[album(t.albumId).genre], beat = 60 / g.bpm, out = []; let r = hash(t.id);
    const rnd = () => ((r = Math.imul(r ^ (r >>> 15), 2246822507) >>> 0) % 1000) / 1000;
    const phrase = [];
    for (let i = 0; i < 16; i++) phrase.push(rnd() < 0.18 ? null : g.scale[Math.floor(rnd() * g.scale.length)] + (rnd() < 0.25 ? 12 : 0));
    for (let time = 0, i = 0; time < t.preview; time += beat / 2, i++) {
      const p = phrase[i % 16];
      if (p !== null) out.push({ time, dur: beat * 0.45, hz: midiHz(g.base + p), wave: g.wave, vol: 0.5 });
      if (i % 4 === 0) out.push({ time, dur: beat * 1.6, hz: midiHz(g.base - 24 + g.scale[Math.floor(i / 16) % 2 ? 3 : 0]), wave: 'sine', vol: 0.7 });
    }
    return out;
  }
  function tick() {
    const t = current(); if (!t || !playing) return;
    const now = ctx.currentTime - startedAt, until = now + 0.3;
    for (const n of notes) {
      if (n.time < scheduledUntil || n.time >= until) continue;
      const o = ctx.createOscillator(), v = ctx.createGain(), at = startedAt + n.time;
      o.type = n.wave; o.frequency.value = n.hz;
      v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(n.vol, at + 0.02); v.gain.exponentialRampToValueAtTime(0.001, at + n.dur);
      o.connect(v); v.connect(master); o.start(at); o.stop(at + n.dur + 0.05); voices.push(o);
      o.onended = () => { voices = voices.filter((x) => x !== o); };
    }
    scheduledUntil = until; state.pos = Math.min(now, t.preview);
    if (now >= t.preview) { next(); return; }
    emit();
  }
  function startAt(pos) {
    ensureAudio(); ctx.resume(); stopVoices();
    const t = current(); if (!t) return;
    notes = notesFor(t); startedAt = ctx.currentTime - pos; scheduledUntil = pos; playing = true;
    clearInterval(timer); timer = setInterval(tick, 80); tick(); emit();
  }
  function stopVoices() { voices.forEach((o) => { try { o.stop(); } catch { /* done */ } }); voices = []; }
  function pause() { playing = false; clearInterval(timer); stopVoices(); persist(); emit(); }
  const current = () => track(state.queue[state.index]);
  function playTrack(id, queueIds) {
    const q = queueIds && queueIds.length ? queueIds : [id];
    if (current() && current().id === id) { toggle(); return; }
    state.queue = q; state.index = Math.max(0, q.indexOf(id)); state.pos = 0; persist(); startAt(0);
  }
  function toggle() { if (!current()) return; playing ? pause() : startAt(state.pos || 0); }
  function next() { if (!state.queue.length) return; state.index = (state.index + 1) % state.queue.length; state.pos = 0; persist(); startAt(0); }
  function prev() { if (!state.queue.length) return; state.index = (state.index - 1 + state.queue.length) % state.queue.length; state.pos = 0; persist(); startAt(0); }
  function seek(f) { const t = current(); if (!t) return; state.pos = t.preview * f; playing ? startAt(state.pos) : (persist(), emit()); }
  window.addEventListener('beforeunload', persist);

  const listeners = new Set();
  const on = (fn) => { listeners.add(fn); fn(); };
  function emit() { listeners.forEach((fn) => fn()); }

  // ---------------------------------------------------------------- shared UI
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // Vaughn's CSS robot (robot.css), dressed as an artist; size = pixels wide
  function robotHTML(a, size = 140) {
    return `<div class="bot-wrap" style="zoom:${(size / 230).toFixed(3)}">
      <div class="robot expr-${a.expr} ${a.act || ''}" style="--body:${a.body}" role="img" aria-label="${esc(a.name)}, robot ${esc(a.role)}">
        <div class="robot-head-wrap"><span class="robot-antenna a-left"><i class="robot-antenna-tip"></i></span><span class="robot-antenna a-right"><i class="robot-antenna-tip"></i></span>
          <div class="robot-head"><div class="robot-brows"><i></i><i></i></div><div class="robot-eyes"><span class="robot-eye"></span><span class="robot-eye"></span></div><div class="robot-mouth"></div>
            <svg class="robot-mouth-wavy" viewBox="0 0 64 14" width="64" height="14"><path d="M3 8 Q 11 2, 19 8 T 35 8 T 51 8 T 63 8" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"></path></svg>
            <span class="robot-zzz">z</span><span class="robot-zzz z2">z</span><span class="robot-zzz z3">z</span></div></div>
        <div class="robot-body"><span class="robot-arm a-left"></span><span class="robot-arm a-right"></span></div>
        <div class="robot-feet"><span class="robot-foot f-left"></span><span class="robot-foot f-right"></span></div>
      </div><span class="bot-instrument">${a.instrument}</span></div>`;
  }
  const coverHTML = (al, extra = '') => `<div class="cover ${extra}" style="background:${al.color}">${al.emoji}</div>`;

  function header(active) {
    const links = [['index.html', 'Home'], ['unceded/index.html', 'Unceded'], ['shop.html', 'Shop'], ['artists.html', 'Dough-Bots'], ['desk.html', 'A&R'], ['studio.html', 'Studio'], ['product.html', 'Record'], ['cart.html', 'Cart']];
    document.body.insertAdjacentHTML('afterbegin', `
      <header class="topbar">
        <a class="logo" href="index.html"><img class="logo-img" src="assets/logo.png" alt=""> DueLittle Records</a>
        <nav class="nav">${links.map(([h, l]) => `<a href="${h}" class="${l === active ? 'active' : ''}">${l === 'Cart' ? '🛒 Cart <b class="badge" id="cartCount">0</b>' : l}</a>`).join('')}</nav>
      </header>`);
    on(() => { const c = document.getElementById('cartCount'); if (c) { c.textContent = cartTotals().count; c.style.display = cartTotals().count ? '' : 'none'; } });
  }

  function playerBar() {
    document.body.insertAdjacentHTML('beforeend', `
      <div class="player">
        <div class="now"><div class="mini cover" id="pb-cover">🎵</div>
          <div class="now-text"><div class="now-title" id="pb-title">Preview a song</div><div class="small muted" id="pb-sub">30-second previews on every record</div></div></div>
        <div class="controls">
          <div class="btns"><button class="icon-btn" id="pb-prev" title="Previous">⏮</button><button class="pp" id="pb-play" title="Play / pause">▶</button><button class="icon-btn" id="pb-next" title="Next">⏭</button></div>
          <div class="bar"><span id="pb-pos">0:00</span><div class="track-line" id="pb-line"><i id="pb-fill"></i></div><span id="pb-len">0:30</span></div>
        </div>
        <div class="right"><a class="hd-btn hd-btn-lav small" id="pb-buy" href="shop.html">Buy</a></div>
      </div>`);
    const $ = (id) => document.getElementById(id);
    $('pb-play').onclick = toggle; $('pb-next').onclick = next; $('pb-prev').onclick = prev;
    $('pb-line').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
    on(() => {
      const t = current(); $('pb-play').textContent = playing ? '❚❚' : '▶';
      if (!t) return;
      const al = album(t.albumId);
      $('pb-cover').style.background = al.color; $('pb-cover').textContent = al.emoji;
      $('pb-title').textContent = t.name; $('pb-sub').textContent = `${artist(al.artist).name} · ${al.title} · preview`;
      $('pb-pos').textContent = fmt(state.pos); $('pb-fill').style.width = (100 * state.pos / t.preview) + '%';
      $('pb-buy').href = `product.html?id=${al.id}`;
    });
  }

  // product card for grids
  function albumCard(al) {
    const ar = artist(al.artist);
    return `<a class="card" href="product.html?id=${al.id}">
      ${al.tag ? `<span class="tag">${esc(al.tag)}</span>` : ''}
      <div class="cover" style="background:${al.color}">${al.emoji}<button class="play-dot" data-play-album="${al.id}" title="Preview">▶</button></div>
      <div class="title">${esc(al.title)}</div><div class="sub">${esc(ar.name)} · ${al.genre}</div>
      <div class="price-row"><span class="price">from ${money(al.price.mp3)}</span>
        <span class="fmt-icons" title="Vinyl · CD · MP3">💿 📀 🎧</span></div></a>`;
  }
  function wireAlbumCards(root) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-play-album]'); if (!b) return;
      e.preventDefault(); const ids = albumTracks(b.dataset.playAlbum).map((t) => t.id); playTrack(ids[0], ids);
    });
  }
  function artistCard(a) {
    return `<a class="card artist-card" href="artists.html?id=${a.id}">
      <div class="stage">${robotHTML(a, 120)}</div>
      <div class="title">${esc(a.name)}</div><div class="sub">${a.instrument} ${esc(a.role)}</div></a>`;
  }
  function trackRow(t, list) {
    return `<li class="track" data-id="${t.id}" data-list="${list.join(',')}">
      <span class="n">${t.n}</span>
      <span><div class="name">${esc(t.name)}</div><div class="by">${fmt(t.len)} · preview 0:30</div></span>
      <span class="row-actions"><button class="hd-btn small" data-preview="${t.id}">▶ Preview</button></span>
    </li>`;
  }
  function wireTracks(root) {
    root.addEventListener('click', (e) => { const row = e.target.closest('.track'); if (row) playTrack(row.dataset.id, row.dataset.list.split(',')); });
    on(() => root.querySelectorAll('.track').forEach((r) => {
      const on_ = current()?.id === r.dataset.id && playing;
      r.classList.toggle('playing', on_); const b = r.querySelector('[data-preview]'); if (b) b.textContent = on_ ? '❚❚ Pause' : '▶ Preview';
    }));
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 1600);
  }

  window.DM = {
    ARTISTS, ALBUMS, FORMATS, TRACKS, album, artist, track, albumTracks, artistAlbums, money, state,
    current, isPlaying: () => playing, playTrack, toggle, next, prev, seek,
    addToCart, setQty, cartTotals, placeOrder, wish,
    on, refresh: emit, esc, fmt, robotHTML, coverHTML, header, playerBar, albumCard, wireAlbumCards, artistCard, trackRow, wireTracks, toast,
    analyser: () => analyser,
  };
})();
