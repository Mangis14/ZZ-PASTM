# ZZ Denník

Denník postavy pre stolovú hru Forbidden Lands / Zapovězené země. Hádže kockami, stráži boj, výpravu, zásoby aj zranenia a počíta podľa pravidiel našej skupiny. Beží v telefóne (Android, iOS), v prehliadači aj bez internetu.

## Čo vie

**Deník** – vlastnosti a dovednosti na jednej obrazovke. Ťuknutie na dovednosť pripraví hod so všetkými bonusmi, ktoré práve platia (výbava, talenty, zranenia, tma, účinky). Pod tabuľou sú záložky Výbava, Zásoby, Talenty, Kouzla, Zvířata, Postava a Zápisky; poradie aj viditeľnosť si nastaví každá postava zvlášť.

**Kocky** – pečať v strede lišty je na dotyk z každej stránky. Kocky sa kotúľajú v priestore, ukážu šancu na úspech pred hodom aj po skúšaní šťastia, a po hode appka sama odpíše opotrebenie, zranenie, Vôľu a zásoby. Volná hrsť, k6 až k12 aj k66.

**Boj** – karta iniciatívy, dlhá a krátka akcia, kolá, útoky podľa zbraní v rukách, odrazenie, úhyb, zteč, útok strachom, zásah do tela so zbrojou, vyradenie, kritické zranenia s tabuľkami a odpočtom liečenia.

**Výprava** – štvrtiny dňa, počasie, terén, hexy, svetlo, jedlo, voda a spánok. Pochod aj jazda, hliadka, tábor, lov, rybárčenie, hľadanie potravy a ich nehody.

**Výroba** – z veci v Zboží, z talentu aj z batohu. Appka porovná suroviny, náradie a talent, ponúkne opracovanie surovín, lektvary, jedy a farbenie, zaráta dlhšiu prácu a po hode odpíše, čo sa spotrebovalo. Oceľ, kosť, hodváb a ďalšie špeciálne suroviny majú vo výrobku účinok z našej tabuľky; oprava vezme surovinu, z ktorej vec je.

**Tvrz** – založenie alebo kúpa, 33 stavieb z Príručky aj vlastné, sklad, pokladnica, stáda, najatí ľudia a ich týždenná práca, údržba, udalosti a bitka kolo po kole. Obraz tvrze rastie so stavbami a mení sa s dennou dobou, ročným obdobím aj počasím.

**Knihy** – Zboží, Talenty, Kouzla, Pravidla, Tvrz, Kronika, Počasí, Postavy a Nastavení. Zboží vie filtrovať, nakupovať z mešca, zjednávať a ukázať, na čo máš a čo vieš vyrobiť.

**Postavy** – viac postáv, sprievodca tvorbou postavy vrátane kúziel a výbavy, zálohy do súboru alebo zdieľaním.

Ďalej: hľadanie čohokoľvek jedným poľom (aj bez diakritiky, s preklepom a po slovensky), krok späť pre každú zmenu, kronika toho, čo sa stalo, svetlý vzhľad Pergamen a tmavý Noc u ohně.

## Poradie pravidiel

Keď sa zdroje líšia, platí vyšší:

1. domáce pravidlá skupiny (`References/Pravidla - homebrew změny (reforged).docx`),
2. naše talenty, kúzla, tovar a kritické zranenia (ďalšie dokumenty v `References/`),
3. Príručka hráča.

V hode aj v knihe pravidiel je pri každom riadku napísané, odkiaľ je (Domácí, Talent, Příručka, Výbava). Automatické bonusy sa dajú v hode vypnúť – posledné slovo má Vypravěč.

Miesta, kde sa domáce pravidlo dá čítať dvoma spôsobmi, sa prepínajú v Nastaveniach: *Jedna kostka za talent* (k8 z vyššieho stupňa nahradí +1 toho istého talentu, pôvodne zapnuté) a *Kouzla podle stupňů školy* (ako sa počíta strop zapamätaných kúziel).

## Ovládanie

