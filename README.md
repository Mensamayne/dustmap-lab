# Dustmap Lab — lab, tortury i poligon

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node ≥ 20](https://img.shields.io/badge/node-%E2%89%A520-brightgreen.svg)

> **EN:** Black-box test bench for [Dustmap](https://github.com/Mensamayne/dustmap). It drives Dustmap only through its CLI (`--json`) and MCP server, like an outside user or an AI agent would: 14 seeded scenarios with written ground truth, 20 torture cases that try to break the tool, and a proving ground on real repos. One hard rule is checked on every call: Dustmap must not change a single file of the repo it scans.

Miejsce do męczenia [Dustmapa](https://github.com/Mensamayne/dustmap) z zewnątrz. Lab nie importuje niczego z wnętrza Dustmapa: woła go tylko przez wiersz poleceń (`--json`) i serwer MCP (stdio) — tak jak obcy użytkownik albo agent AI. Dzięki temu sprawdza to, co naprawdę dostaje świat.

**Jedna żelazna zasada sprawdzana przy każdym wywołaniu:** Dustmap nie może zmienić ani jednego pliku skanowanego repo. Przed i po każdym skanie, komendzie i sesji MCP robimy odcisk wszystkich plików + `git status` + HEAD. Różnica = porażka.

## Trzy tryby

| Komenda | Co robi | Ile trwa |
|---------|---------|----------|
| `npm run lab` | 10 scenariuszy z podłożonym kurzem i spisaną prawdą: co musi być znalezione, w jakie pułapki nie wolno wpaść | ~1,5 min |
| `npm run tortury` | 20 prób wywrócenia narzędzia: puste repo, brak HEAD, emoji i spacje w ścieżkach, 4000 plików, binarka udająca `.ts`, pętla dowiązań, dwa skany naraz, uszkodzony raport, złe wywołania MCP | ~2 min |
| `npm run poligon` | Prawdziwe repo z `poligon/targets.json`: klon → `dustmap init` → skan → drugi skan (cache) → skan zmian → MCP | zależy od repo |
| `npm run selftest` | Czy sam lab nie zalicza „na pusto” (podłożone wady muszą dać czerwone) | sekundy |

Opcje: `node run-lab.mjs 03 07` (tylko wybrane), `node run-poligon.mjs dustmap`, `node run-poligon.mjs --ciezkie` (z ciężkimi celami), `node run-poligon.mjs --semantic` (z wolnym porównaniem „po sensie”).

## Jak czytać wynik

- ✅ zgodnie z oczekiwaniem
- ❌ porażka — nowy błąd albo regresja; proces kończy się kodem 1
- 🟡 znany błąd albo luka, oznaczona ID z kolejki Dustmapa (np. `BUG-08`, `EMB …`) — nie psuje wyniku
- 🟢 znany błąd **już nie występuje** — sprawdź i zdejmij oznaczenie `knownBug` w scenariuszu

Tabele: `results/LAB.md`, `results/TORTURY.md` (w gicie — historia pokazuje postęp). Wyniki poligonu (`results/POLIGON.md`, arkusze do ręcznej oceny `results/poligon/<repo>-do-oceny.md`) i surowe dane (`results/raw/`) zostają lokalnie, bo dotyczą Twoich własnych repo.

## Gdzie co jest

```
lab.config.json        gdzie leży Dustmap (albo env DUSTMAP_REPO), limity czasu
lib/                   klient CLI i MCP, budowa repo, odciski, oczekiwania, tabele
scenarios/NN-*.mjs     scenariusze labu (repo + prawda + dodatkowe kroki)
tortury/tortury.mjs    przypadki tortur
poligon/targets.json   Twoje repo poligonu (poza gitem; wzór: targets.example.json)
arena/                 wygenerowane repo i klony (poza gitem, odtwarzane przy każdym biegu)
```

## Nowy scenariusz

Plik `scenarios/NN-nazwa.mjs` eksportuje `{ id, title, about, repo, config?, semantic?, useInit?, expect, steps? }`:

- `repo.commits` — pliki i commity z datą (`daysAgo`), żeby działały sygnały z historii
- `expect` — `{ type: "find" | "avoid", kind?, category?, path, alsoPath?, symbol?, minConfidence? / maxConfidence?, why, knownBug? }`
- `steps(ctx)` — dodatkowe kroki przez `ctx.scan()`, `ctx.cli()`, `ctx.cliJson()`, `ctx.mcp()`, `ctx.commit()`; zwracają `check(...)`

Zasada: każdy nowy błąd znaleziony w labie dostaje brief w kolejce Dustmapa, a scenariusz — `knownBug` z jego ID.

## Zasady poligonu

- Repo źródłowe tylko do odczytu: `git clone --no-hardlinks` do `arena/`, a HEAD i `git status` źródła są porównywane przed i po.
- Zero uruchamiania skryptów repo (`npm install` itd.).
- Kod z internetu (repo open source) **nie jest pobierany** bez wyraźnej zgody maintainera — sekcja `oss` w `targets.json` czeka pusta.
- Dysk: `arena/` z dużym monorepo waży kilka GB; na C: jest mało miejsca — czyść `arena/` po ciężkich biegach.
