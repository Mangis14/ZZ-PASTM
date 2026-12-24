# ZZ Denník

Denník postavy pre stolovú hru Forbidden Lands / Zapovězené země. Hádže kockami, stráži boj, výpravu, zásoby aj zranenia a počíta podľa pravidiel našej skupiny. Beží v telefóne (Android, iOS), v prehliadači aj bez internetu. Celá družina môže hrať spolu, každý na svojom zariadení.

## Čo vie

**Deník** – vlastnosti a dovednosti na jednej obrazovke. Ťuknutie na dovednosť pripraví hod so všetkými bonusmi, ktoré práve platia (výbava, talenty, zranenia, tma, účinky). Pod tabuľou sú záložky Výbava, Zásoby, Talenty, Kouzla, Zvířata, Postava a Zápisky; poradie aj viditeľnosť si nastaví každá postava zvlášť.

**Kocky** – pečať v strede lišty je na dotyk z každej stránky. Kocky sa kotúľajú v priestore, ukážu šancu na úspech pred hodom aj po skúšaní šťastia, a po hode appka sama odpíše opotrebenie, zranenie, Vôľu a zásoby. Volná hrsť, k6 až k12 aj k66.

**Boj** – karta iniciatívy, dlhá a krátka akcia, kolá, útoky podľa zbraní v rukách, odrazenie, úhyb, zteč, útok strachom, zásah do tela so zbrojou, vyradenie, kritické zranenia s tabuľkami a odpočtom liečenia.

**Výprava** – štvrtiny dňa, počasie, terén, hexy, svetlo, jedlo, voda a spánok. Pochod aj jazda, hliadka, tábor, lov, rybárčenie, hľadanie potravy a ich nehody.

**Výroba** – z veci v Zboží, z talentu aj z batohu. Appka porovná suroviny, náradie a talent, ponúkne opracovanie surovín, lektvary, jedy a farbenie, zaráta dlhšiu prácu a po hode odpíše, čo sa spotrebovalo. Oceľ, kosť, hodváb a ďalšie špeciálne suroviny majú vo výrobku účinok z našej tabuľky; oprava vezme surovinu, z ktorej vec je.

**Tvrz** – založenie alebo kúpa, 33 stavieb z Príručky aj vlastné, sklad, pokladnica, stáda, najatí ľudia a ich týždenná práca, údržba, udalosti a bitka kolo po kole. Obraz tvrze rastie so stavbami a mení sa s dennou dobou, ročným obdobím aj počasím.

**Knihy** – Zboží, Talenty, Kouzla, Pravidla, Tvrz, Kronika, Počasí, Postavy a Nastavení. Zboží vie filtrovať, nakupovať z mešca, zjednávať a ukázať, na čo máš a čo vieš vyrobiť.

**Postavy** – viac postáv, sprievodca tvorbou postavy vrátane kúziel a výbavy, zálohy do súboru alebo zdieľaním. Hotová postava zo starej appky alebo z iného zariadenia sa načíta skopírovaným textom alebo zo súboru.

Ďalej: hľadanie čohokoľvek jedným poľom (aj bez diakritiky, s preklepom a po slovensky), krok späť pre každú zmenu, kronika toho, čo sa stalo, svetlý vzhľad Pergamen a tmavý Noc u ohně.

**Družina** – spoločná karta pre celý stôl: tábor s erbami, spoločný deň, počasie a terén, úkoly, truhla, tvrz a kronika. Čo zmení jeden, vidia ostatní hneď; bez signálu sa hrá ďalej a po návrate sa všetko zladí. Veci a mince sa podávajú ťuknutím, lup sa dá rozdať všetkým naraz. Postavu, ktorú už máš, privedieš rovno pri vstupe alebo neskôr z karty družiny. Vypravěč vidí celé postavy hráčov aj s inventárom, dáva korisť (aj tajne), posúva čas a má vlastné poznámky. Pri každej veci aj pri celom batohu, minciach, temnom tajomstve, vzťahoch a zápiskoch si hráč vyberie, kto ich vidí: družina, len Vypravěč, alebo len on.

