# Radio 06.12 · Świąteczna transmisja tylko dla Ciebie

Mały, różowy, świąteczny świat zamknięty w jednym linku. Różowe radio „Mimi”, na którym śpi Mimi, trzy częstotliwości z wiadomościami, nieznany sygnał, ostatnia transmisja i koperta z zaproszeniem.

Strona statyczna: HTML, CSS i czysty JavaScript. Nie ma backendu, bazy danych, logowania, kluczy API ani zewnętrznych zapytań. Fonty i faktury są hostowane lokalnie. Faktury papieru (Paper002), dzianiny (Fabric019) i drewna (Wood094) pochodzą z [ambientCG](https://ambientcg.com) na licencji CC0 (domena publiczna). Wszystkie dźwięki powstają na żywo przez Web Audio API. Pozytywka gra kolędy z domeny publicznej: „Jingle Bells”, „We Wish You a Merry Christmas” i „Cichą noc”.

---

## Struktura

```
index.html              scena-diorama z warstw papieru (SVG: świat za oknem, ściana z wyciętym oknem, choinka, radio, Mimi), list, koperta
css/style.css           tokeny, kompozycja desktop i osobna kompozycja telefonu, animacje
css/fonts.css           @font-face dla lokalnych fontów
js/content.js           ← WSZYSTKIE TEKSTY (personalizacja tutaj)
js/audio.js             szum radiowy, akordy stacji, dzwonki, pozytywka (Web Audio)
js/app.js               logika etapów, tuner, zachowania Mimi, śnieg, lampki
assets/fonts/           Brygada 1918, Barlow, Barlow Condensed (licencja SIL OFL)
assets/tex/             faktury: papier, dzianina, drewno (skany z ambientCG, licencja CC0)
assets/favicon.svg      ikona karty
assets/apple-touch-icon.png
assets/og.jpg           obrazek podglądu linku (bez imienia, żeby nie zdradzić niespodzianki)
.nojekyll               GitHub Pages serwuje pliki bez przetwarzania przez Jekyll
.github/workflows/pages.yml   opcjonalne wdrożenie przez GitHub Actions
package.json, tests/    tylko narzędzia testowe (Playwright), nie są częścią strony
```

## Przebieg audycji (~3 minuty)

1. **Otwarcie.** Pokój nocą, śnieg za oknem, z pozytywki lecą kolędy (od pierwszego dotknięcia, jeśli przeglądarka nie pozwala wcześniej). Radio się nagrzewa, linijki statusu „łapią sygnał” od lewej, imię i data wyostrzają się litera po literze, a zdanie zamykające słowo po słowie. Cała treść od początku stoi na swoim miejscu, więc nic nie przeskakuje. Dotknięcie ekranu kończy animację od razu.
2. **Strojenie.** Przesuwa się wskazówkę po skali (palcem albo myszą), używa strzałek lub kółka myszy. Magiczne oko radia zamyka się, gdy sygnał rośnie. Mimi nadstawia uszu, otwiera jedno oko i odwraca głowę w stronę stacji. Odkryte stacje zapalają klawisze radia i od tej chwili działają jak presety.
   - 1.6 Nasze małe chwile (każde wspomnienie wysuwa się jak kartka z albumu, z cichym szelestem papieru)
   - 14.1 Sygnał z przyszłości (tekst „dochodzi” litera po literze)
   - 21.1 Coś wyjątkowego (słowa wyostrzają się z mgły jedno po drugim, z pauzą na przecinkach)

   Przycisk „Dalej” pojawia się, gdy tekst się skończy; dotknięcie tekstu pokazuje go od razu.

   Częstotliwości to ukryte daty: 1.6 = 1 czerwca (dzień, w którym pojawiła się Mimi), 14.1 = 14 stycznia, 21.1 = 21 stycznia. Strona nigdzie tego nie tłumaczy. Radio jest krótkofalowe, skala 0–25 MHz.
3. **Nieznany sygnał.** Pokój ciemnieje, lampki migoczą, wskazówka sama dryfuje i drży, Mimi się podrywa, a na skali pojawia się „06.12”.
4. **Ostatnia transmisja.** List odsłania się akapit po akapicie, pozytywka gra cicho, Mimi śpi przy liście.
5. **Niespodzianka.** Mimi wysuwa spod łapek kopertę. Po jej otwarciu pojawia się bilet na lodowisko i słowa zamknięcia.

**Mimi przez cały czas żyje:** sama mruga, śledzi wzrokiem kursor (na telefonie patrzy tam, gdzie dotkniesz), a kursor nad śpiącą kotką sprawia, że uchyla jedno oko. Kliknięta, kiedy śpi, budzi się, nadstawia uszu i miauczy; kliknięta, kiedy nie śpi, powoli mruga, mruczy i wypuszcza papierowe serduszka. Działa też z klawiatury (Tab do Mimi i Enter).

Postęp zapisuje się na czas jednej sesji (`sessionStorage`). Po odświeżeniu strony pojawia się przycisk „Wróć do audycji”.

---

## Uruchomienie lokalne

Potrzebny jest dowolny serwer plików statycznych. Python jest już w systemie:

```bash
cd /mnt/disk/dlaMarysi
python3 -m http.server 8642
```

Otwórz: <http://localhost:8642/>

> Otwarcie `index.html` bezpośrednio z dysku (`file://`) też zadziała, ale serwer lepiej odwzorowuje GitHub Pages.

## Test na PC

1. Uruchom serwer jak wyżej i otwórz stronę w Chrome lub Edge.
2. Przejdź całą audycję: przeciągnij wskazówkę, użyj strzałek (kliknij najpierw skalę) i kółka myszy, kliknij klawisze radia po odkryciu stacji.
3. Sprawdź telefon w DevTools: `F12` → ikona telefonu (Ctrl+Shift+M) → iPhone 12 Pro (390×844), Galaxy S20 (360×800).
4. Odśwież stronę w połowie, żeby zobaczyć wznawianie.

## Test na telefonie

**Najprościej:** wdróż na GitHub Pages (niżej) i otwórz link na telefonie.

**Przed wdrożeniem, w tej samej sieci Wi-Fi:**

```bash
python3 -m http.server 8642 --bind 0.0.0.0
hostname -I        # pierwszy adres, np. 192.168.1.23
```

Na telefonie otwórz `http://192.168.1.23:8642/`. Jeśli strona się nie ładuje, zapora sieciowa blokuje port 8642.

Na prawdziwym telefonie warto sprawdzić:
- czy kolędy ruszają od razu albo po pierwszym dotknięciu ekranu. Przeglądarki nie pozwalają stronie grać, zanim ktoś jej dotknie, więc w takim wypadku przycisk w rogu pokazuje „Dotknij, aby włączyć muzykę”. Na iPhonie przełącznik wyciszenia z boku obudowy może blokować dźwięk stron, ale audycja jest kompletna także bez dźwięku;
- obrót telefonu (układ poziomy ma osobną kompozycję);
- przeciąganie wskazówki palcem.

---

## Wdrożenie na GitHub Pages

```bash
cd /mnt/disk/dlaMarysi
git init
git add .
git commit -m "Radio 06.12"
git branch -M main
git remote add origin https://github.com/<TWÓJ_LOGIN>/radio-0612.git
git push -u origin main
```

Potem w repozytorium na GitHubie wybierz **jedną** z opcji:

- **A. GitHub Actions (zalecane):** Settings → Pages → Source: **GitHub Actions**. Workflow `.github/workflows/pages.yml` publikuje wyłącznie pliki strony (`index.html`, `css`, `js`, `assets`).
- **B. Z gałęzi:** Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)`. Opublikowane zostanie wszystko, co jest w repozytorium.

Strona będzie pod `https://<TWÓJ_LOGIN>.github.io/radio-0612/`. Wszystkie ścieżki są względne, więc działa w podkatalogu bez zmian.

