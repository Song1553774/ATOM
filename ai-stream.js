import { createParser } from "eventsource-parser";
import { JSONParser } from "@streamparser/json";

// Key order is not guaranteed. Preview only the top-level explanation in a
// tutor response, never a nested field, a selection, or a tool argument.
const tutorFields = new Set([
  "answer",
  "tool",
  "next",
  "topic",
  "lesson",
  "contrast",
  "a",
  "b",
  "action",
  "steps",
]);
function preview(draft) {
  const parser = new JSONParser({
    paths: ["$.answer"],
    emitPartialTokens: true,
    emitPartialValues: true,
  });
  let shown = "";
  parser.onValue = ({ value, parent }) => {
    if (
      typeof value !== "string" ||
      Object.keys(parent).some((k) => !tutorFields.has(k))
    )
      return;
    const text = value.replace(/[\ud800-\udbff]$/, "");
    if (
      text.length > shown.length &&
      text.length <= 900 &&
      text.startsWith(shown)
    ) {
      shown = text;
      draft(text);
    }
  };
  return (part) => {
    // Let the parser emit the text before an incomplete JSON escape.
    const split = part.search(/\\(?:u[\da-fA-F]{0,3})?$/);
    if (split > 0) parser.write(part.slice(0, split));
    parser.write(split > 0 ? part.slice(split) : part);
  };
}

export async function readCompletion(body, draft) {
  let content = "",
    model,
    usage,
    finished = false,
    done = false;
  const append = draft && preview(draft);
  const parser = createParser({
    maxBufferSize: 65536,
    onError(error) {
      throw error;
    },
    onEvent({ data }) {
      if (done) throw Error("Unexpected event after completion");
      if (data === "[DONE]") {
        done = true;
        return;
      }
      const frame = JSON.parse(data);
      if (!Array.isArray(frame.choices) || frame.choices.length > 1)
        throw Error("Invalid completion");
      model = frame.model || model;
      usage = frame.usage || usage;
      const choice = frame.choices[0];
      if (!choice) return;
      if (finished || (choice.finish_reason && choice.finish_reason !== "stop"))
        throw Error("Interrupted completion");
      const part = choice.delta?.content;
      if (part != null && typeof part !== "string")
        throw Error("Invalid delta");
      if (part) {
        content += part;
        if (content.length > 32768) throw Error("Completion too large");
        append?.(part);
      }
      finished = choice.finish_reason === "stop";
    },
  });
  for await (const chunk of body.pipeThrough(
    new TextDecoderStream("utf-8", { fatal: true }),
  )) {
    parser.feed(chunk);
    if (done) break;
  }
  if (!done || !finished || !content) throw Error("Incomplete stream");
  return {
    model,
    usage,
    choices: [{ finish_reason: "stop", message: { content } }],
  };
}

// Existing route validators still own the only terminal result. With legacy
// clients or a JSON-only provider we preserve the original HTTP contract.
export function responseChannel(req, res, transport) {
  const streaming = req.headers.accept?.includes("application/x-ndjson");
  const headers = {};
  let previewAllowed = ["/api/plan", "/api/watch"].includes(req.url);
  const closed = new AbortController();
  res.once("close", () => {
    if (!res.writableEnded) closed.abort();
  });
  const write = (frame) => {
    if (res.destroyed) throw Error("Client disconnected");
    res.write(JSON.stringify(frame) + "\n");
  };
  return {
    allowPreview() {
      previewAllowed = true;
    },
    setHeader(name, value) {
      if (res.headersSent) headers[name] = value;
      else res.setHeader(name, value);
    },
    fail(status) {
      if (res.destroyed || res.writableEnded) return;
      if (res.headersSent) write({ type: "error", status, headers });
      else res.writeHead(status);
      res.end();
    },
    finish(data) {
      if (res.destroyed) return;
      if (!res.headersSent) return res.end(JSON.stringify(data));
      if (data == null) return this.fail(502);
      write({ type: "result", data, headers });
      res.end();
    },
    send: !streaming
      ? transport
      : async (url, options) => {
          const payload = JSON.parse(options.body);
          const upstream = await transport(url, {
            ...options,
            signal: AbortSignal.any([options.signal, closed.signal]),
            body: JSON.stringify({
              ...payload,
              stream: true,
              stream_options: { include_usage: true },
            }),
          });
          if (
            !upstream.ok ||
            !upstream.headers
              ?.get("Content-Type")
              ?.includes("text/event-stream")
          )
            return upstream;
          res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
          res.setHeader("Cache-Control", "no-store, no-transform");
          res.setHeader("X-Accel-Buffering", "no");
          write({ type: "receiving" });
          const json = await readCompletion(
            upstream.body,
            previewAllowed ? (text) => write({ type: "draft", text }) : null,
          );
          write({ type: "validating" });
          return Response.json(json);
        },
  };
}