**Korunní svědci** – naša družina hotová na jedno ťuknutie: dátum, ročné obdobie a osem mesiacov príbehu v Kronike. Založí ju jeden, ostatní prídu na pozvánku so svojimi postavami. Dni sa v nej počítajú podľa kalendára (od 1. Jarazrodu po 46. Zimyskonu) a s novým mesiacom sa zmení ročné obdobie.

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

Medzi testami sú aj náhodné hry družiny: niekoľko zariadení naraz míňa, dáva si veci, stráca signál a na konci musia mať všetky to isté. Po zmene v `src/party/`, `src/state/party.js` alebo `server/` ich pusti viac:

```powershell
$env:GAMES=100; node --test tests/party.games.test.js; $env:GAMES=$null
```

Webový build je aj inštalovateľná appka (PWA): pri prvom otvorení sa uloží do zariadenia a ďalej funguje bez internetu. Prehliadač na to vyžaduje `https` alebo `localhost`.

Server družiny beží aj na vlastnom počítači, bez účtu a bez internetu. Zostavený web aj so serverom na `http://localhost:8787` (po novom builde ho reštartuj):

```powershell
npm run build
npm run dev:server
```

Pri vývoji nechaj `npm run dev:server` bežať a v druhom termináli spusti `npm run dev`; Vite mu posiela všetko z `/api`. Test na skutočnom jadre Cloudflare (po `npm run build`) overí server aj to, že sa celý web dá uložiť na hranie bez signálu:

```powershell
npm run test:server
```

Nasadený server prejde tými istými testami; skúšobné družiny po sebe zmažú:

```powershell
$env:PARTY_URL = 'https://zz-denik.<meno>.workers.dev'; npm run test:server; Remove-Item Env:PARTY_URL
```

## Ako je to poskladané

| Priečinok | Čo v ňom je |
|---|---|
| `src/rules/` | Pravidlá hry ako čisté funkcie, bez Reactu. Každé má testy v `tests/`. |
| `src/data/` | Tabuľky: kritické zranenia, magické nehody, počasie, rody, povolania, text pravidiel. |
| `src/state/` | Stav a ukladanie; `actions/` sú zmeny postavy (hod, zásah, odpočinok, nákup…). |
| `src/party/` | Družina bez obrazovky: správy, zlučovanie zmien, spojenie, pozvánky a čo kto smie vidieť. |
| `server/` | Server družiny pre Cloudflare Workers; `party.js` sú pravidlá, `worker.js` napojenie na Cloudflare. |
| `src/screens/`, `src/layers/`, `src/parts/` | Stránky, vysúvacie listy a ich spoločné časti. |
| `src/ui/`, `src/dice3d/` | Vlastné prvky, ikony, zvuky a kocky vo WebGL. |
| `src/shell/`, `src/native/` | Hlavička, navigácia, vrstvy; vibrácie, súbory, skratky, displej, offline. |
| `src/goods/`, `src/context/` | Zboží (filtre, účinky) a načítanie katalógu. |
| `scripts/` | Zoštíhlenie katalógu, offline režim, import dokumentov, kreslenie grafiky. |

Ikony appky, úvodnú obrazovku, papier aj rezané okraje kreslí `node scripts/build_art.mjs` z vlastných ciest. V appke nie sú cudzie obrázky ani knižnica ikon.

## Družina a server

Postavy žijú v zariadeniach hráčov, server drží ich kópiu a spoločné listy. Preto sa dá hrať aj bez signálu a pri výpadku servera sa nič nestratí.

```mermaid
flowchart LR
    A["Android appka"] <-->|"zmeny naživo"| K
    W["Web, iPhone, počítač"] <-->|"zmeny naživo"| K
    V["Vypravěč"] <-->|"zmeny naživo"| K
    K["Cloudflare Worker<br/>web appky a /api"] <--> D[("Durable Object<br/>jedna družina = jedna databáza")]
```

