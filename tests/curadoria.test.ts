import { test } from "node:test";
import assert from "node:assert/strict";
import { curar, curarEntrada, eraDe, executarDemo, gerarGrafico, pontuacao, ErroCuradoria } from "../src/curadoria.ts";

const item = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Piece ${id}`, year: 1960, genre: "poster",
  rarity: 50, relevance: 50, condition: 50, ...over,
});

test("score weights relevance/rarity/condition/age", () => {
  // 2026-1876=150y -> historical 100; all 100 -> 100
  assert.equal(pontuacao({ id: "X", title: "t", year: 1876, genre: "g", rarity: 100, relevance: 100, condition: 100 }), 100);
  assert.equal(pontuacao({ id: "X", title: "t", year: 2026, genre: "g", rarity: 0, relevance: 0, condition: 0 }), 0);
  const s = pontuacao({ id: "X", title: "t", year: 2026, genre: "g", rarity: 0, relevance: 100, condition: 0 });
  assert.equal(s, 35);
});

test("era bands", () => {
  assert.equal(eraDe(1911), "classic");
  assert.equal(eraDe(1962), "modern");
  assert.equal(eraDe(2004), "contemporary");
});

test("selection respects slots and genre diversity first", () => {
  const items = [
    item("A", { relevance: 100, rarity: 100, condition: 100 }),
    item("B", { relevance: 99, rarity: 99, condition: 99 }),
    item("C", { relevance: 98, rarity: 98, condition: 98 }),
    item("D", { genre: "costume", relevance: 60, rarity: 60, condition: 60 }),
  ];
  const r = curar(items, 3);
  const selected = r.items.filter((i) => i.label === "selected").map((i) => i.id);
  // C is third poster: diversity pass takes D instead
  assert.deepEqual(selected.sort(), ["A", "B", "D"]);
  assert.equal(r.summary.selected, 3);
  assert.equal(r.summary.reserve, 1);
});

test("selection fills from reserve when genres run out", () => {
  const r = curar([item("A"), item("B"), item("C")], 3);
  assert.equal(r.summary.selected, 3);
});

test("slots clamped to item count, invalid slots rejected", () => {
  assert.equal(curar([item("A")], 99).slots, 1);
  assert.throws(() => curar([item("A")], 0), ErroCuradoria);
});

test("validation: duplicates, ranges, missing fields", () => {
  assert.throws(() => curar([item("A"), item("A")]), /duplicate/);
  assert.throws(() => curar([item("A", { rarity: 101 })]), /rarity/);
  assert.throws(() => curar([item("A", { year: 1400 })]), /year/);
  assert.throws(() => curar([item("A", { genre: "" })]), /genre/);
  assert.throws(() => curar([]), ErroCuradoria);
  assert.throws(() => curarEntrada(42), ErroCuradoria);
});

test("bare array and wrapped input agree", () => {
  const items = [item("A"), item("B", { genre: "script" })];
  assert.deepEqual(curarEntrada(items).summary, curarEntrada({ items }).summary);
});

test("demo is deterministic with 8 items, 5 selected", () => {
  const a = executarDemo(), b = executarDemo();
  assert.deepEqual(a, b);
  assert.equal(a.summary.count, 8);
  assert.equal(a.summary.selected, 5);
  assert.equal(a.referenceDate, "2026-12-17");
  assert.ok(Number(a.summary.meanSelectedScore) >= Number(a.summary.meanScore));
});

test("chart is deterministic SVG with scores", () => {
  const svg = gerarGrafico();
  assert.equal(svg, gerarGrafico());
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("Theatre Curator"));
});
