import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const failures = [];
let states = 0;
const b = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
try {
  const p = await b.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  await p.goto(
    pathToFileURL(process.env.ATOM_SWITCH_FILE || "dist/ATOM.html").href +
      "#home",
  );
  for (const key of ["m01", "v12"]) {
    await p.evaluate((k) => (location.hash = k), key);
    await p.waitForSelector("#viewer:not([inert]) > iframe:not([data-warm])", {
      timeout: 35000,
    });
    const f = p.frameLocator("#viewer > iframe");
    await f.locator("#modelNav").waitFor();
    for (const lab of [0, 1]) {
      if (lab) await f.locator(key === "v12" ? "#lab" : "#enterCrown").click();
      for (const width of [
        320, 360, 375, 390, 480, 850, 851, 900, 901, 920, 960, 1000, 1001, 1030,
        1100, 1150, 1151, 1200, 1249, 1250, 1280, 1290, 1291, 1330, 1366, 1440,
      ]) {
        await p.setViewportSize({ width, height: 768 });
        const v = await f.locator("header").evaluate(async (h) => {
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          const pairs = [
            ...document.querySelectorAll(
              "header button,nav button,#startHero,#askHero,#modelNav,header>strong",
            ),
          ]
            .filter(
              (e) =>
                e.offsetWidth &&
                e.checkVisibility({
                  checkOpacity: true,
                  checkVisibilityCSS: true,
                }),
            )
            .map((e) => [
              e.id || e.innerText,
              e.getBoundingClientRect().toJSON(),
              e,
            ]);
          const issues = [];
          if (innerWidth >= 901 && innerHeight >= 580) {
            for (const sel of [
              "header #help",
              "header #ask",
              "header #guide",
            ]) {
              const el = document.querySelector(sel);
              if (el?.offsetWidth && el.offsetHeight < 17)
                issues.push(sel + " collapsed");
            }
            const dial = document.querySelector("footer .readout");
            if (
              dial?.offsetWidth &&
              !document.body.matches(".inLab, .crowning")
            ) {
              const control = document.querySelector("footer output");
              const d = dial.getBoundingClientRect(),
                out = control.getBoundingClientRect();
              if (
                d.right > out.left + 1 ||
                out.left - d.right > 55 ||
                Math.abs(d.top + d.height / 2 - out.top - out.height / 2) > 4
              )
                issues.push("readout misaligned");
            }
          }
          for (let i = 0; i < pairs.length; i++) {
            const [a, r, x] = pairs[i];
            if (
              r.x < -0.5 ||
              r.right > innerWidth + 0.5 ||
              x.clientWidth + 1 < x.scrollWidth
            )
              issues.push(
                a +
                  " off " +
                  [r.x, r.right, x.clientWidth, x.scrollWidth].map(Math.round),
              );
            for (const [b, s, y] of pairs.slice(i + 1)) {
              if (x.contains(y) || y.contains(x)) continue;
              if (
                Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1 &&
                Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1
              )
                issues.push(a + " / " + b);
            }
          }
          return issues;
        });
        states++;
        if (v.length) failures.push({ key, lab, width, issues: v });
      }
    }
    await p.evaluate(() => (location.hash = "home"));
    await p.waitForSelector("#enterLab");
  }
} finally {
  await b.close();
}
assert.deepEqual(failures, []);
console.log("Header, navigation and tools passed", states, "layouts");
