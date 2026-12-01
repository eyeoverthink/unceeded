/* A&R desk: planner, three specialists at once, then a critic who may send one rewrite. */
(function () {
  'use strict';

  const AGENTS = [
    { id: 'planner', name: 'Planner', role: 'Release planner', wide: true },
    { id: 'bio', name: 'Bio', role: 'Bio writer' },
    { id: 'cover-concept', name: 'Cover', role: 'Cover-art concept' },
    { id: 'promo-copy', name: 'Promo', role: 'Promo copy' },
    { id: 'critic', name: 'Critic', role: 'Critic', wide: true },
  ];
  const ASLEEP = 'The booth is open, but the studio brain is asleep. The shop and the player still work.';
  const OFFLINE = 'The booth is offline, so the desk cannot run. The shop and the player still work.';

  const page = document.getElementById('page');
  if (!page || !window.DM) return;

  const picked = new URLSearchParams(location.search).get('artist');
  const artist = (picked && DM.artist(picked)) || DM.ARTISTS[0];

  page.innerHTML = `
    <p class="small" style="margin:0;transform:rotate(-1deg)">release planning · live agents</p>
    <h1 class="wavy" style="font-size:52px">A&amp;R desk</h1>
    <p>Pick a Dough-Bot and a short brief. The planner writes the job, three specialists work at the same time, and the critic either signs the packet or sends one rewrite.</p>
    <form class="desk-form" id="desk-form">
      <label class="field">Artist
        <select class="hd-input" id="desk-artist" name="artist"></select>
      </label>
      <label class="field">Record
        <select class="hd-input" id="desk-album" name="album"></select>
      </label>
      <label class="field">Track
        <select class="hd-input" id="desk-track" name="track"></select>
      </label>
      <label class="field desk-brief">Brief
        <textarea class="hd-input" id="desk-brief" name="brief" maxlength="800" required placeholder="Late-night single for the cassette crowd"></textarea>
      </label>
      <div class="desk-go">
        <button class="hd-btn hd-btn-lav" id="desk-run" type="submit">Run the desk</button>
        <span class="small muted" id="desk-status">checking the booth…</span>
      </div>
    </form>
    <p class="desk-phase" id="desk-phase" aria-live="polite">Waiting for a brief.</p>
    <div id="desk-board"></div>`;

  const artistSel = document.getElementById('desk-artist');
  const albumSel = document.getElementById('desk-album');
  const trackSel = document.getElementById('desk-track');
  const briefEl = document.getElementById('desk-brief');
  const form = document.getElementById('desk-form');
  const runBtn = document.getElementById('desk-run');
  const statusEl = document.getElementById('desk-status');
  const phaseEl = document.getElementById('desk-phase');
  const board = document.getElementById('desk-board');
  const cards = new Map();
  let live = false;
  let busy = false;

  DM.ARTISTS.forEach((item) => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = `${item.instrument} ${item.name}`;
    if (item.id === artist.id) option.selected = true;
    artistSel.appendChild(option);
  });

  function fillAlbums() {
    const id = artistSel.value;
    albumSel.replaceChildren();
    const whole = document.createElement('option');
    whole.value = '';
    whole.textContent = 'Any record';
    albumSel.appendChild(whole);
    DM.ALBUMS.filter((album) => album.artist === id).forEach((album) => {
      const option = document.createElement('option');
      option.value = album.id;
      option.textContent = album.title;
      albumSel.appendChild(option);
    });
    if (albumSel.options.length > 1) albumSel.selectedIndex = 1;
    fillTracks();
  }

  function fillTracks() {
    trackSel.replaceChildren();
    const any = document.createElement('option');
    any.value = '';
    any.textContent = 'Whole record';
    trackSel.appendChild(any);
    const album = DM.album(albumSel.value);
    if (!album) return;
    DM.albumTracks(album.id).forEach((track) => {
      const option = document.createElement('option');
      option.value = track.name;
      option.textContent = track.name;
      trackSel.appendChild(option);
    });
    if (trackSel.options.length > 1) trackSel.selectedIndex = 1;
  }

  artistSel.addEventListener('change', fillAlbums);
  albumSel.addEventListener('change', fillTracks);
  fillAlbums();

  function buildBoard() {
    board.replaceChildren();
    cards.clear();
    const row = document.createElement('div');
    row.className = 'desk-row';
    AGENTS.forEach((agent) => {
      const card = document.createElement('article');
      card.className = 'desk-card' + (agent.wide ? ' desk-wide' : '');
      card.dataset.agent = agent.id;
      card.dataset.state = 'waiting';
      card.innerHTML = `
        <header>
          <div>
            <h2 class="wavy">${agent.name}</h2>
            <div class="small muted">${agent.role}</div>
          </div>
          <span class="desk-status">waiting</span>
        </header>
        <div class="desk-body" aria-live="polite"></div>
        <footer class="desk-time"></footer>`;
      cards.set(agent.id, card);
      if (agent.wide) board.appendChild(card);
      else row.appendChild(card);
      if (agent.id === 'promo-copy') board.appendChild(row);
    });
  }

  buildBoard();

  function setState(id, state, label) {
    const card = cards.get(id);
    if (!card) return;
    card.dataset.state = state;
    card.querySelector('.desk-status').textContent = label || state;
    card.querySelector('.desk-status').className = `desk-status ${state}`;
  }

  function passBox(id, revision) {
    const body = cards.get(id).querySelector('.desk-body');
    let box = body.querySelector(`[data-pass="${revision}"]`);
    if (box) return box;
    box = document.createElement('div');
    box.className = 'desk-pass';
    box.dataset.pass = String(revision);
    if (revision > 0) {
      const label = document.createElement('div');
      label.className = 'small';
      label.textContent = id === 'critic' ? 'Sign-off pass' : 'Revision';
      box.appendChild(label);
    }
    const text = document.createElement('div');
    text.className = 'desk-text';
    box.appendChild(text);
    body.appendChild(box);
    return box;
  }

  function textNode(id, revision) {
    return passBox(id, revision).querySelector('.desk-text');
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    startRun();
  });

  async function startRun() {
    if (!live || busy) return;
    const brief = briefEl.value.trim();
    if (!brief) return;
    busy = true;
    runBtn.disabled = true;
    document.getElementById('desk-send')?.remove();
    buildBoard();
    phaseEl.textContent = 'Planner is writing the release plan.';
    const writing = new Set();
    try {
      const res = await fetch('/api/ar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artistId: artistSel.value,
          albumId: albumSel.value,
          track: trackSel.value,
          brief,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 503) showOffline(data.message || ASLEEP);
        else phaseEl.textContent = data.message || 'The desk could not take that brief.';
        return;
      }
      await readStream(res, writing);
    } catch {
      showOffline(OFFLINE);
    } finally {
      busy = false;
      if (live) runBtn.disabled = false;
    }
  }

  async function readStream(res, writing) {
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
        applyEvent(event, writing);
      }
    }
  }

  function applyEvent(event, writing) {
    if (event.type === 'step-start') {
      const revising = event.revision > 0 && event.agent !== 'critic';
      setState(event.agent, revising ? 'revising' : 'writing', revising ? 'revising' : 'writing');
      textNode(event.agent, event.revision).classList.add('streaming');
      writing.add(event.agent);
      if (event.phase === 'draft') phaseEl.textContent = 'Bio, cover, and promo are writing at the same time.';
      if (event.phase === 'critique' && event.revision === 0) phaseEl.textContent = 'The critic is scoring the packet.';
      if (event.phase === 'critique' && event.revision > 0) phaseEl.textContent = 'The critic is on the sign-off pass.';
      if (event.phase === 'revise') phaseEl.textContent = `${event.name} is rewriting from the critic's notes.`;
    }
    if (event.type === 'delta') {
      const node = textNode(event.agent, event.revision ?? 0);
      node.textContent += event.text;
      node.parentElement.parentElement.scrollTop = node.parentElement.parentElement.scrollHeight;
    }
    if (event.type === 'step-done') {
      const node = textNode(event.agent, event.revision ?? 0);
      node.textContent = event.text;
      node.classList.remove('streaming');
      writing.delete(event.agent);
      const seconds = (event.ms / 1000).toFixed(1);
      const footer = cards.get(event.agent).querySelector('.desk-time');
      const stamp = `${event.name} · ${seconds}s`;
      footer.textContent = footer.textContent ? `${footer.textContent}  /  ${stamp}` : stamp;
      if (event.agent === 'critic' && event.revision > 0) setState(event.agent, 'signed', 'signed');
      else if (!writing.has(event.agent)) setState(event.agent, 'done', 'done');
    }
    if (event.type === 'revise') {
      const names = event.agents.map((id) => cards.get(id)?.querySelector('h2')?.textContent || id);
      phaseEl.textContent = `Critic sent ${names.join(', ')} back for one rewrite.`;
      event.agents.forEach((id) => {
        setState(id, 'revising', 'needs a rewrite');
        const note = document.createElement('p');
        note.className = 'desk-note';
        note.textContent = `Critic: ${event.notes?.[id] || 'Rewrite this.'}`;
        cards.get(id).querySelector('.desk-body').appendChild(note);
      });
    }
    if (event.type === 'done') {
      phaseEl.textContent = event.approved
        ? `Signed off${event.revisionLoops ? ' after one revision' : ''}.`
        : 'The critic held the packet.';
      setState('critic', 'signed', 'signed');
      if (event.approved) addStudioLink(event.packet);
    }
    if (event.type === 'error') phaseEl.textContent = event.message || 'The desk stopped.';
  }

  function addStudioLink(packet) {
    document.getElementById('desk-send')?.remove();
    const link = document.createElement('a');
    link.id = 'desk-send';
    link.className = 'hd-btn';
    link.href = 'studio.html';
    link.textContent = 'Send to Studio';
    link.addEventListener('click', () => {
      try {
        sessionStorage.setItem('duelittle.studio', JSON.stringify({
          artistId: artistSel.value,
          albumId: albumSel.value,
          track: trackSel.value,
          brief: briefEl.value.trim(),
          coverPrompt: packet?.outputs?.['cover-concept'] || '',
        }));
      } catch { /* private mode */ }
    });
    phaseEl.insertAdjacentElement('afterend', link);
  }

  function showOffline(text) {
    live = false;
    statusEl.textContent = 'booth offline';
    runBtn.disabled = true;
    artistSel.disabled = true;
    albumSel.disabled = true;
    trackSel.disabled = true;
    briefEl.disabled = true;
    phaseEl.textContent = text;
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
      if (data && data.llm === 'ready') {
        live = true;
        statusEl.textContent = 'booth open';
      } else {
        showOffline(data ? ASLEEP : OFFLINE);
      }
    })
    .catch(() => showOffline(OFFLINE));
})();
