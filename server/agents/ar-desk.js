/**
 * Stage 2 — A&R desk. Not built yet.
 *
 * run({ brief, signal }) will yield step events the HTTP layer streams as SSE,
 * the same framing /api/chat already uses:
 *   { type: 'step', agent, status, text }
 * Agents, in order: planner, then bio / cover-concept / promo-copy in parallel,
 * then critic. The critic is the sign-off. The last event is
 *   { type: 'done', approved, packet }.
 */
export const AR_AGENTS = ['planner', 'bio', 'cover-concept', 'promo-copy', 'critic'];

export async function runArDesk() {
  const error = new Error('A&R desk is stage 2 and is not built yet.');
  error.code = 'not_implemented';
  error.stage = 2;
  throw error;
}