| Spoločný list | Čo v ňom je | Kto ho mení |
|---|---|---|
| Svet | deň (s kalendárom dátum), čtvrtden, počasie, ročné obdobie, terén | každý, alebo len Vypravěč (Lidé → Kdo posouvá čas a počasí) |
| Úkoly | čo má družina pred sebou, aj s počítadlami | každý |
| Truhla | spoločné veci a mince | každý |
| Tvrz | stavby, sklad, pokladňa, ľudia, týždne | každý, kto v nej býva |
| Kronika | príchody, truhla, splnené úkoly, vlastné zápisy | píše sa sama, zápis pridá každý |
| Příběh | čo družina zažila skôr, než prišla do appky | každý opraví alebo vyškrtne zápis |
| Poznámky Vypravěče | príprava na hru | len Vypravěč; hráčom ich server nepošle |
| Postava | celý denník jednej postavy | len jej hráč; ostatní dostanú orezaný pohľad |

- **Skryté veci** server spoluhráčom vôbec nepošle, nie sú len schované na obrazovke (`src/party/privacy.js`). Kto server prevádzkuje, ten sa však do databázy technicky dostane.
- **Zmeny naraz:** zariadenie posiela len rozdiel oproti tomu, čo server potvrdil. Keď medzitým to isté zmenil niekto iný, zlúčia sa po poliach (`src/party/merge.js`). Vec sa pozná podľa svojho čísla, nech je v batohu alebo v ruke, a z hromádky sa započíta, čo hráč minul, aj čo k nej dostal (`src/party/things.js`). Príspevky do úkolov, skladu a pokladne sa sčítajú.
- **Odchod postavy:** kto postavu z družiny vyberie, tomu ostane v zariadení. Server si jej posledné znenie odloží len preňho, aby sa vrátila aj s tým, čo jej medzitým dali; zmaže ho, keď hráč odíde alebo sa družina skončí.
- **Príbeh Korunných svedkov** je v `src/data/korunniSvedci.js`, po mesiacoch a dňoch. Do družiny sa skopíruje pri založení; neskoršia zmena súboru už založenú družinu nezmení, tam sa zápis opraví ťuknutím v Kronike. Dĺžky mesiacov sú v `src/rules/calendar.js`.
- **Podávanie** vecí a mincí robí server v jednom kroku na oboch stranách, takže sa nič nezdvojí ani nestratí, ani keď má druhý vypnutý telefón.
- **Vstup** je na odkaz, QR alebo kód zo 16 znakov, bez účtov a hesiel. Kto stratí telefón, dostane od Vypravěče alebo zakladateľa kód na návrat (Lidé → Ztratil telefon). Taký kód otvorí aj veci „jen já“, preto sa jeho vydanie zapíše do spoločnej kroniky.

### Nasadenie zadarmo

Web aj server bežia spolu na jednej adrese v bezplatnom pláne [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/). Karta sa pri registrácii nezadáva a po prekročení limitu sa nič neúčtuje, len do polnoci UTC čaká synchronizácia.

| Denný limit zadarmo | Koľko minie družina |
|---|---|
| 100 000 požiadaviek; 20 prijatých správ je jedna | 6 ľudí po 1000 zmenách = 300 |
| 100 000 zapísaných riadkov | 6 ľudí po 1000 zmenách = rádovo 10 000 |
| 13 000 GB-s behu | jedna družina ani za celých 24 hodín neminie viac než 11 060 |
| 5 GB databázy spolu | jedna družina jednotky MB |

Web samotný je bez limitu. Čísla sú z [dokumentácie Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).

