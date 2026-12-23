// Loaded into the test server on port 3151: every server outside this computer is unreachable, like a full outage.
const real = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const host = new URL(typeof input === "string" || input instanceof URL ? input : input.url).hostname;
  if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) return real(input, init);
  console.log(`[blocked] ${host}`);
  return Promise.reject(new TypeError("fetch failed"));
};
