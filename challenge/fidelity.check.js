import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";
import fs from "node:fs";
const path = process.argv[2] || "dist/ATOM.html";
const dest = process.argv[3] || "dist/conditions";
const base = pathToFileURL(path).href + "#inquiry";
const [a, b] = ["review17", "variant48"].map((file) =>
  JSON.parse(fs.readFileSync("checks/" + file + ".json")),
);
const browser = await chromium.launch({ channel: process.env.ATOM_BROWSER || "msedge" });
fs.mkdirSync(dest, { recursive: true });
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const faults = [];
  p.on("pageerror", (e) => faults.push(e.message));
  p.setDefaultTimeout(5000);
  const el = (id) => p.locator("#" + id),
    click = (id) => el(id).click(),
    fill = (id, t) => el(id).fill(t),
    read = (id) => el(id).innerText();
  const enter = async () => {
    await p.goto("about:blank");
    await p.goto(base);
    await el("alInput").waitFor();
  };
  const snap = async (id) => {
    await p.screenshot({ path: dest + "/" + id + ".jpg", quality: 94 });
  };
  const draft = async (t) => {
    await fill("irText", t);
    await click("irDraft");
    await p.waitForSelector("#irDraft:enabled");
  };
  const run = async () => {
    await click("irRun");
    await p.waitForSelector(".irTools");
  };
  await enter();
  await click("alResearch");
  const evidence = [];
  for (const [i, [text, e]] of [...a, ...b].entries()) {
    await draft(text);
    if (!e) {
      assert.ok(await el("irRun").isDisabled());
      assert.ok(!(await el("irForm").isVisible()));
      assert.ok(!(await p.locator(".irTools").count()));
      evidence.push({ text, blocked: await read("irMsg") });
      continue;
    }
    assert.ok(await el("irRun").isEnabled(), text);
    await run();
    const proof = await read("irProof"),
      result = await read("irOut");
    if (e.degree) {
      assert.ok(proof.includes(e.degree + "°"));
      if (e.degree === 180) assert.match(result, /前提未满足/);
      if (e.degree === 360) assert.match(result, /找到反例/);
    } else {
      assert.match(
        result.replace(/\s+/g, " "),
        new RegExp("剩余储备 " + e.end[0] + " 秒 " + e.end[1] + " 秒"),
      );
    }
    evidence.push({ text, proof, verdict: result.slice(0, 140) });
    if (i === 0 || i === 9) await snap(i ? "angle" : "wait");
  }
  fs.writeFileSync(dest + "/browser65.json", JSON.stringify(evidence, null, 2));
  console.log("browser65", evidence.length);
  await draft(a[0][0]);
  await fill("irLow", "0");
  await fill("irHigh", "5");
  await run();
  assert.match(await read("irOut"), /手动修改|修改条件/);
  await el("irReplay").selectOption("2");
  await run();
  assert.match(await read("irOut"), /570/);
  for (const [label, text, pattern] of [
    [
      "v",
      "V12 的 3 缸或者 8 缸失火，只能测一次燃烧，选什么角度能分清？",
      /240°/,
    ],
    [
      "m",
      "M01 空储备上链一圈或两圈，只能看一次是否还在走，选第几秒？",
      /60 秒/,
    ],
  ]) {
    await enter();
    await fill("alInput", text);
    await click("alPlan");
    await el("irProof").waitFor();
    assert.equal(await el("irBudget").inputValue(), "1");
    await run();
    assert.match(await read("irDecision"), pattern);
    await snap("point-" + label);
    await click("irStep");
    await p.waitForFunction(
      () => document.querySelector("#irPath").textContent.trim().length > 4,
    );
    await click("alNew");
    assert.equal(await el("alInput").inputValue(), text);
  }
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 920 });
    for (const [label, text, pattern] of [
      ["down", "V12 活塞往下就是做功吗？请找一个反例。", /进气/],
      [
        "drift",
        "M01 初始快3秒与每天快12秒，第六小时读数一样，还能怎么区分？",
        /6 秒/,
      ],
    ]) {
      await enter();
      await fill("alInput", text);
      await click("alPlan");
      await el("alEvidence").waitFor();
      assert.match(await read("alEvidence"), pattern);
      await snap(label + width);
      assert.ok(
        await el("alEvidence").evaluate(
          (x) => x.scrollWidth <= x.clientWidth + 1,
        ),
      );
      if (label === "drift") {
        await fill("alHour", "6");
        assert.match(await read("alCompare"), /不能区分/);
        await click("alStop");
        assert.match(await read("alCompare"), /停表/);
      }
    }
  }
  assert.deepEqual(faults, []);
  console.log(
    "PASS edits, archive, budget, feedback, return, counterexample, physical recalculation",
    faults,
  );
} finally {
  await browser.close();
}
