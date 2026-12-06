/* Green room: talk with one Dough-Bot. The rest of the page does not need this file.
   If the booth is down, or this page was opened as a plain file, we leave a note and stop. */
(function () {
  'use strict';

  const OFFLINE = 'The booth is offline, so this Dough-Bot cannot come to the mic. Records, the player, and the rest of the page still work.';
  const ASLEEP = 'The booth is open, but the studio brain is asleep. Records and the player still work.';

  function boot() {
    const page = document.getElementById('page');
    if (!page || !window.DM) return;
    const id = new URLSearchParams(location.search).get('id');
    const artist = id ? DM.artist(id) : null;
    if (artist) mountProfile(page, artist);
    else mountRoster(page);
  }

  function mountRoster(page) {
    const section = document.createElement('section');
    section.className = 'section';
    section.id = 'green-room';
    const head = document.createElement('div');
    head.className = 'section-head';
    head.innerHTML = '<h2 class="wavy">Green room</h2>';
    const status = document.createElement('span');
    status.className = 'small muted';
    status.id = 'chat-status';
    status.textContent = 'checking the booth…';
    head.appendChild(status);
    const copy = document.createElement('p');
    copy.textContent = 'Every Dough-Bot can talk. Open one and say hello. They remember the conversation for this browser until you clear it, or until the studio server restarts.';
    const row = document.createElement('div');
    row.className = 'chat-roster';
    DM.ARTISTS.forEach((artist) => {
      const link = document.createElement('a');
      link.className = 'hd-btn';
      link.href = `artists.html?id=${encodeURIComponent(artist.id)}#green-room`;
      link.textContent = `${artist.instrument} ${artist.name}`;
      row.appendChild(link);
    });
    section.append(head, copy, row);
    page.appendChild(section);
    probe().then((state) => {
      status.textContent = state === 'ready' ? 'booth open' : 'booth offline';
    });
  }

  function mountProfile(page, artist) {
    const section = document.createElement('section');
    section.className = 'section';
    section.id = 'green-room';

    const head = document.createElement('div');
    head.className = 'section-head';
    const titles = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'wavy';
    title.textContent = `Talk with ${artist.name}`;
    const sub = document.createElement('div');
    sub.className = 'small muted';
    sub.textContent = `${artist.instrument} ${artist.role}`;
    const plan = document.createElement('a');
    plan.className = 'hd-link';
    plan.href = `desk.html?artist=${encodeURIComponent(artist.id)}`;
    plan.textContent = 'Plan a release';
    titles.append(title, sub, plan);
    const status = document.createElement('span');
    status.className = 'small muted';
    status.id = 'chat-status';
    status.textContent = 'checking the booth…';
    head.append(titles, status);

    const log = document.createElement('div');
    log.className = 'chat-log';
    log.id = 'chat-log';
    log.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.className = 'chat-form';
    form.id = 'chat-form';
    const input = document.createElement('input');
    input.className = 'hd-input';
    input.id = 'chat-input';
    input.maxLength = 2000;
    input.autocomplete = 'off';
    input.placeholder = `Say hi to ${artist.name}`;
    input.setAttribute('aria-label', `Message ${artist.name}`);
    const send = document.createElement('button');
    send.className = 'hd-btn hd-btn-lav';
    send.type = 'submit';
    send.textContent = 'Send';
    form.append(input, send);

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'hd-link chat-clear';
    clear.id = 'chat-clear';
    clear.textContent = 'clear this chat';

    const shell = document.createElement('div');
    shell.className = 'chat';
    shell.append(log, form, clear);
    section.append(head, shell);

    const hero = page.querySelector('.hero');
    if (hero) hero.insertAdjacentElement('afterend', section);
    else page.appendChild(section);
    if (location.hash === '#green-room') section.scrollIntoView();

    const room = { artist, log, form, input, send, status, greeting: '', live: false, busy: false };
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      submit(room);
    });
    clear.addEventListener('click', () => reset(room));
    openBooth(room);
  }

  async function openBooth(room) {
    const state = await probe();
    if (state !== 'ready') {
      setOffline(room, state === 'asleep' ? ASLEEP : OFFLINE);
      return;
    }
    let greeting = `Hey, I am ${room.artist.name}.`;
    try {
      const res = await fetch(`/api/artists/${encodeURIComponent(room.artist.id)}`, { signal: timeoutSignal(2500) });
      if (res.ok) {
        const data = await res.json();
        if (data.artist && data.artist.greeting) greeting = data.artist.greeting;
      }
    } catch { /* greeting stays local */ }
    room.greeting = greeting;
    room.live = true;
    room.status.textContent = 'in the booth';
    const saved = loadLog(room.artist.id);
    if (saved.length) saved.forEach((item) => addBubble(room.log, item.role, item.text));
    else addBubble(room.log, 'bot', greeting);
    room.input.disabled = false;
    room.send.disabled = false;
    room.input.focus();
  }

  function setOffline(room, text) {
    room.live = false;
    room.status.textContent = 'booth offline';
    room.input.disabled = true;
    room.send.disabled = true;
    const note = document.createElement('p');
    note.className = 'chat-offline';
    note.textContent = text;
    if (room.log.childElementCount) room.log.appendChild(note);
    else room.log.replaceChildren(note);
  }

  async function probe() {
    try {
      const res = await fetch('/api/health', { signal: timeoutSignal(2500) });
      if (!res.ok) return 'down';
      const data = await res.json();
      if (data.llm === 'ready') return 'ready';
      return 'asleep';
    } catch {
      return 'down';
    }
  }

  async function submit(room) {
    if (!room.live || room.busy) return;
    const message = room.input.value.trim();
    if (!message) return;
    room.busy = true;
    room.input.value = '';
    room.input.disabled = true;
    room.send.disabled = true;
    addBubble(room.log, 'user', message);
    const pending = addBubble(room.log, 'bot', '');
    pending.classList.add('streaming');
    pending.setAttribute('aria-busy', 'true');
    const sessionId = sessionFor(room.artist.id);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistId: room.artist.id, message, sessionId }),
      });
      if (!res.ok) {
        pending.remove();
        const data = await res.json().catch(() => ({}));
        if (res.status === 503) setOffline(room, data.message || ASLEEP);
        else addBubble(room.log, 'note', data.message || 'The booth could not take that.');
        return;
      }
      const reply = await readStream(res, pending, (id) => saveSession(room.artist.id, id));
      pending.classList.remove('streaming');
      pending.removeAttribute('aria-busy');
      if (reply.error) {
        pending.remove();
        addBubble(room.log, 'note', reply.error);
        return;
      }
      remember(room.artist.id, message, reply.text);
    } catch {
      pending.remove();
      setOffline(room, OFFLINE);
    } finally {
      room.busy = false;
      if (room.live) {
        room.input.disabled = false;
        room.send.disabled = false;
        room.input.focus();
      }
    }
  }

  async function readStream(res, bubble, onSession) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    let text = '';
    let error = '';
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
        if (event.type === 'session' && event.sessionId) onSession(event.sessionId);
        if (event.type === 'delta' && event.text) {
          text += event.text;
          bubble.textContent = text;
          bubble.parentElement.scrollTop = bubble.parentElement.scrollHeight;
        }
        if (event.type === 'done' && event.text) text = event.text;
        if (event.type === 'error') error = event.message || 'The booth dropped that reply.';
      }
    }
    bubble.textContent = text;
    return { text, error };
  }

  async function reset(room) {
    const id = sessionFor(room.artist.id);
    localStorage.removeItem(logKey(room.artist.id));
    localStorage.removeItem(sessionKey(room.artist.id));
    if (room.live) {
      try {
        await fetch(`/api/chat?artistId=${encodeURIComponent(room.artist.id)}&sessionId=${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch { /* local clear still stands */ }
    }
    room.log.replaceChildren();
    if (room.live) addBubble(room.log, 'bot', room.greeting || `Hey, I am ${room.artist.name}.`);
    else setOffline(room, OFFLINE);
  }

  function addBubble(log, role, text) {
    const bubble = document.createElement('div');
    bubble.className = `bubble ${role === 'user' ? 'user' : role === 'note' ? 'note' : 'bot'}`;
    bubble.textContent = text;
    log.appendChild(bubble);
    log.scrollTop = log.scrollHeight;
    return bubble;
  }

  function sessionFor(artistId) {
    const key = sessionKey(artistId);
    let id = localStorage.getItem(key);
    if (!id || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
      id = `web_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(key, id);
    }
    return id;
  }

  function saveSession(artistId, id) {
    if (/^[A-Za-z0-9_-]{1,80}$/.test(id)) localStorage.setItem(sessionKey(artistId), id);
  }

  function remember(artistId, userText, botText) {
    const log = loadLog(artistId);
    log.push({ role: 'user', text: userText }, { role: 'bot', text: botText });
    while (log.length > 16) log.shift();
    try { localStorage.setItem(logKey(artistId), JSON.stringify(log)); } catch { /* private mode */ }
  }

  function loadLog(artistId) {
    try {
      const data = JSON.parse(localStorage.getItem(logKey(artistId)) || '[]');
      return Array.isArray(data) ? data.filter((item) => item && (item.role === 'user' || item.role === 'bot') && typeof item.text === 'string') : [];
    } catch {
      return [];
    }
  }

  function timeoutSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  }

  const sessionKey = (id) => `duelittle.chat.${id}`;
  const logKey = (id) => `duelittle.chatlog.${id}`;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
