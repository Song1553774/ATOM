import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";
import { fixture } from "./account-fixture.js";
import { observedAI } from "./ai-observation.js";

// Real service only on explicit opt-in. Fresh browser + disposable data folder.
// Compare model events with draft lengths sampled at browser paint boundaries.
if (!process.argv.includes("--live"))
  throw Error("Real API use requires --live");
const runs = process.argv.includes("--quick") ? 1 : 2;
const questions = [
  [
    "曲轴为什么要有配重？它与飞轮的作用有什么区别？",
    "活塞向下运动就一定在做功吗？怎么从气门状态判断？",
  ],
  [
    "摆轮为什么会振动？游丝和擒纵机构各有什么作用？",
    "发条的能量是怎样传到小秒针的？请简述传动路径。",
  ],
];
const cleanup = [],
  log = [];
const label = new Date().toISOString().replace(/[:.]/g, "-");
const path = "dist/analysis-live-" + label;
const { base } = await fixture({ after: (fn) => cleanup.push(fn) }, "live");
try {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  cleanup.push(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(26000);
  page.on("pageerror", (e) => {
    console.error(e.name);
    process.exitCode = 1;
  });
  for (let i = 0; i < runs; i++)
    for (const watch of [false, true]) {
      const model = watch ? "M01" : "V12",
        url = base + (watch ? "/api/watch" : "/api/plan");
      await page.goto(base + (watch ? "/watch" : "/"));
      await page.waitForSelector(
        watch ? "#view[data-time]" : "#stage[data-section]",
      );
      if (
        !(await page
          .locator(watch ? "html[data-watch-online]" : "html[data-deepseek]")
          .count())
      )
        throw Error("Online tutor not configured");
      await page.click(watch ? "#guide" : "#ask");
      const input = page.locator(watch ? "#query" : "#question"),
        question = questions[Number(watch)][i];
      await input.fill(question);
      await page.evaluate((url) => {
        document.addEventListener(
          "submit",
          () => {
            const start = performance.now();
            const times = [],
              lengths = [],
              blocks = [];
            const tasks = new PerformanceObserver((list) => {
              for (const e of list.getEntries())
                blocks.push([
                  Math.round(e.startTime - start),
                  Math.round(e.duration),
                ]);
            });
            tasks.observe({ type: "longtask" });
            let firstChange = null,
              receiving = null,
              prefix = true,
              last = "";
            const read = () =>
              document.querySelector(".atAnswer .aiDraft")?.textContent || "";
            const observer = new MutationObserver(() => {
              const now = Math.round(performance.now() - start);
              if (read()) firstChange ??= now;
              if (
                document
                  .querySelector(".atAnswer .aiState")
                  ?.textContent.includes("接收")
              )
                receiving ??= now;
            });
            observer.observe(document.querySelector(".atAnswer"), {
              childList: true,
              subtree: true,
              characterData: true,
            });
            function measure() {
              const ms = Math.round(performance.now() - start);
              const target = document.querySelector(".atAnswer .aiAnalysis");
              const draft = read();
              if (draft && draft !== last) {
                const el = target.querySelector(".aiDraft");
                const box = el.getBoundingClientRect(),
                  bound = el.closest(".atScroll").getBoundingClientRect();
                if (
                  box.height > 0 &&
                  box.top < bound.bottom &&
                  box.bottom > bound.top
                ) {
                  prefix &&= draft.startsWith(last);
                  times.push(ms);
                  lengths.push(draft.length);
                  last = draft;
                }
              }
              const mode = target?.dataset.mode;
              if (
                mode === "online" ||
                mode === "fallback" ||
                mode === "local" ||
                ms > 23000
              ) {
                observer.disconnect();
                tasks.disconnect();
                const answer = document.getElementById("answer").innerText;
                const resource = performance.getEntriesByName(url).at(-1);
                window.sample = {
                  mode,
                  firstChange,
                  receiving,
                  blocks,
                  firstVisible: times[0] ?? null,
                  lastVisible: times.at(-1) ?? null,
                  paints: times.length,
                  total: ms,
                  prefix: prefix && answer.startsWith(last),
                  times,
                  lengths,
                  answer,
                  networkStart: resource
                    ? Math.round(resource.responseStart - start)
                    : null,
                  networkEnd: resource
                    ? Math.round(resource.responseEnd - start)
                    : null,
                };
              } else requestAnimationFrame(measure);
            }
            requestAnimationFrame(measure);
          },
          { capture: true, once: true },
        );
      }, url);
      const pending = page.waitForResponse(url).catch(() => null);
      await input.press("Enter");
      await page.waitForFunction(() => !!window.sample);
      const result = await page.evaluate(() => window.sample);
      const response = await pending;
      const stats = response && (await observedAI(response).catch(() => null));
      const ndjson = response
        ?.headers()
        ["content-type"]?.includes("application/x-ndjson");
      const events = ndjson
        ? (await response.text()).trim().split("\n").map(JSON.parse)
        : [];
      const h = stats?.headers || {};
      const row = {
        model,
        question,
        ...result,
        deltas: events.filter((e) => e.type === "draft").length,
        status: stats?.status,
        providerStatus: h["x-atom-status"],
        providerMs: h["x-atom-ms"],
        tokens: h["x-atom-tokens"],
        upstream: h["x-atom-model"],
      };
      log.push(row);
      const { times, lengths, ...summary } = row;
      console.log(JSON.stringify(summary));
      await writeFile(path + ".json", JSON.stringify(log, null, 2));
      await page.screenshot({ path: path + "-" + model + "-" + i + ".png" });
      if (result.mode !== "online" || result.paints < 2 || !result.prefix)
        process.exitCode = 1;
    }
} finally {
  console.log(path + ".json");
  for (const fn of cleanup.reverse()) await fn();
}
