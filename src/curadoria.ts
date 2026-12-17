// curadoria.ts — core of ARA 1345 Theatre Curator (Curador de Teatro).
// Scores theatre collection items and selects a genre-diverse exhibition
// set with context per piece. Pure functions, zero dependencies.

export class ErroCuradoria extends Error {}

export interface ItemAcervo {
  id: string;
  title: string;
  year: number;
  genre: string;
  rarity: number;
  relevance: number;
  condition: number;
}

export interface ItemAvaliado extends ItemAcervo {
  score: number;
  label: "selected" | "reserve";
  era: "classic" | "modern" | "contemporary";
  detail: string;
  titleOut: string;
}

export interface Resultado {
  agente: string;
  referenceDate: string;
  slots: number;
  items: Array<Record<string, unknown>>;
  summary: Record<string, unknown>;
}

const REFERENCE_YEAR = 2026;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function eraDe(year: number): "classic" | "modern" | "contemporary" {
  if (year < 1946) return "classic";
  if (year < 1990) return "modern";
  return "contemporary";
}

/** Curatorial score 0–100: relevance 35, rarity 25, condition 20, age 20. */
export function pontuacao(item: ItemAcervo): number {
  const age = clamp(REFERENCE_YEAR - item.year, 0, 150);
  const historical = (age / 150) * 100;
  return round2(
    0.35 * item.relevance + 0.25 * item.rarity +
    0.2 * item.condition + 0.2 * historical,
  );
}

function num(v: unknown, field: string, id: string): number {
  if (typeof v !== "number" || !Number.isFinite(v))
    throw new ErroCuradoria(`item ${id}: ${field} must be a number`);
  return v;
}

export function validarItens(raw: unknown): ItemAcervo[] {
  if (!Array.isArray(raw) || raw.length === 0)
    throw new ErroCuradoria("items must be a non-empty array");
  const seen = new Set<string>();
  return raw.map((entry, i) => {
    if (typeof entry !== "object" || entry === null)
      throw new ErroCuradoria(`items[${i}] must be an object`);
    const e = entry as Record<string, unknown>;
    const id = typeof e.id === "string" && e.id.trim() ? e.id.trim() : "";
    if (!id) throw new ErroCuradoria(`items[${i}]: id is required`);
    if (seen.has(id)) throw new ErroCuradoria(`duplicate id: ${id}`);
    seen.add(id);
    const title = typeof e.title === "string" && e.title.trim() ? e.title.trim() : "";
    if (!title) throw new ErroCuradoria(`item ${id}: title is required`);
    const genre = typeof e.genre === "string" && e.genre.trim() ? e.genre.trim() : "";
    if (!genre) throw new ErroCuradoria(`item ${id}: genre is required`);
    const year = num(e.year, "year", id);
    if (!Number.isInteger(year) || year < 1500 || year > REFERENCE_YEAR)
      throw new ErroCuradoria(`item ${id}: year must be an integer 1500..${REFERENCE_YEAR}`);
    const item: ItemAcervo = {
      id, title, genre, year,
      rarity: num(e.rarity, "rarity", id),
      relevance: num(e.relevance, "relevance", id),
      condition: num(e.condition, "condition", id),
    };
    for (const f of ["rarity", "relevance", "condition"] as const) {
      if (item[f] < 0 || item[f] > 100)
        throw new ErroCuradoria(`item ${id}: ${f} must be 0..100`);
    }
    return item;
  });
}

/**
 * Select up to `slots` pieces: greedy by score with at most two pieces
 * per genre in the first pass, then fill remaining slots from the reserve
 * in score order. Output order: selected first (score desc), then reserve.
 */
export function curar(rawItems: unknown, rawSlots?: unknown): Resultado {
  const items = validarItens(rawItems);
  let slots = rawSlots === undefined ? Math.min(5, items.length) : Number(rawSlots);
  if (!Number.isInteger(slots) || slots < 1)
    throw new ErroCuradoria("slots must be a positive integer");
  slots = Math.min(slots, items.length);

  const scored = items
    .map((item) => ({ item, score: pontuacao(item) }))
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));

  const chosen = new Set<string>();
  const perGenre = new Map<string, number>();
  for (const { item } of scored) {
    if (chosen.size >= slots) break;
    const n = perGenre.get(item.genre) ?? 0;
    if (n >= 2) continue;
    chosen.add(item.id);
    perGenre.set(item.genre, n + 1);
  }
  for (const { item } of scored) {
    if (chosen.size >= slots) break;
    chosen.add(item.id);
  }

  const evaluated: ItemAvaliado[] = scored.map(({ item, score }) => {
    const label = chosen.has(item.id) ? "selected" as const : "reserve" as const;
    const era = eraDe(item.year);
    return {
      ...item, score, label, era, titleOut: item.title,
      detail: `${item.genre} · ${item.year} · ${era} · rarity ${item.rarity} · relevance ${item.relevance} · condition ${item.condition}` +
        (label === "selected" ? " · in the exhibition set" : " · held in reserve"),
    };
  });
  const ordered = [
    ...evaluated.filter((i) => i.label === "selected"),
    ...evaluated.filter((i) => i.label === "reserve"),
  ];
  const selected = ordered.filter((i) => i.label === "selected");
  const years = items.map((i) => i.year);
  const mean = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0) / xs.length);
  const oldest = [...items].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id))[0];

  return {
    agente: "ara1345",
    referenceDate: "2026-12-17",
    slots,
    items: ordered.map((i) => ({
      id: i.id, title: i.title, year: i.year, genre: i.genre,
      rarity: i.rarity, relevance: i.relevance, condition: i.condition,
      score: i.score, label: i.label, era: i.era, detail: i.detail,
    })),
    summary: {
      count: items.length,
      selected: selected.length,
      reserve: items.length - selected.length,
      genres: [...new Set(items.map((i) => i.genre))].sort(),
      genresSelected: [...new Set(selected.map((i) => i.genre))].sort(),
      meanScore: mean(evaluated.map((i) => i.score)),
      meanSelectedScore: mean(selected.map((i) => i.score)),
      topId: scored[0].item.id,
      topTitle: scored[0].item.title,
      oldestId: oldest.id,
      oldestYear: oldest.year,
      yearSpan: Math.max(...years) - Math.min(...years),
    },
  };
}