**Prywatność:** `.gitignore` wyklucza folder `zdjeciaKota/` (zdjęcia Mimi służyły tylko jako wzór do ilustracji) oraz konfiguracje narzędzi (`.claude/`, `.impeccable/` itd.). Darmowe GitHub Pages wymaga publicznego repozytorium, więc wszystko, co trafi do repo, będzie widoczne publicznie, łącznie z treścią listu w `js/content.js`.

**Podgląd linku (Messenger, WhatsApp):** niektóre aplikacje wymagają pełnego adresu obrazka. Po wdrożeniu zmień w `index.html`:
```html
<meta property="og:image" content="https://<TWÓJ_LOGIN>.github.io/radio-0612/assets/og.jpg">
```

---

## Personalizacja

Wszystkie teksty są w **`js/content.js`**. Logiki nie trzeba ruszać.

| Co | Gdzie w `content.js` |
|---|---|
| imię, zdrobnienia, podpis | `people` |
| linijki otwarcia | `intro` |
| teksty stacji | `stations[].pages` (każdy element to jeden ekran; najlepiej do ~280 znaków) |
| częstotliwości i nazwy na skali | `stations[].freq`, `stations[].dialName` |
| teksty nieznanego sygnału | `unknownSignal` |
| list | `letter` |
| bilet (data, szczegóły) | `finale.ticket` |
| słowa zamknięcia | `finale.closingLines` |
| teksty przycisków | `ui` |

