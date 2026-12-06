/* Studio: cover, voice intro, teaser. Missing tools become labeled fallbacks. */
(function () {
  'use strict';

  const STEPS = [
    { id: 'cover', name: 'Cover', role: 'Cover art' },
    { id: 'voice', name: 'Voice', role: 'Voice intro' },
    { id: 'teaser', name: 'Teaser', role: 'Video teaser' },
  ];
  const OFFLINE = 'The booth is offline, so the studio cannot run. The shop and the player still work.';

  const page = document.getElementById('page');
  if (!page || !window.DM) return;

  let packet = null;
  try { packet = JSON.parse(sessionStorage.getItem('duelittle.studio') || 'null'); } catch { packet = null; }

  page.innerHTML = `
    <p class="small" style="margin:0;transform:rotate(-1deg)">cover · voice · teaser</p>
    <h1 class="wavy" style="font-size:52px">Studio</h1>
    <p>Send a signed release from the <a class="hd-link" href="desk.html">A&amp;R desk</a>, or pick a record. Cover, intro, and teaser stream onto the cards. If ComfyUI, Piper, or ffmpeg is not here, the card says fallback and the page keeps going.</p>
    <form class="desk-form" id="studio-form">
      <label class="field">Artist
        <select class="hd-input" id="studio-artist"></select>
      </label>
      <label class="field">Record
        <select class="hd-input" id="studio-album"></select>
      </label>
      <label class="field">Track
        <select class="hd-input" id="studio-track"></select>
      </label>
      <label class="field desk-brief">Cover prompt
        <textarea class="hd-input" id="studio-prompt" maxlength="4000" placeholder="Leave blank and the studio writes an SDXL prompt from the record."></textarea>
      </label>
      <div class="desk-go">
        <button class="hd-btn hd-btn-lav" id="studio-run" type="submit">Roll tape</button>
        <span class="small muted" id="studio-status">checking the booth…</span>
      </div>
    </form>
    <p class="desk-phase" id="studio-phase" aria-live="polite">Waiting for a take.</p>
    <div class="desk-row" id="studio-board"></div>`;

  const artistSel = document.getElementById('studio-artist');
  const albumSel = document.getElementById('studio-album');
  const trackSel = document.getElementById('studio-track');
  const promptEl = document.getElementById('studio-prompt');
  const form = document.getElementById('studio-form');
  const runBtn = document.getElementById('studio-run');
  const statusEl = document.getElementById('studio-status');
  const phaseEl = document.getElementById('studio-phase');
  const board = document.getElementById('studio-board');
  const cards = new Map();
  let live = false;
  let busy = false;

  DM.ARTISTS.forEach((item) => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = `${item.instrument} ${item.name}`;
    artistSel.appendChild(option);
  });

  function fillAlbums() {
    const id = artistSel.value;
    const current = albumSel.value;
    albumSel.replaceChildren();
    const any = document.createElement('option');
    any.value = '';
    any.textContent = 'Any record';
    albumSel.appendChild(any);
    DM.ALBUMS.filter((album) => album.artist === id).forEach((album) => {
      const option = document.createElement('option');
      option.value = album.id;
      option.textContent = album.title;
      albumSel.appendChild(option);
    });
    if (current && [...albumSel.options].some((option) => option.value === current)) albumSel.value = current;
    else if (albumSel.options.length > 1) albumSel.selectedIndex = 1;
    fillTracks();
  }

  function fillTracks() {
    const current = trackSel.value;
    trackSel.replaceChildren();
    const any = document.createElement('option');
    any.value = '';
    any.textContent = 'Whole record';
    trackSel.appendChild(any);
    const album = DM.album(albumSel.value);
    if (album) {
      DM.albumTracks(album.id).forEach((track) => {
        const option = document.createElement('option');
        option.value = track.name;
        option.textContent = track.name;
        trackSel.appendChild(option);
      });
    }
    if (current && [...trackSel.options].some((option) => option.value === current)) trackSel.value = current;
    else if (trackSel.options.length > 1) trackSel.selectedIndex = 1;
  }

  artistSel.addEventListener('change', fillAlbums);
  albumSel.addEventListener('change', fillTracks);

  if (packet?.artistId && DM.artist(packet.artistId)) artistSel.value = packet.artistId;
  fillAlbums();
  if (packet?.albumId) albumSel.value = packet.albumId;
  fillTracks();
  if (packet?.track) trackSel.value = packet.track;
  if (packet?.coverPrompt) promptEl.value = packet.coverPrompt;

  function buildBoard() {
    board.replaceChildren();
    cards.clear();
    STEPS.forEach((step) => {
      const card = document.createElement('article');
      card.className = 'desk-card';
      card.dataset.agent = step.id;
      card.dataset.state = 'waiting';
      card.innerHTML = `
        <header>
          <div>
            <h2 class="wavy">${step.name}</h2>
            <div class="small muted">${step.role}</div>
          </div>
          <span class="desk-status">waiting</span>
        </header>
        <div class="desk-body"><div class="desk-text"></div></div>
        <div class="studio-preview"></div>
        <footer class="desk-time"></footer>`;
      cards.set(step.id, card);
      board.appendChild(card);
    });
  }

  buildBoard();

  function setState(id, state) {
    const card = cards.get(id);
    if (!card) return;
    card.dataset.state = state;
    const label = card.querySelector('.desk-status');
    label.textContent = state;
    label.className = `desk-status ${state}`;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    startRun();
  });

  async function startRun() {
    if (!live || busy) return;
    busy = true;
    runBtn.disabled = true;
    buildBoard();
    phaseEl.textContent = 'Rolling the sleeve.';
    phaseEl.classList.remove('chat-offline');
    try {
      const res = await fetch('/api/studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artistId: artistSel.value,
          albumId: albumSel.value,
          track: trackSel.value,
          brief: packet?.brief || '',
          coverPrompt: promptEl.value.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        phaseEl.textContent = data.message || 'The studio could not take that.';
        return;
      }
      await readStream(res);
    } catch {
      showOffline();
    } finally {
      busy = false;
      if (live) runBtn.disabled = false;
    }
  }

  async function readStream(res) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      const blocks = buf.split('\n\n');
      buf = blocks.pop() || '';
      for (const block of blocks) {
        const line = block.split('\n').find((item) => item.startsWith('data:'));
        if (!line) continue;
        let event;
        try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
        applyEvent(event);
      }
    }
  }

  function applyEvent(event) {
    if (event.type === 'step-start') {
      setState(event.agent, 'writing');
      cards.get(event.agent).querySelector('.desk-text').classList.add('streaming');
      if (event.agent === 'cover') phaseEl.textContent = 'Painting the sleeve.';
      if (event.agent === 'voice') phaseEl.textContent = 'Writing the intro.';
      if (event.agent === 'teaser') phaseEl.textContent = 'Cutting the teaser.';
    }
    if (event.type === 'delta') {
      const node = cards.get(event.agent).querySelector('.desk-text');
      node.textContent += event.text;
    }
    if (event.type === 'step-done') {
      const card = cards.get(event.agent);
      const node = card.querySelector('.desk-text');
      node.textContent = event.text;
      node.classList.remove('streaming');
      setState(event.agent, event.fallback ? 'fallback' : 'done');
      card.querySelector('.desk-time').textContent = `${event.name} · ${(event.ms / 1000).toFixed(1)}s`;
      showPreview(card, event);
    }
    if (event.type === 'done') {
      const bits = [event.packet?.cover, event.packet?.voice, event.packet?.teaser].filter(Boolean);
      const usedFallback = bits.some((item) => item.fallback);
      phaseEl.textContent = usedFallback
        ? 'Take is ready. Anything marked fallback did not use ComfyUI or Piper.'
        : 'Take is ready from the local studio.';
    }
    if (event.type === 'error') phaseEl.textContent = event.message || 'The studio stopped.';
  }

  function showPreview(card, event) {
    const slot = card.querySelector('.studio-preview');
    slot.replaceChildren();
    if (!event.url) return;
    if (event.kind === 'image') {
      const img = document.createElement('img');
      img.alt = 'Cover sleeve';
      img.src = event.url;
      slot.appendChild(img);
    }
    if (event.kind === 'audio') {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.src = event.url;
      slot.appendChild(audio);
    }
    if (event.kind === 'video') {
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.src = event.url;
      slot.appendChild(video);
    }
    const link = document.createElement('a');
    link.className = 'hd-link';
    link.href = event.url;
    link.download = '';
    link.textContent = 'Download';
    slot.appendChild(link);
  }

  function showOffline() {
    live = false;
    statusEl.textContent = 'booth offline';
    runBtn.disabled = true;
    phaseEl.textContent = OFFLINE;
    phaseEl.classList.add('chat-offline');
  }

  function timeoutSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  }

  fetch('/api/health', { signal: timeoutSignal(2500) })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.ok) {
        live = true;
        statusEl.textContent = data.backend === 'mock' ? 'mock booth — fallbacks' : 'booth open';
      } else showOffline();
    })
    .catch(() => showOffline());
})();
