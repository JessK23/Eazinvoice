import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root = path.resolve("apps/web");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer(async (req, res) => { const relative = new URL(req.url, "http://localhost").pathname.replace(/^\/+/, ""); const target = path.resolve(root, relative || "company-kyc-preview.html"); if (!target.startsWith(`${root}${path.sep}`)) { res.writeHead(403); res.end(); return; } try { const body = await fs.readFile(target); res.writeHead(200, { "content-type": mime[path.extname(target)] || "application/octet-stream", "cache-control": "no-store" }); res.end(body); } catch { res.writeHead(404); res.end("Not found"); } });
server.listen(4173, "127.0.0.1", () => console.log("KYC preview: http://127.0.0.1:4173/company-kyc-preview.html"));