- Listy sa zatvárajú stiahnutím dole, krížikom, tlačidlom Späť alebo klávesom Esc.
- Šípka v hlavičke vráti poslednú zmenu, lupa hľadá všade.
- Späť na Androide zatvorí list, potom sa vráti do denníka a nakoniec appku odloží na pozadie.
- Podržanie ikony appky ponúkne Kostky, Boj, Výprava a Hledat.
- Na počítači: `1`–`4` stránky, `K` kocky, `/` alebo `F` hľadanie, `Ctrl+Z` späť.

## Lokálne spustenie

Požiadavky: Node.js 22 alebo novší a npm.

```powershell
npm install
npm run dev
```

Testy a produkčný web build:

```powershell
npm test
npm run build
```

Webový build je aj inštalovateľná appka (PWA): pri prvom otvorení sa uloží do zariadenia a ďalej funguje bez internetu. Prehliadač na to vyžaduje `https` alebo `localhost`.

## Ako je to poskladané

| Priečinok | Čo v ňom je |
|---|---|
| `src/rules/` | Pravidlá hry ako čisté funkcie, bez Reactu. Každé má testy v `tests/`. |
| `src/data/` | Tabuľky: kritické zranenia, magické nehody, počasie, rody, povolania, text pravidiel. |
| `src/state/` | Stav a ukladanie; `actions/` sú zmeny postavy (hod, zásah, odpočinok, nákup…). |
| `src/screens/`, `src/layers/`, `src/parts/` | Stránky, vysúvacie listy a ich spoločné časti. |
| `src/ui/`, `src/dice3d/` | Vlastné prvky, ikony, zvuky a kocky vo WebGL. |
| `src/shell/`, `src/native/` | Hlavička, navigácia, vrstvy; vibrácie, súbory, skratky, displej, offline. |
| `src/goods/`, `src/context/` | Zboží (filtre, účinky) a načítanie katalógu. |
| `scripts/` | Zoštíhlenie katalógu, offline režim, import dokumentov, kreslenie grafiky. |

Ikony appky, úvodnú obrazovku, papier aj rezané okraje kreslí `node scripts/build_art.mjs` z vlastných ciest. V appke nie sú cudzie obrázky ani knižnica ikon.

## Katalóg a Google Drive

Zboží, talenty, povolania a kúzla sa načítavajú cez katalógový import. Aktuálne zdrojové dokumenty sa synchronizujú z Google Drive, transformujú do jednotného katalógu a ukladajú do `backend/data/catalog.json`.

Aplikácia štandardne používa len pribalený katalóg: pri builde ho `scripts/runtimeCatalog.js` z `backend/data/catalog.json` zoštíhli (len polia, ktoré appka číta) a Vite ho vloží ako samostatný chunk načítaný hneď po štarte. Je súčasťou buildu aj APK, takže Android a offline režim fungujú bez backendu. Samotný `catalog.json` zostáva úplný (import, backend, `scripts/compare_zbozi`).

```powershell
npm run catalog:sync-google
```

Samotný import lokálnych zdrojov:

```powershell
npm run catalog:import
```

Lokálny katalógový backend (voliteľný, len na vývoj katalógu):

```powershell
npm run backend:dev
```

```powershell
npm run dev:api
```

`npm run dev:api` spustí Vite v režime `api` (`.env.api` nastaví `VITE_CATALOG_API=1`): appka si katalóg načíta cez `/api/catalog/bootstrap` (proxy na port 8787) a dole v Nastaveniach ukáže časť „Katalog (vývoj)“ s tlačidlami Obnovit, Import a Google Sync. Bez tohto prepínača – bežné `npm run dev`, `npm run build` aj Android – appka na `/api` nič neposiela. V natívnej appke je backend vypnutý vždy.

## Ukladanie

Všetko zostáva v zariadení, v `localStorage`. Postavy (`fl_characters`) sa zapisujú 400 ms po poslednej zmene a hneď pri odchode appky do pozadia, pred prepnutím, vytvorením, zmazaním, importom či exportom. Bodka pri mene v hlavičke svieti, kým zmena nie je zapísaná. Keď je denník otvorený v dvoch oknách, preberú si zmeny navzájom.

