/**
 * Short-term booth memory. One transcript per artist + session, capped to the
 * last N turns. Lives in the server process; a restart clears it. Stage 2's
 * specialists can keep their own stores beside this one.
 */
export function createMemory({ maxTurns = 8, maxSessions = 200 } = {}) {
  const sessions = new Map();
  const keyOf = (artistId, sessionId) => `${artistId}\n${sessionId}`;

  function touch(key) {
    const row = sessions.get(key);
    if (!row) return;
    sessions.delete(key);
    sessions.set(key, row);
  }

  return {
    get(artistId, sessionId) {
      const row = sessions.get(keyOf(artistId, sessionId));
      return row ? row.messages.map((message) => ({ ...message })) : [];
    },
    append(artistId, sessionId, role, content) {
      const key = keyOf(artistId, sessionId);
      let row = sessions.get(key);
      if (!row) {
        if (sessions.size >= maxSessions) {
          const oldest = sessions.keys().next().value;
          sessions.delete(oldest);
        }
        row = { messages: [] };
        sessions.set(key, row);
      }
      row.messages.push({ role, content });
      const cap = maxTurns * 2;
      if (row.messages.length > cap) row.messages.splice(0, row.messages.length - cap);
      touch(key);
    },
    clear(artistId, sessionId) {
      sessions.delete(keyOf(artistId, sessionId));
    },
  };
}