**Z počítača.** Založ si účet na [dash.cloudflare.com](https://dash.cloudflare.com/sign-up), potvrď e-mail a v priečinku `zz-denik` sa raz prihlás. Nástroju stačí prístup k Workers, platby ani iné služby nepotrebuje:

```powershell
npx wrangler login --scopes account:read user:read workers:write workers_scripts:write workers_tail:read
```

Potom web zostav a nahraj. Pri prvom raze si Wrangler vypýta meno pre `workers.dev`, bude súčasťou adresy:

```powershell
npm run deploy
```

Na konci vypíše adresu `https://zz-denik.<meno>.workers.dev`. (Úplne nová adresa prvé minúty hlási chybu zabezpečenia, kým dostane certifikát.) Otvor ju, ťukni na **Hrajeme v družině**, založ družinu a ostatným pošli pozvánku. Rovnakým príkazom sa nahráva každá ďalšia verzia, databáza ostáva.

**Automaticky z GitHubu.** V Cloudflare zvoľ Workers & Pages → Create → Import a repository a nastav: Project name `zz-denik`, Root directory `zz-denik`, Build command `npm run build`, Deploy command `npx wrangler deploy`. Nová verzia sa potom nasadí po každom pushi do zvolenej vetvy.

**APK a adresa servera.** Hráč ju nepotrebuje poznať, je v pozvánke. Aby ju appka vedela aj pri zakladaní družiny, pridaj v GitHube premennú `PARTY_SERVER` s celou adresou (Settings → Secrets and variables → Actions → Variables) a nechaj zostaviť nové APK.

**iPhone.** Pozvánku otvor v Safari a skopíruj z nej odkaz. Potom daj Sdílet → Přidat na plochu, otvor denník z plochy, zvoľ Hrajeme v družině → Mám pozvánku a vlož ho. Safari a denník na ploche majú každý svoje postavy.

**Odkaz v Messengeri** a podobných appkách sa otvorí v ich vlastnom okne a denník by ostal len v ňom. Pozvánka na to upozorní a dá odkaz skopírovať do bežného prehliadača.

**Keď niečo nejde:** `npx wrangler tail` ukazuje chyby servera naživo. Na jednom serveri sa dá založiť 20 družín (`MAX_PARTIES` vo `wrangler.jsonc`), aby cudzí človek nezaplnil úložisko.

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

Všetko je v zariadení, v `localStorage`. Kto hrá v družine, toho postava a spoločné listy sú aj na jej serveri (`fl_party` si pamätá, čo už tam je). Postavy (`fl_characters`) sa zapisujú 400 ms po poslednej zmene a hneď pri odchode appky do pozadia, pred prepnutím, vytvorením, zmazaním, importom či exportom. Bodka pri mene v hlavičke svieti, kým zmena nie je zapísaná. Keď je denník otvorený v dvoch oknách, preberú si zmeny navzájom.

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

Workflow `.github/workflows/android-build.yml` (v koreni repa) zostaví APK pri každom pushi, ktorý mení `zz-denik/` (v ktorejkoľvek vetve), pri pushi tagu `v*` aj ručne (Actions → Build Android APK → Run workflow). Hotové APK si potom sám vyskúša v emulátoroch s Androidom 14, 15 a 16: nainštaluje ho vedľa starej 1.8.6, prenesie z nej zálohu, skopíruje a vloží vlastnú, prejde strany, hodí plochými aj 3D kockami, skúsi tlačidlo Späť, skratku z ikony, otočenie a reštart (`.github/scripts/try-apk.mjs`). Nakoniec otvorí pozvánku, vstúpi do družiny na skúšobnom serveri a vymení si zmeny s Vypravěčom bez obrazovky (`.github/scripts/narrator.mjs`). Obrazovka z konca je tiež v Artifacts. Keď skúška neprejde, raz sa zopakuje v čerstvom emulátore.

- **Posledný build:** GitHub → záložka **Actions** → posledný úspešný beh *Build Android APK* → sekcia **Artifacts** → `ZZ-Denik-<verzia>` (zip s APK, drží sa 30 dní).
- **Vydanie:** po pushi tagu, napr. `git tag v2.1.0 && git push origin v2.1.0`, vznikne **Release** s priloženým `ZZ-Denik-<verzia>.apk`. Tag musí sedieť s verziou v `package.json`. Daj ho na commit, ktorého skúška v emulátoroch vo vetve prešla; pri tagu sa už len zostaví a vydá.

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
- Cloudflare Workers a Durable Objects so SQLite (server družiny)
- WebGL bez knižnice (kocky), Web Audio (zvuky)
- Písma Alegreya, Alegreya Sans a Grenze Gotisch, pribalené v appke
- Node.js katalógový backend

## Zmeny

Kompletný prehľad opráv a nových funkcií je v [CHANGELOG.md](CHANGELOG.md).
