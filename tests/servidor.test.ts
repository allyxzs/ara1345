import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { criarServidor } from "../src/servidor.ts";

let server: Server;
let base = "";

before(async () => {
  server = criarServidor();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});
after(() => server.close());

test("health contract", async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, agente: "ara1345", porta: 13450 });
});

test("demo endpoint returns scored items", async () => {
  const r = await fetch(`${base}/api/demo`);
  const data = await r.json() as { items: unknown[]; summary: { count: number } };
  assert.equal(data.summary.count, 8);
  assert.equal(data.items.length, 8);
});

test("POST /api/curate selects, invalid body is 400", async () => {
  const ok = await fetch(`${base}/api/curate`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ slots: 1, items: [
      { id: "A", title: "Poster", year: 1960, genre: "poster", rarity: 80, relevance: 90, condition: 70 },
    ] }),
  });
  assert.equal(ok.status, 200);
  const bad = await fetch(`${base}/api/curate`, {
    method: "POST", headers: { "content-type": "application/json" }, body: "{nope",
  });
  assert.equal(bad.status, 400);
  const missing = await fetch(`${base}/api/nope`);
  assert.equal(missing.status, 404);
});

test("page is served as HTML", async () => {
  const r = await fetch(`${base}/`);
  assert.match(r.headers.get("content-type") ?? "", /text\/html/);
  assert.ok((await r.text()).includes("ARA 1345"));
});
