# Lab — podłożony kurz ze znaną prawdą

Każdy scenariusz to świeże repo z podłożonymi problemami i pułapkami. Dustmap ma znaleźć to, co podłożone, nie wpaść w pułapki i nie ruszyć ani jednego pliku repo.

**Przebieg:** 2026-10-20 23:12 UTC · **Dustmap:** `8d8c6f9754d9`

**Wynik:** 110 ✅ zgodnie z oczekiwaniem · 0 ❌ porażek · 6 🟡 znanych błędów · 0 🟢 znany błąd już nie występuje (sprawdź i zdejmij oznaczenie)

| Scenariusz | ✅ | ❌ | 🟡 | 🟢 | Czas | Uwagi |
|---|--:|--:|--:|--:|--:|---|
| 01-martwy-kod — Martwy kod: pliki, eksporty, typy, zależności | 12 | 0 | 0 | 0 | 8.6 s | skan 4.0 s |
| 02-kopiuj-wklej — Kopiuj-wklej po tokenach | 6 | 0 | 0 | 0 | 5.6 s | skan 4.5 s |
| 03-ten-sam-sens — Ten sam sens, inny kod (embeddingi) | 7 | 0 | 6 | 0 | 10.6 s | skan 9.5 s |
| 04-struktura — Struktura: cykle, węzły, warstwy | 7 | 0 | 0 | 0 | 5.2 s | skan 4.2 s |
| 05-historia-git — Historia git: gorące miejsca, współzmiany, poprawki | 8 | 0 | 0 | 0 | 12.5 s | skan 4.4 s |
| 06-pulapki-frameworka — Pułapki: kod wołany przez framework, skrypty, dane testowe | 13 | 0 | 0 | 0 | 6.9 s | skan 4.1 s |
| 07-mapa-i-zmiany — Mapa całego repo kontra skan samych zmian | 14 | 0 | 0 | 0 | 12.8 s | skan 3.6 s |
| 08-decyzje-i-odcisk — Decyzje, stały odcisk znaleziska i zapadka | 12 | 0 | 0 | 0 | 26.3 s | skan 3.5 s |
| 09-agent-mcp — Pętla agenta przez MCP na dużym raporcie | 24 | 0 | 0 | 0 | 9.5 s | skan 4.0 s |
| 10-monorepo-init — Monorepo z paczkami npm: `init`, potem skan | 7 | 0 | 0 | 0 | 6.3 s | skan 3.8 s |

## Co nie przeszło

- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/cli/resolve-out.ts + src/mcp/resolve-out.ts — nie znalezione [EMB (model: 0.75 < próg 0.82)] _(ta sama funkcja, inne nazwy i składnia)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/cli/cache-dir.ts + src/mcp/cache-dir.ts — nie znalezione [EMB (model: 0.80 < próg 0.82)] _(prawie identyczne bliźniaki z inną nazwą)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/stats/total-of.ts + src/stats/fold-sum.ts — nie znalezione [EMB (jscpd: brak pary — zwraca tylko część par)] _(ta sama pętla z innymi nazwami (fixture DUST-05))_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-reduce.ts — nie znalezione [EMB (model: 0.66 < próg 0.82)] _(pętla vs reduce)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-recursive.ts — nie znalezione [EMB (model: brak pary)] _(pętla vs rekurencja)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/chat/last-user.ts + src/replay/user-text.ts — nie znalezione [EMB (model: 0.68 < próg 0.82)] _(dwa parsery ostatniej wiadomości (prawdziwy przypadek z Monorepo-A))_