Częstotliwości muszą mieścić się w zakresie 0–25 i być od siebie oddalone o co najmniej ~2 MHz. Po zmianie daty na bilecie sprawdź, czy dzień tygodnia się zgadza.

---

## Testy (dla dewelopera)

Testy automatyczne używają Playwright z przeglądarką Firefox. Instalacja była lokalna, nic nie trafiło do systemu globalnie.

```bash
python3 -m http.server 8642 &       # serwer
node tests/qa.mjs 1440x900 390x844  # pełny przebieg audycji, zrzuty w qa-shots/
node tests/shots.mjs 1920x1080 360x800   # same zrzuty intro
REDUCED=1 node tests/qa.mjs 390x844      # wariant z ograniczonym ruchem
DATA=worst node tests/qa.mjs 320x568     # najgorszy realistyczny przypadek treści (tests/content-worst.js)
node tests/music.mjs                     # podpowiedź „Dotknij, aby włączyć muzykę” przy blokadzie dźwięku
kill %1                                  # zatrzymanie serwera
```

---

## CLEANUP

Usunięcie narzędzi developerskich **nie usuwa strony**. Strona to wyłącznie `index.html`, `css/`, `js/`, `assets/`, `.nojekyll`.

### 1. Playwright (zainstalowany na potrzeby testów)

Gdzie i ile:
- `node_modules/` w projekcie: ~19 MB
- `~/.cache/ms-playwright/`: ~322 MB (przeglądarka Firefox do testów i ffmpeg)

```bash
cd /mnt/disk/dlaMarysi
npx playwright uninstall          # usuwa przeglądarki z ~/.cache/ms-playwright
npm uninstall --save-dev @playwright/test
rm -rf node_modules package-lock.json
```

Jeśli w folderze `~/.cache/ms-playwright` coś zostanie, a nie używasz Playwright w innych projektach, usuń go ręcznie: `rm -rf ~/.cache/ms-playwright`.

Opcjonalnie usuń też pliki testowe: `rm -rf tests qa-shots package.json`.

### 2. Skille

**Impeccable** jest zainstalowany na poziomie projektu (`.claude/skills/impeccable`, `.agent/`, `.cursor/`, `.gemini/`, `.agents/hooks.json`, `.impeccable/`):

```bash
cd /mnt/disk/dlaMarysi
npx skills remove
```

Na liście zaznacz spacją to, co chcesz usunąć, a potem zatwierdź Enterem:
- `impeccable`
- jeśli na liście są również: `frontend-design`, `emil-design-eng`, `animate`, `review-animations`, `break-ui`, zaznacz je tak samo.

**frontend-design i emil** (`emil-design-eng`, `animate`, `review-animations`, `break-ui`) były w tym projekcie dostępne jako **wtyczki Claude Code** z Twojej globalnej konfiguracji (`~/.claude/plugins`). Były zainstalowane wcześniej, nie w ramach tego projektu, więc `npx skills remove` może ich nie pokazać. Usuwa się je w Claude Code poleceniem:

```
/plugin
```

Wybierz **Manage plugins**, a potem odinstaluj `frontend-design` oraz `emil`. Możesz też użyć `/plugin uninstall frontend-design@claude-plugins-official` i `/plugin uninstall emil@emilkowalski`.

Po usunięciu skilli puste foldery konfiguracyjne można skasować ręcznie: `rm -rf .agent .agents .cursor .gemini .impeccable` (oraz `.claude/skills`). **Nie usuwaj** `index.html`, `css/`, `js/`, `assets/`.

### 3. Procesy

Testy nie zostawiają uruchomionych procesów. Jeśli zostawisz serwer `python3 -m http.server`, zatrzymaj go przez `Ctrl+C` albo `kill %1`.
