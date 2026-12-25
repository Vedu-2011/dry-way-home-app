// Stands where the host's front door stands in production: it drops the visitor's own copy of the address headers and
// writes the real one. Each port given is one visitor. Usage: node tests/local/front.mjs <site port> <port> [port]
import http from "node:http";

const [site, ...doors] = process.argv.slice(2).map(Number);
const OURS = ["x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip"];
doors.forEach((port, i) => {
  const visitor = `198.51.100.${i + 1}`;
  http.createServer((req, res) => {
    const headers = { ...req.headers };
    for (const name of OURS) headers[name] = visitor;
    const onward = http.request({ host: "127.0.0.1", port: site, method: req.method, path: req.url, headers }, (back) => {
      res.writeHead(back.statusCode, back.headers);
      back.pipe(res);
    });
    onward.on("error", () => res.headersSent ? res.destroy() : res.writeHead(502).end());
    req.pipe(onward);
    res.on("close", () => onward.destroy());
  }).listen(port, "127.0.0.1", () => console.log(`visitor ${visitor} on http://127.0.0.1:${port}`));
});
