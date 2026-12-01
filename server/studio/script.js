/** Two-sentence booth intro. The mock backend returns this; Ollama is asked for the same shape. */
export function composeStudioIntro(ctx) {
  const name = ctx.persona?.name || 'A Dough-Bot';
  const voice = ctx.persona?.role || 'songs';
  const record = ctx.album?.title || first(ctx.persona?.discography) || 'the new record';
  const track = ctx.track || ctx.album?.songs?.[0] || first(ctx.persona?.songs) || 'this song';
  const habit = firstSentence(ctx.persona?.backstory) || 'A little robot rolled out of dough, with a song in its head.';
  return `${name} here, ${voice}. This is ${track}, from ${record}. ${habit}`;
}

export function studioVoiceMessages(ctx) {
  return [
    {
      role: 'system',
      content: 'You write a two-sentence intro that this Dough-Bot would say out loud before a song. Stay in their voice. Name the track and the record. No hashtags, no prices, and do not mention being a language model.',
    },
    {
      role: 'user',
      content: [
        `Artist: ${ctx.persona?.name || 'unknown'} (${ctx.persona?.role || ''}).`,
        `Voice: ${ctx.persona?.voice || ''}`,
        `Backstory: ${ctx.persona?.backstory || ''}`,
        `Record: ${ctx.album?.title || 'unspecified'}.`,
        `Track: ${ctx.track || 'unspecified'}.`,
        `Brief: ${ctx.brief || 'a new release'}`,
      ].join('\n'),
    },
  ];
}

function first(value) {
  if (Array.isArray(value)) return value[0] || '';
  if (typeof value === 'string') return value.split(',')[0].trim();
  return '';
}

function firstSentence(text) {
  if (!text) return '';
  const idx = text.indexOf('. ');
  const line = (idx === -1 ? text : text.slice(0, idx)).trim();
  return line.endsWith('.') ? line : `${line}.`;
}
