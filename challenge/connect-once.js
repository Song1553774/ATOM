import { setTimeout as delay } from "node:timers/promises";
// Only failures known to occur before a request can reach the service.
// The second connection shares the original signal. No retry on a response,
// authentication, TLS, invalid JSON, aborted stream or ambiguous timeout.
const beforeRequest = new Set([
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
]);
export async function connectOnceMore(send, url, options, notify = () => {}) {
  const { signal } = options;
  signal.throwIfAborted();
  try {
    return await send(url, options);
  } catch (error) {
    const code = error?.cause?.code;
    if (!beforeRequest.has(code) || signal.aborted) throw error;
    await delay(350, undefined, { signal });
    signal.throwIfAborted();
    notify(code);
    return send(url, options);
  }
}
