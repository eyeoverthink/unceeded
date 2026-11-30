/**
 * Stage 4 — verified receipts. Not built yet.
 *
 * Every successful model reply already calls append(). The real log will be an
 * append-only chain: hash = sha256(prevHash + canonical JSON of the event),
 * signature = Ed25519(hash), with the public key shown in the UI. The signing
 * key stays on this machine and is never committed.
 *
 * append(event) will return { index, hash, prev, signature, publicKey }.
 * list() will return the chain for GET /api/receipts.
 */
export function createReceiptLog() {
  return {
    stage: 4,
    status: 'stub',
    async append(event) {
      return {
        status: 'stub',
        stage: 4,
        kind: event.kind,
        hash: null,
        prev: null,
        signature: null,
      };
    },
    async list() {
      const error = new Error('Verified receipts are stage 4 and are not built yet.');
      error.code = 'not_implemented';
      error.stage = 4;
      throw error;
    },
  };
}
