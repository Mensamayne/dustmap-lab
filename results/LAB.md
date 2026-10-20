# Lab — podłożony kurz ze znaną prawdą

Każdy scenariusz to świeże repo z podłożonymi problemami i pułapkami. Dustmap ma znaleźć to, co podłożone, nie wpaść w pułapki i nie ruszyć ani jednego pliku repo.

**Przebieg:** 2026-10-20 21:06 UTC · **Dustmap:** `d8059984166f`

**Wynik:** 95 ✅ zgodnie z oczekiwaniem · 5 ❌ porażek · 0 🟡 znanych błędów · 1 🟢 znany błąd już nie występuje (sprawdź i zdejmij oznaczenie)

| Scenariusz | ✅ | ❌ | 🟡 | 🟢 | Czas | Uwagi |
|---|--:|--:|--:|--:|--:|---|
| 01-martwy-kod — Martwy kod: pliki, eksporty, typy, zależności | 10 | 0 | 0 | 0 | 3.9 s | skan 3.2 s |
| 02-kopiuj-wklej — Kopiuj-wklej po tokenach | 6 | 0 | 0 | 0 | 4.0 s | skan 3.4 s |
| 03-ten-sam-sens — Ten sam sens, inny kod (embeddingi) | 5 | 3 | 0 | 0 | 5.7 s | skan 5.2 s |
| 04-struktura — Struktura: cykle, węzły, warstwy | 7 | 0 | 0 | 0 | 3.6 s | skan 2.9 s |
| 05-historia-git — Historia git: gorące miejsca, współzmiany, poprawki | 8 | 0 | 0 | 0 | 9.4 s | skan 3.1 s |
| 06-pulapki-frameworka — Pułapki: kod wołany przez framework, skrypty, dane testowe | 11 | 0 | 0 | 1 | 5.1 s | skan 3.0 s |
| 07-mapa-i-zmiany — Mapa całego repo kontra skan samych zmian | 13 | 1 | 0 | 0 | 10.1 s | skan 2.8 s |
| 08-decyzje-i-odcisk — Decyzje, stały odcisk znaleziska i zapadka | 11 | 1 | 0 | 0 | 21.0 s | skan 3.0 s |
| 09-agent-mcp — Pętla agenta przez MCP na dużym raporcie | 24 | 0 | 0 | 0 | 9.2 s | skan 3.0 s |

## Co nie przeszło

- ❌ **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-reduce.ts — nie znalezione _(pętla vs reduce)_
- ❌ **03-ten-sam-sens** · znajdź: semantic-cluster src/math/sum-loop.ts + src/math/sum-recursive.ts — nie znalezione _(pętla vs rekurencja)_
- ❌ **03-ten-sam-sens** · znajdź: semantic-cluster src/chat/last-user.ts + src/replay/user-text.ts — nie znalezione _(dwa parsery ostatniej wiadomości (prawdziwy przypadek z Monorepo-A))_
- 🟢 **06-pulapki-frameworka** · unikaj: dead-code test/fixtures/ — nie zgłoszone — dobrze [BUG-06] _(dane testowe nikt nie importuje z założenia)_
- ❌ **07-mapa-i-zmiany** · summary mówi, że mapa jest nieaktualna — 
- ❌ **08-decyzje-i-odcisk** · zmiana treści przywraca znalezisko (nowy odcisk) — 
