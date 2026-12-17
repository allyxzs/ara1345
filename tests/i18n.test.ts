import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { paginaHtml } from "../src/pagina.ts";

const root = new URL("..", import.meta.url);

function dictionaries(): Record<string, Record<string, string>> {
  const m = paginaHtml().match(/<script id="i18n-data" type="application\/json">(.*?)<\/script>/s);
  assert.ok(m, "i18n JSON embedded");
  return JSON.parse(m[1]);
}

test("en/pt/es dictionaries share the exact same key set, all non-empty", () => {
  const d = dictionaries();
  assert.deepEqual(Object.keys(d).sort(), ["en", "es", "pt"]);
  const en = Object.keys(d.en).sort();
  assert.deepEqual(Object.keys(d.pt).sort(), en);
  assert.deepEqual(Object.keys(d.es).sort(), en);
  for (const lang of ["en", "pt", "es"])
    for (const [k, v] of Object.entries(d[lang]))
      assert.ok(typeof v === "string" && v.trim().length > 0, `${lang}.${k} empty`);
});

test("selector, EN default, localStorage, no external resources", () => {
  const html = paginaHtml();
  for (const l of ["en", "pt", "es"]) assert.ok(html.includes(`data-lang="${l}"`));
  assert.ok(html.includes('localStorage.getItem("ara1345-lang") || "en"'));
  assert.ok(html.includes('localStorage.setItem("ara1345-lang"'));
  assert.ok(html.includes('<html lang="en">'));
  assert.ok(!/https?:\/\/(?!127\.0\.0\.1)/.test(html), "no external resources/CDN");
});

test("the 3 READMEs exist and link to each other at the top", () => {
  const files = ["README.md", "README.pt-BR.md", "README.es.md"];
  for (const f of files) assert.ok(existsSync(new URL(f, root)), `${f} missing`);
  for (const f of files) {
    const text = readFileSync(new URL(f, root), "utf-8");
    const head = text.slice(0, 1200);
    for (const other of files)
      if (other !== f) assert.ok(head.includes(other), `${f} must link ${other} at the top`);
    assert.ok(text.includes("assets/demo.gif"), `${f} shows demo.gif`);
    assert.ok(text.includes("127.0.0.1:13450"), `${f} documents the local port`);
  }
});