export function curarEntrada(input: unknown): Resultado {
  if (Array.isArray(input)) return curar(input);
  if (typeof input === "object" && input !== null) {
    const o = input as Record<string, unknown>;
    return curar(o.items, o.slots);
  }
  throw new ErroCuradoria("input must be an array or {items:[...],slots:n}");
}

export const DEMO_ITEMS: ItemAcervo[] = [
  { id: "P1", title: "Hand-painted poster, 1962 revival", year: 1962, genre: "poster", rarity: 88, relevance: 92, condition: 64 },
  { id: "C1", title: "Velvet cape, touring company", year: 1948, genre: "costume", rarity: 95, relevance: 85, condition: 52 },
  { id: "S1", title: "Annotated prompt book", year: 1975, genre: "script", rarity: 70, relevance: 96, condition: 78 },
  { id: "M1", title: "Marionette, cedar wood", year: 1931, genre: "puppet", rarity: 90, relevance: 80, condition: 58 },
  { id: "P2", title: "Silkscreen poster, street theatre", year: 1983, genre: "poster", rarity: 60, relevance: 74, condition: 90 },
  { id: "F1", title: "Stage photograph, silver print", year: 1957, genre: "photo", rarity: 76, relevance: 82, condition: 70 },
  { id: "C2", title: "Paper-mâché mask", year: 2004, genre: "costume", rarity: 45, relevance: 66, condition: 95 },
  { id: "S2", title: "Playbill, opening night 1911", year: 1911, genre: "script", rarity: 97, relevance: 78, condition: 40 },
];

export function executarDemo(): Resultado {
  return curar(DEMO_ITEMS, 5);
}

export function relatorio(r: Resultado, lang = "en"): string {
  const titles: Record<string, string> = {
    en: "ARA 1345 Theatre Curator — demo (fictional collection) (2026-12-17)",
    pt: "ARA 1345 Curador de Teatro — demo (acervo fictício) (2026-12-17)",
    es: "ARA 1345 Curador de Teatro — demo (colección ficticia) (2026-12-17)",
  };
  const s = r.summary;
  const lines = [
    titles[lang] ?? titles.en,
    `Items: ${s.count} · Selected: ${s.selected}/${r.slots} · Genres: ${(s.genres as string[]).join(", ")}`,
    `Mean score: ${s.meanScore} · Mean selected: ${s.meanSelectedScore} · Span: ${s.yearSpan} years (oldest ${s.oldestId}, ${s.oldestYear})`,
    "",
  ];
  for (const i of r.items) {
    lines.push(`  ${String(i.id).padEnd(4)} ${String(i.title).padEnd(38)} score ${String(i.score).padStart(6)}  ${i.label}  ${i.genre} ${i.year} ${i.era}`);
  }
  lines.push("", `Top piece: ${s.topId} — ${s.topTitle}`);
  return lines.join("\n") + "\n";
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Deterministic SVG bar chart of the demo scores. */
export function gerarGrafico(): string {
  const r = executarDemo();
  const items = [...r.items].sort((a, b) => Number(b.score) - Number(a.score));
  const rowH = 34, top = 64, width = 860;
  const height = top + items.length * rowH + 28;
  const rows = items.map((i, idx) => {
    const y = top + idx * rowH;
    const bw = Math.round((Number(i.score) / 100) * 420);
    const fill = i.label === "selected" ? "#c084fc" : "#5b4a73";
    return `<text x="24" y="${y + 16}" fill="#e9e2f5" font-size="14">${esc(String(i.title))}</text>` +
      `<rect x="380" y="${y}" width="${bw}" height="18" rx="9" fill="${fill}"/>` +
      `<text x="${392 + bw}" y="${y + 15}" fill="#f5c542" font-size="14" font-weight="bold">${Number(i.score).toFixed(2)}</text>`;
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="ARA 1345 curatorial scores">\n` +
    `<rect width="${width}" height="${height}" rx="18" fill="#170a24"/>\n` +
    `<text x="24" y="38" fill="#f4f1ea" font-size="22" font-weight="bold">ARA 1345 · Theatre Curator — curatorial score (demo)</text>\n` +
    rows + "\n</svg>\n";
}
