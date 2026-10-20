# Lab — podłożony kurz ze znaną prawdą

Każdy scenariusz to świeże repo z podłożonymi problemami i pułapkami. Dustmap ma znaleźć to, co podłożone, nie wpaść w pułapki i nie ruszyć ani jednego pliku repo.

**Przebieg:** 2026-10-20 21:26 UTC · **Dustmap:** `a3e1bf553652`

**Wynik:** 103 ✅ zgodnie z oczekiwaniem · 0 ❌ porażek · 13 🟡 znanych błędów · 0 🟢 znany błąd już nie występuje (sprawdź i zdejmij oznaczenie)

| Scenariusz | ✅ | ❌ | 🟡 | 🟢 | Czas | Uwagi |
|---|--:|--:|--:|--:|--:|---|
| 01-martwy-kod — Martwy kod: pliki, eksporty, typy, zależności | 11 | 0 | 1 | 0 | 5.5 s | skan 2.5 s |
| 02-kopiuj-wklej — Kopiuj-wklej po tokenach | 6 | 0 | 0 | 0 | 3.0 s | skan 2.5 s |
| 03-ten-sam-sens — Ten sam sens, inny kod (embeddingi) | 6 | 0 | 7 | 0 | 6.3 s | skan 5.8 s |
| 04-struktura — Struktura: cykle, węzły, warstwy | 7 | 0 | 0 | 0 | 3.1 s | skan 2.5 s |
| 05-historia-git — Historia git: gorące miejsca, współzmiany, poprawki | 8 | 0 | 0 | 0 | 8.3 s | skan 2.8 s |
| 06-pulapki-frameworka — Pułapki: kod wołany przez framework, skrypty, dane testowe | 11 | 0 | 2 | 0 | 4.7 s | skan 2.6 s |
| 07-mapa-i-zmiany — Mapa całego repo kontra skan samych zmian | 14 | 0 | 0 | 0 | 9.1 s | skan 2.5 s |
| 08-decyzje-i-odcisk — Decyzje, stały odcisk znaleziska i zapadka | 11 | 0 | 1 | 0 | 18.8 s | skan 2.5 s |
| 09-agent-mcp — Pętla agenta przez MCP na dużym raporcie | 24 | 0 | 0 | 0 | 6.6 s | skan 2.6 s |
| 10-monorepo-init — Monorepo z paczkami npm: `init`, potem skan | 5 | 0 | 2 | 0 | 4.3 s | skan 2.6 s |

## Co nie przeszło

- 🟡 **01-martwy-kod** · summary z innego katalogu ocenia świeżość względem skanowanego repo — stale=true — porównał z HEAD katalogu, z którego wołano [BUG-09]
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/cli/resolve-out.ts + src/mcp/resolve-out.ts — nie znalezione [EMB (model: 0.75 < próg 0.82)] _(ta sama funkcja, inne nazwy i składnia)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/cli/cache-dir.ts + src/mcp/cache-dir.ts — nie znalezione [EMB (model: 0.80 < próg 0.82)] _(prawie identyczne bliźniaki z inną nazwą)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/stats/total-of.ts + src/stats/fold-sum.ts — nie znalezione [EMB (jscpd: brak pary — zwraca tylko część par)] _(ta sama pętla z innymi nazwami (fixture DUST-05))_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-reduce.ts — nie znalezione [EMB (model: 0.66 < próg 0.82)] _(pętla vs reduce)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-recursive.ts — nie znalezione [EMB (model: brak pary)] _(pętla vs rekurencja)_
- 🟡 **03-ten-sam-sens** · znajdź: semantic-cluster src/chat/last-user.ts + src/replay/user-text.ts — nie znalezione [EMB (model: 0.68 < próg 0.82)] _(dwa parsery ostatniej wiadomości (prawdziwy przypadek z Monorepo-A))_
- 🟡 **03-ten-sam-sens** · grupa „po sensie” src/math/sum-loop.ts + src/stats/total-of.ts: każde miejsce ma własną nazwę funkcji — src/stats/total-of.ts#totalPositive — tej nazwy nie ma w pliku [BUG-07]
- 🟡 **06-pulapki-frameworka** · unikaj: dead-code fixtures/ — fałszywy alarm: unused-file/high, unused-file/high [BUG-06] _(dane testowe nikt nie importuje z założenia)_
- 🟡 **06-pulapki-frameworka** · unikaj: unused-dependency #next — fałszywy alarm: unused-dependency/high [BUG-10] _(`next dev` w skryptach; bez node_modules nie da się tego ocenić)_
- 🟡 **08-decyzje-i-odcisk** · zmiana treści przywraca znalezisko (nowy odcisk) — odcisk martwego kodu liczony z nazwy, nie z treści [BUG-08]
- 🟡 **10-monorepo-init** · unikaj: unused-file packages/alpha/__tests__/double.test.ts — fałszywy alarm: unused-file/high [BUG-12] _(test Vitest)_
- 🟡 **10-monorepo-init** · unikaj: unused-file packages/beta/__tests__/quad.test.ts — fałszywy alarm: unused-file/high [BUG-12] _(test Vitest)_
