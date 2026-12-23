import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./account-fixture.js";

test("account memories survive restart, stay private and respect pause, editing and deletion", async (t) => {
  const { api, calls, restart } = await fixture(t);
  const account = "/api/memory";
  const credentials = {
    name: "小陈",
    email: "chen@example.com",
    password: "a-test-password-888",
  };
  const cookie = (r) =>
    r.headers
      .getSetCookie()
      .map((s) => s.split(";")[0])
      .join("; ");
  async function login(body, action = "sign-up") {
    const r = await api("/api/auth/" + action + "/email", body);
    assert.equal(r.status, 200);
    assert.ok(cookie(r));
    return cookie(r);
  }
  const guest = await api(account);
  assert.equal(guest.status, 200);
  assert.equal((await guest.json()).user, null);
  const add = { op: "save", text: "先讲动画再讲原理" };
  assert.equal((await api(account, add)).status, 401);
  const a = await login(credentials);
  const read = async (c) => (await api(account, null, c)).json();
  const info = await read(a);
  assert.equal(info.user.name, "小陈");
  const headers = { "x-atom-session": info.session };
  const change = async (body, c = a, h = headers) => api(account, body, c, h);
  assert.equal(
    (await change(add, a, { ...headers, origin: "https://example.com" }))
      .status,
    403,
  );
  assert.equal((await change(add)).status, 200);
  await restart();
  let data = await read(a);
  assert.equal(data.items[0].text, add.text);
  const id = data.items[0].id;
  const b = await login({ ...credentials, email: "second@example.com" });
  assert.deepEqual((await read(b)).items, []);
  assert.equal((await change(add, b)).status, 409);
  await change({ op: "remove", id }, b, {
    "x-atom-session": (await read(b)).session,
  });
  assert.equal((await read(a)).items.length, 1);
  const ask = async (c, h, watch = false) => {
    const response = await api(
      watch ? "/api/watch" : "/api/plan",
      watch
        ? { text: "摆轮是什么" }
        : { text: "活塞是什么", n: 7, ctx: { angle: 12 } },
      c,
      h,
    );
    assert.equal(response.status, 200);
    return JSON.stringify(calls.at(-1).messages);
  };
  assert.ok((await ask(a, headers)).includes(add.text));
  assert.ok((await ask(a, headers, true)).includes(add.text));
  assert.ok(
    !(await ask(b, { "x-atom-session": (await read(b)).session })).includes(
      add.text,
    ),
  );
  assert.ok(!(await ask("", {})).includes(add.text));
  assert.equal((await change({ ...add, id, text: "慢速演示" })).status, 200);
  assert.ok(!(await ask(a, headers)).includes(add.text));
  await change({ op: "toggle", enabled: false });
  assert.ok(!(await ask(a, headers)).includes("慢速演示"));
  await change({ op: "question", model: "V12", text: "连杆作用" });
  assert.equal((await read(a)).items.length, 1);
  await change({ op: "toggle", enabled: true });
  await change({ op: "remove", id });
  assert.ok(!(await ask(a, headers)).includes("慢速演示"));
  await change({ op: "review", goal: "rhythm", n: 7, outcome: "retry" });
  assert.match(await ask(a, headers), /做功间隔.*需复习/);
  const lesson = await api(
    "/api/lesson",
    {
      text: "活塞会停吗",
      ctx: {
        stage: "predict",
        goal: "motion",
        lab: { angle: 108, target: 7 },
        learnerMemory: ["冒用的偏好"],
      },
    },
    a,
    headers,
  );
  assert.equal(lesson.status, 200);
  const prompt = JSON.parse(calls.at(-1).messages.at(-1).content);
  assert.deepEqual(prompt.learnerMemory, ["V12 · 做功间隔 · 7 缸 · 需复习"]);
  assert.equal(
    (await change({ op: "save", text: "a".repeat(121) })).status,
    400,
  );
  await change({
    op: "question",
    model: "M01",
    text: "我的邮箱是 private@example.com，我想学习摆轮",
  });
  await change({ op: "question", model: "M01", text: "摆轮怎么工作？" });
  const stored = (await read(a)).items;
  assert.equal(stored.length, 2);
  assert.doesNotMatch(JSON.stringify(stored), /private@example|怎么工作/);
  assert.match(stored[0].text, /摆轮/);
  await change({ op: "clear" });
  assert.deepEqual((await read(a)).items, []);
  assert.equal((await api("/api/auth/sign-out", {}, a)).status, 200);
  assert.equal((await read(a)).user, null);
  assert.ok(
    !(
      await api("/api/auth/sign-in/email", {
        ...credentials,
        password: "wrong-pass",
      })
    ).ok,
  );
  assert.ok(await login(credentials, "sign-in"));
});