Zálohy sú v Knihy → Postavy: súbor, zdieľanie alebo text. Staršie zálohy sa dajú načítať tiež. Pri prvom otvorení dát zo staršej verzie si appka odloží ich pôvodnú podobu („Data ze staré verze“).

## Verzia

Číslo verzie je na štyroch miestach a musí sedieť; `npm test` to stráži:

- `package.json` a `package-lock.json`,
- `versionName` (a o jedna vyšší `versionCode`) v `android/app/build.gradle`,
- `MARKETING_VERSION` (a `CURRENT_PROJECT_VERSION`) v `ios/App/App.xcodeproj/project.pbxproj`.

## Android

Po každej zmene webovej aplikácie treba vytvoriť produkčný build a synchronizovať ho do Capacitor Android projektu. Treba JDK 21 a Android SDK 36; appka beží od Androidu 7.

```powershell
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

Výsledné debug APK:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Projekt `android/` je možné následne otvoriť priamo v Android Studio a aplikáciu spustiť na telefóne alebo emulátore.

### Hotové APK z GitHub Actions

Workflow `.github/workflows/android-build.yml` (v koreni repa) zostaví APK pri každom pushi, ktorý mení `zz-denik/` (v ktorejkoľvek vetve), pri pushi tagu `v*` aj ručne (Actions → Build Android APK → Run workflow). Hotové APK si potom sám vyskúša v emulátoroch s Androidom 14, 15 a 16: nainštaluje ho vedľa starej 1.8.6, prenesie z nej zálohu, skopíruje a vloží vlastnú, prejde strany, hodí plochými aj 3D kockami, skúsi tlačidlo Späť, skratku z ikony, otočenie a reštart (`.github/scripts/try-apk.mjs`). Obrazovka z konca je tiež v Artifacts. Keď zomrie sám emulátor, skúška sa raz zopakuje s čerstvým.

- **Posledný build:** GitHub → záložka **Actions** → posledný úspešný beh *Build Android APK* → sekcia **Artifacts** → `ZZ-Denik-<verzia>` (zip s APK, drží sa 30 dní).
- **Vydanie:** po pushi tagu, napr. `git tag v2.0.0 && git push origin v2.0.0`, vznikne **Release** s priloženým `ZZ-Denik-<verzia>.apk`. Tag musí sedieť s verziou v `package.json`. Daj ho na commit, ktorý už vo vetve prešiel nazeleno; skúška v emulátoroch sa mu potom neopakuje.

APK je podpísané stabilným debug kľúčom `android/app/debug.keystore` (verejný, len na sideload), takže každá ďalšia verzia sa nainštaluje cez predchádzajúcu. Kľúč ani ID appky (`com.zz.denik2`) sa preto nesmú zmeniť.

**Prechod zo starej appky:** `FL_1.8.x.apk` (`com.zz.denik`) boli podpísané iným kľúčom a aktualizovať sa nedajú. Verzia 2 sa preto nainštaluje vedľa nej ako samostatná appka a postavy sa prenesú zálohou:

1. v starej appke: Menu → Export → Celá záloha → Kopírovat text,
2. v novej: Načíst zálohu (alebo Knihy → Postavy) → Vložit text → Načíst,
3. keď sú postavy na mieste, starú appku môžeš odinštalovať.

## iOS

Projekt je v `ios/` a beží od iOS 15. Zostaviť sa dá len na Macu s Xcode a CocoaPods:

```bash
npm run build
npx cap sync ios
npx cap open ios
```

V Xcode treba pri prvom spustení vybrať vlastný podpisový tím (Signing & Capabilities).

## Technológie

- React 18, Vite 5, Tailwind CSS 3
- Capacitor 8 (Android, iOS)
- WebGL bez knižnice (kocky), Web Audio (zvuky)
- Písma Alegreya, Alegreya Sans a Grenze Gotisch, pribalené v appke
- Node.js katalógový backend

## Zmeny

Kompletný prehľad opráv a nových funkcií je v [CHANGELOG.md](CHANGELOG.md).
