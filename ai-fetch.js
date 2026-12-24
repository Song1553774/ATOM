export async function requestAI(url, options, trace, send = fetch) {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/x-ndjson, application/json");
  trace?.stage("connecting");
  const response = await send(url, { ...options, headers });
  return readAI(response, trace);
}

export async function readAI(response, trace) {
  if (
    !response.ok ||
    !response.headers?.get("Content-Type")?.includes("application/x-ndjson")
  )
    return response;

  const reader = response.body
    .pipeThrough(new TextDecoderStream("utf-8", { fatal: true }))
    .getReader();
  let buffer = "",
    terminal;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        if (!terminal || buffer.trim()) throw Error("Incomplete AI response");
        return terminal;
      }
      buffer += value;
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (!line.trim()) continue;
        if (terminal) throw Error("Event after terminal result");
        const frame = JSON.parse(line);
        switch (frame.type) {
          case "receiving":
          case "validating":
            trace?.stage(frame.type);
            break;
          case "draft":
            if (typeof frame.text === "string" && frame.text.length <= 900)
              trace?.draft(frame.text);
            break;
          case "result":
            terminal = Response.json(frame.data, { headers: frame.headers });
            break;
          case "error":
            terminal = new Response(null, {
              status: frame.status >= 400 ? frame.status : 502,
              headers: frame.headers,
            });
            break;
          default:
            throw Error("Unknown AI event");
        }
      }
      if (buffer.length > 65536) throw Error("Invalid AI frame");
    }
  } catch (error) {
    reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
