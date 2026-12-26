import { test } from "node:test";
import assert from "node:assert/strict";
import { connectOnceMore } from "./connect-once.js";
const offline = (code) =>
  Object.assign(new TypeError("offline"), { cause: { code } });
test("retry only before a connection is established, with one attempt and one deadline", async () => {
  let n = 0;
  const opts = { signal: AbortSignal.timeout(4000) };
  const events = [];
  const r = await connectOnceMore(
    async (url, opt) => {
      assert.equal(opt, opts);
      if (!n++) throw offline("EAI_AGAIN");
      return Response.json({ ok: true });
    },
    "local",
    opts,
    (c) => events.push(c),
  );
  assert.equal(r.status, 200);
  assert.equal(n, 2);
  assert.deepEqual(events, ["EAI_AGAIN"]);
});
test("do not send twice on response, stream loss, credential refusal or cancellation", async () => {
  for (const code of [
    "ECONNRESET",
    "UND_ERR_SOCKET",
    "CERT_HAS_EXPIRED",
    "ETIMEDOUT",
  ]) {
    let n = 0;
    await assert.rejects(
      connectOnceMore(
        async () => {
          n++;
          throw offline(code);
        },
        "local",
        { signal: AbortSignal.timeout(5000) },
      ),
    );
    assert.equal(n, 1);
  }
  for (const status of [200, 401, 429, 502]) {
    let n = 0;
    await connectOnceMore(
      async () => {
        n++;
        return new Response("invalid", { status });
      },
      "local",
      { signal: AbortSignal.timeout(5000) },
    );
    assert.equal(n, 1);
  }
  let n = 0;
  const c = new AbortController();
  c.abort();
  await assert.rejects(
    connectOnceMore(
      async () => {
        n++;
      },
      "local",
      { signal: c.signal },
    ),
  );
  assert.equal(n, 0);
});
test("a repeated failure is propagated, not labeled as a response", async () => {
  let n = 0;
  await assert.rejects(
    connectOnceMore(
      async () => {
        n++;
        throw offline("ECONNREFUSED");
      },
      "local",
      { signal: AbortSignal.timeout(4000) },
    ),
  );
  assert.equal(n, 2);
});
