import test from "node:test";
import assert from "node:assert/strict";
import * as api from "./model-transport.js";
const url =
  "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
const config = {
  ATOM_DASHSCOPE_INTERFACE: "WLAN",
  ATOM_DASHSCOPE_DNS: "180.76.76.76,114.114.114.114",
};
const interfaces = {
  WLAN: [{ address: "10.0.0.7", family: "IPv4", internal: false }],
};
test("local route is opt-in and only applies to the configured DashScope origin", () => {
  for (const x of [
    "http://127.0.0.1:4173/mock",
    "https://dashscope.aliyuncs.com.example.org",
    "http://dashscope.aliyuncs.com",
    url.replace(".com/", ".com:8443/"),
  ])
    assert.equal(api.routeFor(x, config, interfaces), null);
  assert.equal(api.routeFor(url, {}, interfaces), null);
  assert.equal(api.routeFor(url, config, {}), null);
  assert.deepEqual(api.routeFor(url, config, interfaces), {
    localAddress: "10.0.0.7",
    servers: ["180.76.76.76", "114.114.114.114"],
  });
});
test("both DNS and HTTPS bind the selected interface and retain hostname validation", async () => {
  const seen = [];
  const resolver = {
    setLocalAddress(ip) {
      seen.push(ip);
    },
    setServers(s) {
      seen.push(s);
    },
    async resolve4(host) {
      seen.push(host);
      return ["198.18.1.2", "8.140.217.18"];
    },
  };
  const opts = api.connectionOptions(
    api.routeFor(url, config, interfaces),
    resolver,
  );
  assert.equal(opts.localAddress, "10.0.0.7");
  assert.equal(opts.connect.family, 4);
  assert.notEqual(opts.connect.rejectUnauthorized, false);
  const address = await new Promise((resolve, reject) =>
    opts.connect.lookup(new URL(url).hostname, {}, (e, ip) =>
      e ? reject(e) : resolve(ip),
    ),
  );
  assert.equal(address, "8.140.217.18");
  assert.deepEqual(seen, [
    "10.0.0.7",
    ["180.76.76.76", "114.114.114.114"],
    "dashscope.aliyuncs.com",
  ]);
});
test("a failed billable POST is never resent or redirected", async () => {
  let calls = 0;
  const send = api.makeModelFetch(
    async (endpoint, init) => {
      calls++;
      assert.equal(endpoint, url);
      assert.equal(init.redirect, "error");
      assert.ok(init.dispatcher);
      throw Error("connection lost");
    },
    () => config,
    () => interfaces,
  );
  await assert.rejects(send(url, { method: "POST" }), /connection lost/);
  assert.equal(calls, 1);
});
