# ZZ Denník – návrh ďalších vylepšení

Stav: `main` @ `570d8d7` (jednotný model predmetu, hod na zbroj, krytie, platby z mešca).
Náročnosť: **S** = pár hodín, **M** = deň, **L** = viac dní.

---

## 1. Výber výbavy do prázdneho slotu (tvoj návrh) – **M**

Ťuknutie na prázdny slot **Zbroj / Helma / Štít / Zbraň N** (alebo na tlačidlo „Vybrat“) otvorí
spodný panel. Panel má tri časti v tomto poradí:

### a) Z batohu
- Predmety z batohu, ktoré sa do slotu hodia (podľa druhu predmetu).
- Pri každom: názov, stav (`zbroj 5/6 · poškozeno`), vlastnosti a tlačidlo **Nasadit**.
- Ak niečo v slote je, pôvodný kus ide celý do batohu (ako teraz).
- Prázdna časť sa nezobrazí.

### b) Z katalógu (rovnako ako v Zboží)
- Iba príslušná kategória: zbroj na telo / helmy / štíty / zbrane (zbrane s prepínačom **Nablízko | Střelné**).
- Vyhľadávanie, rýchle filtre (váha, dostupnosť, Homebrew, zranenie/hodnota zbroje), radenie podľa ceny alebo hodnoty.
- Karta položky ako v Zboží: názov, štatistiky, vlastnosti, cena.
- Dve tlačidlá:
  - **Koupit** – zaplatí z mešca (pri nedostatku ukáže koľko chýba), predmet nasadí.
  - **Zdarma** – korisť, dar, štartovná výbava.
- Zdieľaný komponent s Zboží (`CatalogItemCard` + filtre), aby sa vzhľad a filtre neodlišovali.

### c) Vlastný predmet od nuly
- Tlačidlo **Vlastní zbroj / helma / štít / zbraň** otvorí existujúci editor predmetu s prázdnym predmetom
  daného druhu.
- Nastaviť sa dá všetko: názov, hodnota a MAX, zranenie, dosah, ruky, strelná áno/nie, váha, cena, vlastnosti
  (`MRŠTNOST -1`, `Třída zbroje 3 proti šípům…`) a poznámky (materiál, pôvod).
- Náhľad účinkov vlastností sa ukáže hneď (už funguje v editore).

### Rovnaký panel aj v batohu
- **+ Přidat předmět** v inventári otvorí ten istý panel bez filtra slotu (všetky kategórie) → predmet ide do batohu.
- Ručné písanie názvu do riadku batohu ostane, ale prázdne riadky/sloty sa môžu zrušiť – batoh by bol len zoznam
  predmetov + tlačidlo pridať (menej skrolovania na mobile).

---

## 2. Boj

| # | Návrh | Náročnosť |
|---|---|---|
| 2.1 | **Kritické zranenie zo zásahu**: keď Sila padne na 0, dialóg zásahu rovno ponúkne hod na tabuľku podľa typu útoku (sečné / bodné / tupé – tabuľky už v appke sú) a zapíše výsledok do denníka. | S |
| 2.2 | **Vlastnosti zbraní mechanicky**: krytie zbraňou bez vlastnosti *odrážecí* s postihom (FL: −2), *zahnutá* ako možnosť odzbrojenia, *tupá* ako typ útoku pre kritické zranenia. Treba potvrdiť pravidlá. | M |
| 2.3 | **Šípy po streľbe**: po strelnom útoku ponúknuť hod kockou zdroja šípov (zdroj už v appke je). | S |
| 2.4 | **Oprava výbavy**: tlačidlo *Opravit* pri poškodenom predmete → hod na Řemesla + kocka z talentu podľa homebrew „Vylepšená výroba“ (k6/k8/k10/k12 za úroveň navyše); úspech vráti hodnotu na MAX. | M |
| 2.5 | **Typ útoku z vlastností zbrane**: útok predvyplní sečný/bodný/tupý podľa vlastností zbrane (pre kritické zranenia súpera). | S |

## 3. Výbava a inventár

| # | Návrh | Náročnosť |
|---|---|---|
| 3.1 | **Zvieratá na jednotnom modeli**: inventár koňa/mulice ako batoh postavy (počty kusov, úprava), presun predmetu postava ↔ zviera jedným ťuknutím. | M |
| 3.2 | **Rýchly presun zbraní**: prehodenie poradia slotov zbraní a označenie hlavnej zbrane pre útok. | S |
| 3.3 | **História mešca**: posledné nákupy a príjmy s možnosťou vrátiť nákup (peniaze späť, predmet preč). | S |
| 3.4 | **Súhrn modifikátorov** v hlavičke (napr. „Zbroj 7 · MRŠTNOST −1“) – rýchly prehľad v hre. | S |

## 4. Kúzla a zdroje

| # | Návrh | Náročnosť |
|---|---|---|
| 4.1 | **Škola Živlov**: potrebujem správny `KouzlaPrintElement.docx` (súčasný obsahuje Symboliku). | S, po dodaní súboru |
| 4.2 | **Ľad** má v katalógu prázdnu školu → doplniť, aby fungoval filter podľa školy. | S |
| 4.3 | Aktualizovať `Pravidla – homebrew změny` a talenty v `import_files` podľa tvojich References (sú novšie). | S |

## 5. Technické

| # | Návrh | Náročnosť |
|---|---|---|
| 5.1 | **APK cez GitHub Actions** (build pri tagu, APK v Releases) a odstrániť APK z repa – klon má teraz ~45 MB. | M |
| 5.2 | Rozdeliť `app.jsx` (1 400 riadkov): stav postavy do hooku/reduceru, boj a obchod do vlastných modulov. | M |
| 5.3 | Katalóg (~440 kB) načítať až pri prvom použití → rýchlejší štart na slabších telefónoch. | S |
| 5.4 | ESLint + testy aj pre migráciu a kúzla v `npm test`; spúšťať pri každom pushi. | S |

---

## Odporúčané poradie

1. **Výber výbavy do slotu** (sekcia 1) – najväčší prínos pri hraní, stavia na tom, čo už je hotové.
2. **Kritické zranenie zo zásahu** (2.1) a **Šípy po streľbe** (2.3) – malé, ale v boji často používané.
3. **Oprava výbavy** (2.4) – uzavrie cyklus poškodenie → oprava.
4. **Zvieratá na jednotnom modeli** (3.1).
5. Technické veci (5.1 – APK v Releases) kedykoľvek popri tom.

## Otázky pred implementáciou

1. Má **Zdarma** v katalógu zostať, alebo má byť nasadenie z katalógu vždy nákup?
2. Krytie zbraňou bez vlastnosti *odrážecí*: chceš postih −2 podľa pravidiel FL?
3. Oprava: platí homebrew „Vylepšená výroba“ aj pre opravu (obtiažnosť rastie s počtom kociek nad pôvodný stav)?
4. Batoh: zrušiť prázdne riadky a nechať len zoznam + „Přidat předmět“?
