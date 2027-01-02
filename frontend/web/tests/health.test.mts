import { strict as assert } from "node:assert";
import test from "node:test";
import { checkApi } from "../lib/health.ts";

const valid = { code: "OK", message: "API is running", request_id: crypto.randomUUID() };

test("requests only the loopback endpoint, without forwarding any headers", async () => {
  const ok = await checkApi("8050", async (url, options) => {
    assert.equal(url, "http://127.0.0.1:8050/api/v1/health");
    assert.equal(options?.redirect, "error");
    assert.equal(options?.cache, "no-store");
    assert.equal(options?.headers, undefined);
    assert.ok(options?.signal instanceof AbortSignal);
    return Response.json(valid);
  });
  assert.equal(ok, true);
});

test("rejects invalid ports before calling fetch", async () => {
  let calls = 0;
  for (const port of ["", "0", "-1", "65536", "80/path", "80@example.invalid"]) {
    assert.equal(await checkApi(port, async () => {
      calls++;
      return Response.json(valid);
    }), false);
  }
  assert.equal(calls, 0);
});

test("rejects malformed JSON, extra fields and other contracts", async () => {
  for (const response of [
    new Response("invalid", { headers: { "Content-Type": "application/json" } }),
    new Response(JSON.stringify(valid)),
    Response.json({ ...valid, request_id: "bad" }),
    Response.json({ ...valid, message: "wrong" }),
    Response.json({ ...valid, code: "ERROR" }),
    Response.json({ ...valid, detail: "internal" }),
    Response.json(valid, { status: 503 }),
  ]) {
    assert.equal(await checkApi("8080", async () => response), false);
  }
});

test("maps connection failures and timeouts to unavailable", async () => {
  for (const failure of [new TypeError("offline"), new DOMException("timeout", "TimeoutError")]) {
    assert.equal(await checkApi("8080", async () => { throw failure; }), false);
  }
});
