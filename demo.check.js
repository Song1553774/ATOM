import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { courses, makeSequence } from "./demo-course.js";
const b = await chromium.launch({ channel: "msedge" });
const dest = "dist/ATOM-Tours/";
mkdirSync(dest, { recursive: true });
const base = pathToFileURL(process.argv[2] ?? "dist/ATOM.html").href;
try {
  for (const model of process.argv[3] ? [process.argv[3]] : ["v12", "m01"]) {
    const watch = model === "m01",
      first = watch ? "watch" : "engine";
    const page = await b.newPage({
      viewport: { width: 1440, height: 810 },
      offline: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 260));
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.setDefaultTimeout(14000);
    await page.goto(base + "#show-" + model);
    await page.locator("#demo").click();
    await page.locator("#viewer:not([inert])").waitFor({ timeout: 45000 });
    const q = (s) => page.frameLocator("#viewer iframe").locator(s);
    const panel = q("#dtPanel"),
      slider = q("#dtSeek input");
    const shot = async (name) => {
      await page.mouse.move(3, 3);
      await page.waitForTimeout(410);
      await page.screenshot({ path: dest + name + ".png" });
    };
    const seek = async (v) =>
      slider.evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, v);
    const fit = async (name) => {
      const overflow = await panel.evaluate((el) => {
        const over = [...el.querySelectorAll("button,select,#dtField,#dtPane,input")]
          .filter((x) => x.getClientRects().length)
          .filter((x) => {
            const r = x.getBoundingClientRect();
            return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
          })
          .map((x) => x.id || x.textContent);
        const a = document.getElementById("dtExit").getBoundingClientRect();
        if (!document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2)?.closest("#dtExit"))
          over.push("exit obstructed");
        const pane = el.querySelector("#dtPane");
        if (pane.scrollHeight > pane.clientHeight + 2 && innerHeight > 580)
          over.push("pane cropped by " + (pane.scrollHeight - pane.clientHeight));
        return over;
      });
      assert.deepEqual(overflow, [], name + ": " + overflow.join(","));
    };
    await panel.waitFor();
    assert.equal(await panel.getAttribute("data-route"), first);
    await q("#dtPlay").click();
    const t = await slider.inputValue();
    await page.waitForTimeout(260);
    assert.equal(await slider.inputValue(), t);
    assert.equal(await q("#dtHold").getAttribute("aria-pressed"), "true");
    await q("#dtSpeed").click();
    assert.equal(await q("#dtSpeed").getAttribute("aria-pressed"), "true");
    await q("#dtSpeed").click();
    await q("#dtReplay").click();
    await seek(985);
    await q("#dtPlay").click();
    await q("#dtSeek output").filter({ hasText: "100%" }).waitFor();
    await q("#dtPlay").filter({ hasText: "继续" }).waitFor();
    await q("#dtPlay").click();
    await q("#dtHint").click();
    assert.equal(await q("#dtCopy p").textContent(), makeSequence(first)[1].fact);
    const paused = await slider.inputValue();
    await page.waitForTimeout(300);
    assert.equal(await slider.inputValue(), paused);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(280);
    assert.notEqual(await slider.inputValue(), paused);
    await seek(380);
    const progress = await q("#dtDetail").textContent();
    await q("#dtReverse").click();
    assert.equal(await slider.inputValue(), "620");
    assert.equal(await q("#dtCopy h2").textContent(), courses[first].rows[1][4]);
    await q("#dtReverse").click();
    assert.equal(await q("#dtDetail").textContent(), progress);
    await q("#dtExit").click();
    await panel.waitFor({ state: "hidden" });
    await q(".htDemo").click();
    const sample = async (key) => {
      const seq = makeSequence(key);
      await q("#dtPanel select").selectOption(key);
      for (let i = 0; i < seq.length; i++) {
        if (i) await q("#dtNext").click();
        await seek(530);
        assert.equal(await q("#dtCopy h2").textContent(), seq[i].title);
        await fit(key + " " + i);
        if ([0, seq.length - 1, Math.floor(seq.length * 0.72)].includes(i) || key === "crown")
          await shot(key + "-step-" + (i + 1));
      }
      await q("#dtNext").click();
      await q("#dtReview").waitFor();
      const right = courses[key].quiz[3],
        answers = q("#dtAnswers button");
      await answers.nth(1 - right).click();
      assert.equal(await q("#dtReview p").textContent(), courses[key].quiz[5]);
      await answers.nth(right).click();
      assert.match(await q("#dtReview p").textContent(), /答对了/);
      await shot(key + "-review");
      await fit(key + " review");
      for (const [width, height] of [
        [390, 844],
        [360, 667],
        [820, 415],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(120);
        if (width === 390) await shot(key + "-review-mobile");
        await fit(key + " " + width + " review");
      }
      await q("#dtAgain").click();
      await seek(530);
      for (const [width, height] of [
        [820, 415],
        [360, 667],
        [390, 844],
        [1024, 690],
        [1440, 810],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(140);
        if (width === 390 || (width === 820 && key === first)) await shot(key + "-screen-" + width);
        await fit(key + " " + width);
      }
      console.log("verified", key);
    };
    for (const key of watch ? ["watch", "power", "crown"] : ["engine", "fault"]) await sample(key);
    if (!watch) {
      await q("#dtPanel select").selectOption("strokes");
      await q("#sgStage").waitFor();
      await q("#dtRoutes select").selectOption("engine");
      await q("#dtPanel[data-route=engine]").waitFor();
    }
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    if (watch) {
      await q("#powerPath").click();
      await panel.waitFor();
      await q("#cut").click();
      await q("#view[data-t='0.64']").waitFor();
      await q("#home").click();
      await q("#view[data-t='0']").waitFor();
      await q("#enterCrown").click();
      await q("#dtCrown").waitFor();
      await q("#energyPause").click();
      await shot("crown-lab");
      const read = () =>
        q("#crownLab").evaluate((el) => [
          el.dataset.minutes,
          el.dataset.turns,
          el.dataset.mode,
          el.querySelector("meter").value,
        ]);
      const snapshot = await read();
      await q("#dtCrown").click();
      await q("#dtChapters button").nth(2).click();
      await seek(713);
      await page.keyboard.press("Escape");
      await q("#crownLab:not([hidden]) #lessonBox").waitFor();
      assert.deepEqual(await read(), snapshot);
    } else {
      await q("#lab").click();
      await q("#dtFaultQuick").waitFor();
      await shot("engine-lab");
      const read = () =>
        q("body").evaluate(() => {
          const { angle, target, failed } = window.ATOMLab.read();
          return [angle, target, failed];
        });
      const snapshot = await read();
      await q("#dtFaultQuick").click();
      await seek(640);
      await q("#dtExit").click();
      assert.deepEqual(await read(), snapshot);
      await q("#failed").click();
      await q("#switchLab").click();
      await q("#dtFault").waitFor();
      await q("#dtFault").click();
      await q("#dtExit").click();
      assert.equal((await read())[2], true);
    }
    assert.deepEqual(errors, []);
    console.log("verified", model, "lab restore");
    await page.close();
  }
} finally {
  await b.close();
}
