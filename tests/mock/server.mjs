// Runs the stand-in services on local ports for an end-to-end check of the real app.
import http from "node:http";
import { respond } from "./responder.mjs";

const API_PORT = 4010;
const sites = {
  payping: "http://127.0.0.1:4011",
  duedesk: "http://127.0.0.1:4012",
  billbooks: "http://127.0.0.1:4013",
  fakeco: "http://127.0.0.1:4014",
  dead: "http://127.0.0.1:4019",
};

function handler(req, res) {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const host = req.headers.host;
    const result = respond(`http://${host}${req.url}`, { body: body || undefined }, sites);
    if (!result) {
      res.destroy();
      return;
    }
    // Simulate a little latency so progress steps are visible.
    setTimeout(() => {
      res.writeHead(result.status, result.headers);
      res.end(result.body);
    }, req.url.includes("generateContent") ? 600 : 100);
  });
}

for (const port of [API_PORT, 4011, 4012, 4013, 4014]) {
  http.createServer(handler).listen(port, "127.0.0.1");
}
console.log("mock services ready");
