import { readAI } from "./ai-fetch.js";

// Playwright observes the original HTTP response. With streaming, the status
// and usage of the completed model call are only known at the terminal frame.
export async function observedAI(response) {
  const status = response.status();
  const body = status === 204 ? null : await response.body();
  const result = await readAI(
    new Response(body, { status, headers: response.headers() }),
  );
  return {
    status: result.status,
    headers: Object.fromEntries(result.headers),
    data: await result.json().catch(() => null),
  };
}
