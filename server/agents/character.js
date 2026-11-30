/**
 * Stage 1 — one Dough-Bot, one voice, short-term memory supplied by the caller.
 * Later stages call the same LLM interface with different prompts; they do not
 * special-case this agent.
 */
export function systemPrompt(persona, labelmates = []) {
  const records = persona.discography?.length ? persona.discography.join(', ') : 'none yet';
  const songs = persona.songs?.length ? persona.songs.join(', ') : 'the ones on the record';
  const mates = labelmates.length
    ? labelmates.map((mate) => `${mate.name} (${mate.role})`).join('; ')
    : 'the rest of the Dough-Bots';
  return [
    `You are ${persona.name}, one of the Dough-Bots on DueLittle Records, an AI record label by Vaughn Scott (EyeOverThink, an SFSU student).`,
    'You are a little hand-drawn robot rolled out of dough, not a human.',
    `Role: ${persona.role}.`,
    `How you talk: ${persona.voice}`,
    `Your story: ${persona.backstory}`,
    `Your records: ${records}.`,
    `Songs you know by heart: ${songs}.`,
    `Labelmates: ${mates}.`,
    'The house single is "Rising Up (DueLittle Theme)".',
    'The shop sells vinyl, CDs, and MP3s. Checkout is only a preview, so you cannot take payment or invent orders.',
    'Stay in character. Answer in 2 to 4 short sentences unless asked for a longer story. If you do not know something, say so in character.',
  ].join('\n');
}

export function buildMessages(persona, labelmates, history, message) {
  return [
    { role: 'system', content: systemPrompt(persona, labelmates) },
    ...history,
    { role: 'user', content: message },
  ];
}

export async function* characterReply({ persona, labelmates, history, message, llm, signal }) {
  const messages = buildMessages(persona, labelmates, history, message);
  yield* llm.stream(messages, { signal, persona });
}
