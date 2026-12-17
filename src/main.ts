// main.ts — CLI of ARA 1345 Theatre Curator (Curador de Teatro).
//   bin/ara1345 demo [--json] [--lang en|pt|es]
//   bin/ara1345 curate exemplo/acervo.json [--json] [--lang en|pt|es]
//   bin/ara1345 grafico [file.svg]
//   bin/ara1345 serve [--porta 13450]
//   bin/ara1345 --version
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { curarEntrada, executarDemo, gerarGrafico, relatorio, ErroCuradoria } from "./curadoria.ts";
import { servir, PORTA_PADRAO, VERSAO } from "./servidor.ts";

const AJUDA = `ARA 1345 · Theatre Curator ${VERSAO}
Raise the curtain on your theatre collection — local and private.

Scores collection items (relevance, rarity, condition, historical depth),
selects a genre-diverse exhibition set and contextualizes every piece.
It appraises nothing by itself: the numbers are yours.

Usage:
  ./bin/ara1345 demo                          offline demo (fictional collection)
  ./bin/ara1345 demo --json                   the same demo as JSON
  ./bin/ara1345 curate exemplo/acervo.json    curate items from a JSON file
  ./bin/ara1345 grafico                       print assets/grafico.svg
  ./bin/ara1345 serve                         page at http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara1345 --version                     version
  Options: --lang en|pt|es (report title), --json

Input JSON: {"items":[...],"slots":5} or a bare array. Each item:
  id, title, year (1500-2026), genre, rarity/relevance/condition (0-100).
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

export function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  const lang = opcao(rest, "--lang") ?? "en";
  try {
    if (cmd === "--version" || cmd === "-v" || cmd === "version") {
      console.log(`ara1345 ${VERSAO}`);
    } else if (cmd === undefined || cmd === "help" || cmd === "--help" || cmd === "-h") {
      console.log(AJUDA);
    } else if (cmd === "demo") {
      const demo = executarDemo();
      console.log(rest.includes("--json") ? JSON.stringify(demo, null, 2) : relatorio(demo, lang).trimEnd());
    } else if (cmd === "curate" || cmd === "curar") {
      const file = rest.find((a) => !a.startsWith("--") && a !== lang);
      if (!file) throw new ErroCuradoria("usage: ara1345 curate <items.json> [--json]");
      let parsed: unknown;
      try { parsed = JSON.parse(readFileSync(file, "utf-8")); }
      catch (e) { throw new ErroCuradoria(`could not read JSON from ${file}: ${(e as Error).message}`); }
      const r = curarEntrada(parsed);
      console.log(rest.includes("--json") ? JSON.stringify(r, null, 2) : relatorio(r, lang).trimEnd());
    } else if (cmd === "grafico") {
      const svg = gerarGrafico();
      const file = rest.find((a) => !a.startsWith("--"));
      if (file) { writeFileSync(file, svg); console.log(`wrote ${file}`); }
      else process.stdout.write(svg);
    } else if (cmd === "serve") {
      const porta = Number(opcao(rest, "--porta") ?? opcao(rest, "--port") ?? PORTA_PADRAO);
      if (!Number.isInteger(porta) || porta < 1 || porta > 65535)
        throw new ErroCuradoria("--porta must be an integer 1..65535");
      servir(porta);
    } else {
      console.error(`unknown command: ${cmd}\n\n${AJUDA}`);
      return 2;
    }
    return 0;
  } catch (e) {
    console.error(`error: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
