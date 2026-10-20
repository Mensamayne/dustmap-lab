# Tortury — próby wywrócenia Dustmapa

Dziwne, zepsute i wielkie wejścia. Zaliczone = brak awarii (czytelny kod wyjścia, bez śladu stosu), poprawny raport, gdy Dustmap mówi OK, i zero zapisów w skanowanym repo.

**Przebieg:** 2026-10-20 21:28 UTC · **Dustmap:** `a3e1bf553652`

**Wynik:** 101 ✅ zgodnie z oczekiwaniem · 0 ❌ porażek · 1 🟡 znanych błędów · 0 🟢 znany błąd już nie występuje (sprawdź i zdejmij oznaczenie)

| Scenariusz | ✅ | ❌ | 🟡 | 🟢 | Czas | Uwagi |
|---|--:|--:|--:|--:|--:|---|
| T01-puste-repo — Puste repo (git init, zero plików, zero commitów) | 2 | 0 | 0 | 0 | 2.2 s |  |
| T02-bez-head — Pliki są, commitów brak (brak HEAD) | 6 | 0 | 0 | 0 | 4.2 s |  |
| T03-bez-gita — Zwykły folder bez gita | 5 | 0 | 0 | 0 | 2.0 s |  |
| T04-dziwne-sciezki — Spacje, polskie znaki, emoji, nawiasy w ścieżkach | 8 | 0 | 0 | 0 | 3.0 s |  |
| T05-crlf-bom — Końce linii CRLF i znacznik BOM | 5 | 0 | 0 | 0 | 2.9 s |  |
| T06-zly-kod — Błędy składni, niedomknięte nawiasy, pusty plik | 5 | 0 | 0 | 0 | 3.0 s |  |
| T07-ciezkie-pliki — Plik 2 MB, zminifikowana paczka, binarka udająca .ts | 6 | 0 | 0 | 0 | 3.1 s |  |
| T08-gleboko — 120 poziomów katalogów | 5 | 0 | 0 | 0 | 3.3 s |  |
| T09-tysiace-plikow — 4000 małych plików (wydajność) | 6 | 0 | 0 | 0 | 26.9 s |  |
| T10-pierscien-importow — Cykl importów przez 60 plików | 6 | 0 | 0 | 0 | 4.6 s |  |
| T11-zepsuty-package-json — package.json z błędem składni | 2 | 0 | 0 | 0 | 3.8 s |  |
| T12-zly-config — Konfiguracja: nieznany klucz, zły typ, zły JSON | 7 | 0 | 0 | 0 | 4.4 s |  |
| T13-wyjscie-w-repo — Domyślny katalog wyjścia .dustmap/ w repo | 3 | 0 | 0 | 0 | 3.3 s |  |
| T14-dwa-skany-naraz — Dwa skany jednocześnie do tego samego katalogu | 4 | 0 | 0 | 0 | 4.4 s |  |
| T15-usuniety-plik — Plik śledzony przez git, usunięty z dysku | 5 | 0 | 0 | 0 | 3.3 s |  |
| T16-petla-symlinkow — Dowiązanie symboliczne do katalogu nadrzędnego (pętla) | 5 | 0 | 0 | 0 | 4.4 s |  |
| T17-smieci-ignorowane — node_modules, .next, dist pełne plików (w .gitignore) | 6 | 0 | 0 | 0 | 5.0 s |  |
| T18-zepsute-wyjscie — Uszkodzone decisions.yml i report.json w katalogu wyjścia | 5 | 0 | 0 | 0 | 7.8 s |  |
| T19-mcp-zle-wywolania — MCP: nieznane narzędzie, brak argumentów, zły odcisk, nieistniejący katalog | 8 | 0 | 0 | 0 | 5.1 s |  |
| T20-zla-baza-diff — Skan zmian względem nieistniejącej gałęzi | 2 | 0 | 1 | 0 | 1.7 s |  |

## Co nie przeszło

- 🟡 **T20-zla-baza-diff** · zła baza → kod 2 z nazwą bazy (kod 1 = „zapadka znalazła nowe”) — kod 1: Command failed: git diff --name-only --relative origin/nie-ma-takiej
fatal: ambiguous argument 'origin/nie-ma-takiej': unknown revision or path not in the worki [BUG-11]
