import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function fixture(t, online = true, respond) {
  const dir = await mkdtemp(join(tmpdir(), "atom-test-"));
  const calls = [];
  const fake = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    calls.push(body);
    if (respond) return respond(body,res);
    const { lab: lesson, experiments } = JSON.parse(
      body.messages.at(-1).content,
    );
    const response = experiments
      ? { index: 0, hint: "对照缺口两侧的有效脉冲。" }
      : lesson
        ? {
            version: 2,
            goal: "motion",
            n: 7,
            hypothesis: "motion_stops",
            observations: ["combustion_marker", "piston_height"],
            move: "design",
            questionFocus: "evidence_of_combustion",
          }
        : { answer: "测试讲解", action: "none" };
    res.end(
      JSON.stringify({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify(response),
            },
          },
        ],
      }),
    );
  });
  fake.listen(0, "127.0.0.1");
  await once(fake, "listening");
  let child, base;
  async function stop() {
    if (child && child.exitCode === null && !child.signalCode) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  }
  t.after(async () => {
    await stop();
    fake.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  async function restart() {
    await stop();
    const reserve = createServer();
    reserve.listen(base ? Number(new URL(base).port) : 0, "127.0.0.1");
    await once(reserve, "listening");
    const port = String(reserve.address().port);
    await new Promise((resolve) => reserve.close(resolve));
    child = spawn(process.execPath, ["assistant-server.js"], {
      env: {
        ...process.env,
        ATOM_DATA_DIR: dir,
        ATOM_PORT: port,
        ...(online === "live" && process.argv.includes("--live")
          ? {}
          : {
              DEEPSEEK_API_KEY: online ? "test-only" : "",
              DEEPSEEK_API_URL: "http://127.0.0.1:" + fake.address().port,
            }),
        ATOM_LESSON_ONLINE: "1",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    base = await new Promise((resolve, reject) => {
      child.on("exit", () => reject(Error("server exited")));
      child.stdout.on("data", (buf) => {
        let url = String(buf).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
        if (url) resolve(url);
      });
    });
  }
  await restart();
  async function api(path, body, cookie = "", headers = {}) {
    return fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        origin: base,
        cookie,
        "content-type": "application/json",
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  return { base, api, calls, restart };
}
