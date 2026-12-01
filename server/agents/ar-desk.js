import { loadArRoles, roleById, SPECIALIST_IDS } from './ar-roles.js';

/**
 * Stage 2 — A&R desk.
 *
 * Planner, then bio / cover-concept / promo-copy together, then the critic.
 * The critic may send specialists back once. A second critic pass always
 * signs off, even if the model asks for more changes.
 *
 * Events: step-start, delta, step-done (name, role, ms), revise, done.
 */
export const AR_AGENTS = ['planner', 'bio', 'cover-concept', 'promo-copy', 'critic'];

export async function* runArDesk({
  persona,
  album = null,
  track = '',
  brief,
  llm,
  signal,
  receipts,
  roles = loadArRoles(),
}) {
  const planner = roleById(roles, 'planner');
  const critic = roleById(roles, 'critic');
  const specialists = SPECIALIST_IDS.map((id) => roleById(roles, id));
  const facts = { persona, album, track, brief, plan: '', outputs: {}, notes: {} };

  let plan = '';
  for await (const event of runAgent({ role: planner, revision: 0, phase: 'plan', facts, llm, signal, receipts })) {
    if (event.type === 'step-done') plan = event.text;
    yield event;
  }
  facts.plan = plan;

  let outputs = {};
  for await (const event of runTogether(specialists, { revision: 0, phase: 'draft', facts, llm, signal, receipts })) {
    if (event.type === 'step-done') outputs[event.agent] = event.text;
    yield event;
  }
  facts.outputs = outputs;

  let revisionLoops = 0;
  while (true) {
    let critique = '';
    for await (const event of runAgent({
      role: critic,
      revision: revisionLoops,
      phase: 'critique',
      facts,
      llm,
      signal,
      receipts,
    })) {
      if (event.type === 'step-done') critique = event.text;
      yield event;
    }
    const decision = parseCritique(critique, { revision: revisionLoops });
    const asks = revisionLoops >= 1 ? [] : decision.revise;
    if (asks.length === 0) {
      yield {
        type: 'done',
        approved: true,
        revisionLoops,
        capped: decision.capped,
        packet: {
          artistId: persona.id,
          albumId: album?.id || null,
          track: track || null,
          brief,
          plan,
          outputs,
          critique,
          scores: decision.scores,
        },
      };
      return;
    }
    revisionLoops += 1;
    const notes = Object.fromEntries(asks.map((item) => [item.agent, item.notes]));
    yield { type: 'revise', revision: revisionLoops, agents: asks.map((item) => item.agent), notes };
    const again = asks.map((item) => roleById(roles, item.agent)).filter(Boolean);
    facts.notes = notes;
    for await (const event of runTogether(again, { revision: 1, phase: 'revise', facts, llm, signal, receipts })) {
      if (event.type === 'step-done') outputs[event.agent] = event.text;
      yield event;
    }
    facts.outputs = outputs;
  }
}

async function* runTogether(roles, shared) {
  yield* mergeAfterStarts(roles.map((role) => runAgent({ role, ...shared })));
}

async function* runAgent({ role, revision, phase, facts, llm, signal, receipts }) {
  const started = Date.now();
  yield {
    type: 'step-start',
    agent: role.id,
    name: role.name,
    role: role.role,
    revision,
    phase,
  };
  let text = '';
  const messages = [
    { role: 'system', content: role.prompt },
    { role: 'user', content: userBrief(role, facts, revision) },
  ];
  for await (const delta of llm.stream(messages, {
    signal,
    persona: facts.persona,
    agent: role.id,
    revision,
    phase,
    brief: facts.brief,
    album: facts.album,
    track: facts.track,
    plan: facts.plan,
    outputs: facts.outputs,
    notes: facts.notes?.[role.id] || '',
  })) {
    text += delta;
    yield { type: 'delta', agent: role.id, name: role.name, role: role.role, revision, text: delta };
  }
  if (!text.trim()) text = '(The mic caught silence.)';
  const ms = Date.now() - started;
  try {
    await receipts?.append({
      kind: 'ar.output',
      stage: 2,
      agent: role.id,
      role: role.role,
      revision,
      artistId: facts.persona?.id || null,
      output: text,
    });
  } catch (error) {
    console.error(error);
  }
  yield {
    type: 'step-done',
    agent: role.id,
    name: role.name,
    role: role.role,
    revision,
    phase,
    ms,
    text,
  };
}

function userBrief(role, facts, revision) {
  const lines = [
    `Artist: ${facts.persona?.name || 'unknown'} (${facts.persona?.role || ''}).`,
    `Voice: ${facts.persona?.voice || ''}`,
    `Backstory: ${facts.persona?.backstory || ''}`,
    `Record: ${facts.album?.title || 'unspecified'}.`,
    `Track: ${facts.track || 'unspecified'}.`,
    `Brief: ${facts.brief}`,
  ];
  if (role.id !== 'planner' && facts.plan) lines.push(`Release plan:\n${facts.plan}`);
  if (role.id === 'critic') {
    for (const id of SPECIALIST_IDS) {
      lines.push(`${id}:\n${facts.outputs?.[id] || '(missing)'}`);
    }
    if (revision >= 1) lines.push('This packet already had one revision. Sign off. Do not ask for more changes.');
  }
  if (role.desk === 'specialist' && revision >= 1 && facts.notes?.[role.id]) {
    lines.push(`Revision notes: ${facts.notes[role.id]}`);
  }
  return lines.join('\n');
}

export function parseCritique(text, { revision = 0 } = {}) {
  const raw = String(text || '');
  const scores = {};
  const scoreBlock = raw.split(/REVISE/i)[0] || '';
  for (const line of scoreBlock.split('\n')) {
    const match = /^(bio|cover-concept|promo-copy)\s*:\s*(\d{1,2})\b/.exec(line.trim());
    if (match) scores[match[1]] = Number(match[2]);
  }
  const reviseBlock = (raw.split(/REVISE/i)[1] || '').split(/SIGN-OFF/i)[0];
  const revise = [];
  const seen = new Set();
  if (!/^\s*none\s*$/i.test(reviseBlock.trim())) {
    for (const line of reviseBlock.split('\n')) {
      const match = /^(bio|cover-concept|promo-copy)\s*:\s*(.+)$/.exec(line.trim());
      if (!match || seen.has(match[1])) continue;
      const notes = match[2].trim();
      if (!notes) continue;
      seen.add(match[1]);
      revise.push({ agent: match[1], notes });
    }
  }
  if (revision >= 1) return { scores, revise: [], approved: true, capped: true };
  if (revise.length === 0) return { scores, revise: [], approved: true, capped: false };
  return { scores, revise, approved: false, capped: false };
}

async function* mergeAfterStarts(generators) {
  const items = [];
  for (const gen of generators) {
    const first = await gen.next();
    if (first.done) continue;
    yield first.value;
    items.push({ gen, next: gen.next() });
  }
  const alive = new Set(items.map((_, index) => index));
  while (alive.size) {
    const winner = await Promise.race([...alive].map(async (index) => ({
      index,
      result: await items[index].next,
    })));
    if (winner.result.done) {
      alive.delete(winner.index);
      continue;
    }
    yield winner.result.value;
    items[winner.index].next = items[winner.index].gen.next();
  }
}
