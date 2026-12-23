import { Resolver } from "node:dns/promises";
import { networkInterfaces } from "node:os";
import { isIPv4 } from "node:net";
import { Agent } from "undici";

// Explicit local override only. Keep the original URL for SNI, HTTP Host and certificate checks.
export function routeFor(endpoint, env, interfaces) {
  const name = env.ATOM_DASHSCOPE_INTERFACE;
  if (!name || new URL(endpoint).origin !== "https://dashscope.aliyuncs.com")
    return null;
  const servers = (env.ATOM_DASHSCOPE_DNS || "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(isIPv4);
  const local = interfaces[name]?.find(
    (a) => a.family === "IPv4" && !a.internal,
  );
  return local && servers.length
    ? { localAddress: local.address, servers }
    : null;
}
export function connectionOptions(
  { localAddress, servers },
  resolver = new Resolver({ timeout: 1600, tries: 2 }),
) {
  resolver.setLocalAddress(localAddress);
  resolver.setServers(servers);
  return {
    localAddress,
    connect: {
      family: 4,
      timeout: 6500,
      lookup(host, options, callback) {
        resolver.resolve4(host).then((ips) => {
          const ip = ips.find((x) => isIPv4(x) && !/^198\.(18|19)\./.test(x));
          if (!ip)
            return callback(new Error("No routable DashScope DNS result"));
          if (options.all) callback(null, [{ address: ip, family: 4 }]);
          else callback(null, ip, 4);
        }, callback);
      },
    },
  };
}
export function makeModelFetch(
  send = globalThis.fetch,
  environment = () => process.env,
  interfaces = networkInterfaces,
) {
  let agent, signature;
  return async function modelFetch(endpoint, init) {
    const env = environment();
    const route =
      env.ATOM_DASHSCOPE_INTERFACE && routeFor(endpoint, env, interfaces());
    if (!route) return send(endpoint, init);
    const next = JSON.stringify(route);
    if (signature !== next) {
      const previous = agent;
      agent = new Agent(connectionOptions(route));
      signature = next;
      previous?.close().catch(() => {});
    }
    return send(endpoint, { ...init, dispatcher: agent, redirect: "error" });
  };
}
export const modelFetch = makeModelFetch();
