# Lab — podłożony kurz ze znaną prawdą

Każdy scenariusz to świeże repo z podłożonymi problemami i pułapkami. Dustmap ma znaleźć to, co podłożone, nie wpaść w pułapki i nie ruszyć ani jednego pliku repo.

**Przebieg:** 2026-10-21 16:14 UTC · **Dustmap:** `7962c64845c6+zmiany`

**Wynik:** 112 ✅ zgodnie z oczekiwaniem · 0 ❌ porażek · 5 🟡 znanych błędów · 0 🟢 znany błąd już nie występuje (sprawdź i zdejmij oznaczenie)

| Scenariusz | ✅ | ❌ | 🟡 | 🟢 | Czas | Uwagi |
|---|--:|--:|--:|--:|--:|---|
| 01-martwy-kod — Martwy kod: pliki, eksporty, typy, zależności | 12 | 0 | 0 | 0 | 7.0 s | skan 3.1 s |
| 02-kopiuj-wklej — Kopiuj-wklej po tokenach | 6 | 0 | 0 | 0 | 3.9 s | skan 3.2 s |
| 03-ten-sam-sens — Ten sam sens, inny kod (embeddingi) | 9 | 0 | 5 | 0 | 7.3 s | skan 6.4 s |
| 04-struktura — Struktura: cykle, węzły, warstwy | 7 | 0 | 0 | 0 | 4.5 s | skan 3.6 s |
| 05-historia-git — Historia git: gorące miejsca, współzmiany, poprawki | 8 | 0 | 0 | 0 | 11.2 s | skan 3.8 s |
| 06-pulapki-frameworka — Pułapki: kod wołany przez framework, skrypty, dane testowe | 13 | 0 | 0 | 0 | 5.5 s | skan 3.3 s |
| 07-mapa-i-zmiany — Mapa całego repo kontra skan samych zmian | 14 | 0 | 0 | 0 | 11.9 s | skan 3.3 s |
| 08-decyzje-i-odcisk — Decyzje, stały odcisk znaleziska i zapadka | 12 | 0 | 0 | 0 | 23.6 s | skan 3.0 s |
| 09-agent-mcp — Pętla agenta przez MCP na dużym raporcie | 24 | 0 | 0 | 0 | 8.9 s | skan 3.6 s |
| 10-monorepo-init — Monorepo z paczkami npm: `init`, potem skan | 7 | 0 | 0 | 0 | 5.9 s | skan 3.6 s |

## Co nie przeszło

- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/cli/resolve-out.ts + src/mcp/resolve-out.ts — nie znalezione [EMB-09 (model publiczny 0.68 < próg 0.82 dobrany pod jina — kalibracja)] _(ta sama funkcja, inne nazwy i składnia)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/cli/cache-dir.ts + src/mcp/cache-dir.ts — nie znalezione [EMB-09 (model publiczny 0.51 < próg 0.82 — kalibracja)] _(prawie identyczne bliźniaki z inną nazwą)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-reduce.ts — nie znalezione [EMB-09 (model publiczny 0.43 < próg 0.82 — kalibracja i dane „inny algorytm”)] _(pętla vs reduce)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-recursive.ts — nie znalezione [EMB-09 (model publiczny 0.46 < próg 0.82 — kalibracja i dane „inny algorytm”)] _(pętla vs rekurencja)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/chat/last-user.ts + src/replay/user-text.ts — nie znalezione [EMB-09 (model publiczny 0.46 < próg 0.82 — kalibracja i dane „inny algorytm”)] _(dwa parsery ostatniej wiadomości (prawdziwy przypadek z Monorepo-A))_
