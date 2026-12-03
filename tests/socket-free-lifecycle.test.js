import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";

function requestDouble(body) {
  const request = new EventEmitter();
  request.method = "POST";
  request.url = "/probe";
  request.headers = { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) };
  request.socket = { remoteAddress: "127.0.0.1" };
  return { request, deliver() { request.emit("data", Buffer.from(body)); request.emit("end"); } };
}

function responseDouble() {
  const response = new EventEmitter();
  const chunks = [];
  response.statusCode = 200;
  response.headersSent = false;
  response.setHeader = () => {};
  response.writeHead = (status) => { response.statusCode = status; response.headersSent = true; };
  response.write = (chunk) => { chunks.push(Buffer.from(chunk)); response.headersSent = true; };
  response.end = (chunk = "") => { if (chunk) chunks.push(Buffer.from(chunk)); response.headersSent = true; response.emit("finish"); response.emit("close"); };
  response.body = () => Buffer.concat(chunks).toString("utf8");
  return response;
}

test("socket-free request and response lifecycle completes with bounded checkpoints", async () => {
  const checkpoints = [];
  const body = JSON.stringify({ ok: true });
  const { request, deliver } = requestDouble(body);
  const response = responseDouble();
  const completion = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`lifecycle timeout after ${checkpoints.at(-1) || "none"}`)), 1000);
    response.once("finish", () => { checkpoints.push("response-finish"); clearTimeout(timer); resolve(); });
    request.on("data", (chunk) => { checkpoints.push(`request-data:${chunk.length}`); });
    request.once("end", () => {
      checkpoints.push("request-end");
      const parsed = JSON.parse(body);
      response.writeHead(200, { "content-type": "application/json" });
      checkpoints.push("response-headers");
      response.end(JSON.stringify({ received: parsed.ok }));
      checkpoints.push("response-end");
    });
  });
  checkpoints.push("harness-constructed");
  deliver();
  checkpoints.push("request-delivered");
  await completion;
  assert.deepEqual(JSON.parse(response.body()), { received: true });
  assert.ok(checkpoints.includes("request-end"));
  assert.ok(checkpoints.includes("response-finish"));
});
