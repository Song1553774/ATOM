import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";
import fs from "node:fs";
const dest = process.argv[3] || "dist/conditions";
fs.mkdirSync(dest, { recursive: true });
const b = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
try {
  const issues = [];
  const open = async () => {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1600, height: 900 },
      reducedMotion: "reduce",
    });
    p.on("pageerror", (e) => issues.push(e.message));
    p.setDefaultTimeout(6500);
    await p.goto(
      pathToFileURL(process.argv[2] || "dist/ATOM.html").href + "#case-learn",
    );
    await p.waitForSelector("#gdSample");
    return p;
  };
  const save = async (p, name) => {
    const down = p.waitForEvent("download");
    await p.click("#gdSave");
    const x = await down;
    await x.saveAs(dest + "/" + name);
    return JSON.parse(fs.readFileSync(dest + "/" + name));
  };
  const p = await open();
  await p.click("#gdSample");
  assert.equal(await p.locator(".gdNotebook article").count(), 2);
  assert.match(await p.innerText("#gdFocus0"), /证据/);
  assert.match(await p.innerText("#gdFocus1"), /选点/);
  await p.screenshot({ path: dest + "/teacher.jpg", quality: 96 });
  const data = await save(p, "sample.guide.json");
  assert.equal(data.schema, "ATOM.guide.simulation.1");
  await p.click("#gdFocus0");
  await p.waitForSelector(".gdAnswers button");
  await p.waitForSelector("#gdFocus");
  assert.equal(await p.locator("#gdPick0").count(), 0);
  await p.screenshot({ path: dest + "/reason.jpg", quality: 92 });
  await p.locator(".gdAnswers button").first().click();
  await p.click("#gdTeach");
  await p.waitForSelector("#gdFocus2");
  assert.match(await p.innerText(".gdNotebook"), /最近复练/);
  await p.click("#gdFocus2");
  await p.waitForSelector("#gdPick0");
  assert.match(await p.innerText("#gdFocus"), /选点/);
  await p.click("#gdPick0");
  await p.click("#gdRead");
  await p.locator(".gdAnswers button").first().click();
  await p.click("#gdTeach");
  await p.waitForSelector("#gdAgain3");
  const four = await save(p, "retry.guide.json");
  assert.equal(four.rounds.length, 4);
  assert.ok(
    four.rounds[2].parent === four.rounds[1].id &&
      four.rounds[3].parent === four.rounds[0].id,
  );
  await p.click("#gdSample");
  assert.equal(await p.locator(".gdNotebook b").count(), 0);
  const p2 = await open();
  await p2.setInputFiles("#gdLoad", dest + "/retry.guide.json");
  await p2.waitForSelector("#gdAgain3");
  assert.match(await p2.innerText("#gdErr"), /复核完成/);
  assert.deepEqual(await save(p2, "roundtrip.guide.json"), four);
  await p2.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p2
      .locator(".gdNotebook")
      .evaluate((x) => x.scrollWidth <= x.clientWidth + 1),
  );
  await p2.screenshot({ path: dest + "/teacher-phone.jpg" });
  await p2.click("#gdAgain3");
  await p2.waitForSelector("#gdPick0");
  assert.match(await p2.innerText(".gdLead"), /M01/);
  assert.deepEqual(issues, []);
  console.log(
    "PASS teacher 2 examples, two targeted tasks, isolated reimport 4/4 and cross-machine",
  );
} finally {
  await b.close();
}
