# ZZ Denník – assessment (stav k 15. 12. 2026)

Repo: `Mangis14/ZZ-PASTM`, vetva `main` @ `9d0cb40` (Merge PR #6 *claude/ui-polish*).
Testované: kód a lokálny dev server v mobilnom zobrazení (375 × 812).

---

## 1. Zhrnutie

| Oblasť | Stav |
|---|---|
| Build z čistého klonu | ❌ **Nejde** – chýba `backend/data/catalog.json` (je v `.gitignore`) |
| Zbroj – nastavenie hodnoty / maxima | ❌ Potvrdené 2 chyby (pole MAX, ručne zadaná zbroj zaseknutá na 1/1) |
| Zbroj – poškodenie v boji | ⚠️ Neexistuje žiadny výpočet – iba ručné −/+ |
| Zbrane – poškodenie (push) | ⚠️ Kocky vybavenia s jednotkou sa nikde neprepíšu do bonusu zbrane |
| Inventár ↔ zbrane ↔ zbroj | ❌ Pri presune sa stratí všetko okrem mena a váhy; opätovné nasadenie zbroj „opraví“ |
| Katalóg Zboží | ✅ Dobrý (244 položiek, opravy podľa Průvodce hráče fungujú) |
| Zdroje Kúziel | ⚠️ Škola Živlov chýba, Ľad nemá priradenú školu |

**Dôležité:** `main` už obsahuje nevydané zmeny nad 1.8.6 (CHANGELOG → *Unreleased*): zbroj a zbrane majú
AKTUÁLNE/MAX hodnotu s −/+ (komponent `GearStat`). To je pokus o opravu tvojho known issue, ale má vlastné chyby (nižšie).
Tvoje APK 1.8.6 tieto zmeny ešte nemá.

---

## 2. Architektúra v skratke

- **React 18 + Vite 5 + Tailwind**, Android/iOS cez **Capacitor 8**. Žiadny TypeScript, žiadne testy.
- Celý stav postavy je jeden objekt `char` v `src/app.jsx` (1 405 riadkov), ukladá sa do `localStorage`
  (`fl_characters`) s 1 s debounce. Úpravy idú cez `updateDeep(section, index, field, value)`.
- Migrácia starých postáv = plytký merge s `defaultCharacter` (`app.jsx:277`), bez verzie schémy.
- Katalóg (zboží, talenty, kúzla) sa generuje z `.docx` v `import_files/` skriptom `backend/importCatalog.js`
  do `backend/data/catalog.json`, ktorý sa pribalí do aplikácie. Na webe sa skúša `/api/catalog/bootstrap`
  (Node backend), v Android appke sa berie vždy pribalený JSON.
- Hlavný bundle má 721 kB (z toho ~440 kB katalóg).

Kľúčové súbory pre túto tému:

| Súbor | Čo robí |
|---|---|
| `src/components/sheet/SheetCombat.jsx` | Sloty Zbroj / Helma / Štít a zbrane, odloženie do batohu |
| `src/components/common/GearStat.jsx` | Ovládač AKTUÁLNE / MAX s −/+ |
| `src/components/sheet/SheetInventory.jsx` | Inventár, stohy, nasadenie z batohu, výmena |
| `src/app.jsx` | `addItemToInventory`, `equipItemDirectly` (Zboží → Koupit & Vybavit), útok, váha |
| `src/utils/items.js`, `src/utils/combat.js` | Váha, stohy, výpočet zranenia útoku |

---

## 3. Nálezy – Zbroj a zbrane (tvoj known issue č. 1)

### 3.1 ❌ Pole MAX sa nedá prepísať na reálnu hodnotu — *potvrdené v prehliadači*
`GearStat.jsx:56-67`. Hodnota poľa je `storedMax ?? current`. Keď pole vymažeš, max sa uloží ako prázdny
a pole okamžite znova ukáže aktuálnu hodnotu. Ďalšie písanie sa pripojí za ňu.

> Test: Tvrzená kožená zbroj 4/4 → vymazať MAX → v poli je znova „4“ → napíšem „10“ → **MAX = 410**.

Navyše: keď sa píše číslo, ktoré je počas písania menšie ako aktuálna hodnota (napr. prvá číslica „1“ z „10“),
aktuálna hodnota sa natrvalo zníži na 1 (`GearStat.jsx:66`).

### 3.2 ❌ Ručne zadaná zbroj/helma/štít sa zasekne na 1/1 — *potvrdené*
`GearStat.jsx:72-73`. Bez uloženého maxima sa max rovná aktuálnej hodnote, takže „+“ je hneď zablokované.
Zbroj, ktorá nie je z katalógu, sa tak dá nastaviť iba na 1 (alebo cez chybné pole MAX vyššie).
Aktuálnu hodnotu sa nedá ani priamo napísať, ide to iba cez −/+.

### 3.3 ⚠️ Poškodenie zbroje sa nepočíta vôbec
V kóde nie je žiadny „hod na zbroj“ ani zásah. Zníženie hodnoty zbroje je iba ručné „−“.
Chýba teda to, čo by appka mala robiť podľa pravidiel:
- hod toľkými kockami, aká je hodnota zbroje (+ helma), každá 6 zníži zranenie o 1, každá 1 zníži hodnotu zbroje o 1;
- homebrew/katalógové výnimky zo Zboží: *Kroužková košile* „třída zbroje 3 proti šípům a bodnutí“,
  *Šupinová* „1/2 proti bodnutí“, *drevené šípy / foukačka* „zbroj se počítá za dvojnásobek“.

### 3.4 ⚠️ Poškodenie zbraní pri tlačení (push) sa ignoruje
`DiceRollerModal` správne zobrazí počet jednotiek na kockách vybavenia, ale `performCombatAttack`
(`app.jsx:1016-1031`) ich v `onResolve` nepoužije – bonus zbrane sa nezníži. To isté platí pre štít.

### 3.5 ⚠️ Vlastnosti zbroje sa stratia
Pri nasadení sa uloží iba meno, hodnota a váha (`SheetInventory.jsx:139-145`, `app.jsx:632-641`).
`MRŠTNOST -1`, `OSTRAŽITOST -2`, `Zimní oblečení`, ochrana proti šípom… sa nikde neuložia ani neaplikujú.
Pole `bonus` sa pri zbroji plní z `item.Bonus`, ktoré zbroj v katalógu nemá – je vždy prázdne.

### 3.6 ⚠️ Rozpoznanie slotu podľa názvu, dve rôzne verzie
Katalóg má pre všetky zbroje `subtype: "armor"`, takže slot (zbroj/helma/štít) sa háda z názvu – a na dvoch
miestach inak: `app.jsx:629-630` pozná „čelenka“, `SheetInventory.jsx:147-160` pozná „přilba“, „klobouk“.

---

## 4. Nálezy – synchronizácia inventár ↔ zbrane ↔ zbroj (known issue č. 2)

Hlavná príčina: **inventár ukladá iba `{ name, weight, qty }`**, sloty zbraní a zbroje majú iné polia
(`bonus`, `bonusMax`, `damage`, `range`, `note`, `rating`, `ratingMax`). Pri presune sa dáta nepresúvajú,
ale znova sa čítajú z katalógu podľa mena.

| # | Situácia | Výsledok | Kde |
|---|---|---|---|
| 4.1 | Zbroj/zbraň → „Do batohu“ | Uloží sa len meno + váha, stratí sa poškodenie, max, vlastnosti, úpravy | `SheetCombat.jsx:78-91` — *potvrdené* |
| 4.2 | Nasadenie z batohu | Hodnoty sa načítajú z katalógu → **poškodená zbroj je znova plná** (4/4) | `SheetInventory.jsx:129-145` — *potvrdené* |
| 4.3 | Výmena pri plnom slote | Vymenený kus ide do batohu len s menom a váhou | `SheetInventory.jsx:199-218` |
| 4.4 | Vlastný predmet (nie z katalógu) v batohu | Nemá tlačidlo Nasadiť – nedá sa vrátiť do slotu | `SheetInventory.jsx:253` |
| 4.5 | Zboží → „Koupit & Vybavit“ | Nič nezaplatí a **bez upozornenia prepíše** súčasnú zbroj; pri plných slotoch zbraní prepíše slot 1 | `app.jsx:615-667` — *potvrdené (s 0 mincami)* |
| 4.6 | Zvieratá (Soumar, kôň…) | Vlastný inventár bez počtu kusov a bez presunu postava ↔ zviera | `SheetMounts.jsx` |
| 4.7 | Sprievodca novou postavou | Štartovná výbava ide len do batohu ako meno + váha, nič sa nenasadí | `CharacterCreationWizard.jsx:535-541` |

Navyše UX na mobile: v riadku inventára zaberá miesto počet, cena, váha, Nasadiť a ✕ – z mena zostane
napr. „Tvrzen…“.

### Návrh riešenia: jeden objekt predmetu všade

```js
item = {
  id,                 // stabilné ID predmetu (nie index slotu)
  catalogId,          // odkaz do katalógu alebo null pre vlastný predmet
  name, kind,         // 'weapon' | 'armor' | 'helmet' | 'shield' | 'gear'
  qty, weight, price,
  // zbraň
  bonus, bonusMax, damage, range, hands, properties,
  // zbroj / helma / štít
  rating, ratingMax,
  modifiers: [{ target: 'agility', value: -1 }],   // MRŠTNOST -1 …
  protection: { arrows: 3, stab: 3 },              // výnimky proti typu útoku
  upgrades: [],       // homebrew suroviny „+1 k předmětu“, Železná šťáva…
  notes
}
```

- Sloty zbroje/zbraní aj inventár držia **ten istý objekt** – presun je iba presun, nič sa nečíta znova z katalógu.
- Katalóg sa použije iba pri vytvorení predmetu. Ručne zadaný predmet sa dá kedykoľvek „naviazať“ na katalóg.
- Stohovať sa dajú iba rovnaké nepoškodené kusy. Poškodený kus má vlastný riadok.
- Migrácia existujúcich postáv: staré sloty a inventár sa prevedú na nový tvar pri načítaní (+ `schemaVersion`).
- Slot sa určí z `kind` v katalógu (doplniť do importu `subtype: shield/helmet/body`), nie z mena.

---

## 5. Ďalšie nálezy

| Priorita | Nález |
|---|---|
| 🔴 | **Build z čistého klonu padá**: `src/context/CatalogContext.jsx:6` importuje `backend/data/catalog.json`, ktorý je v `.gitignore`. Treba najprv `npm run catalog:import`. Riešenie: commitnúť vygenerovaný katalóg alebo ho generovať v `prebuild`. |
| 🟠 | **Kúzla**: `KouzlaPrintElement.docx` obsahuje v skutočnosti text Symboliky (aj v tvojich References), a v repe je `KouzlaPrintSymbol.docx` jeho kópia. Škola Živlov v appke chýba. 18 kúziel Ľadu má prázdnu školu → filter podľa školy ich nezobrazí správne. |
| 🟡 | Tvoje References sú novšie ako zdroje v repe pri `Pravidla – homebrew změny` a `UpdatedGeneralTalentFormatted`. `Bohové` a `Kritické zranění` v repe nie sú vôbec (kritické zranenia sú napevno v `src/data/crit_tables.js`). |
| 🟡 | Mŕtve súbory: `src/data/zbozi_*.json` a `src/zbozi_data.json` sa nikde nepoužívajú a majú staré hodnoty (napr. Šavle zranenie 1). |
| 🟡 | APK súbory (6 × ~5 MB) sú commitnuté v koreni repa → klon má ~45 MB a padal na prerušenom spojení. Lepšie GitHub Releases. |
| 🟡 | Duplicitný kód: `parseWeightLocal` v `app.jsx:616` je kópia `parseWeight` z `utils/items.js`; logika nasadenia je na dvoch miestach. |
| ⚪ | Žiadne automatické testy. Pre výpočty (zranenie, zbroj, stohy, migrácia) by sa oplatili aspoň unit testy (Vitest). |

---

## 6. Navrhovaný postup

1. **Oprava buildu** (catalog.json) – aby sa dalo spoľahlivo buildovať APK. *Malé.*
2. **Jednotný model predmetu + migrácia** (sekcia 4) – základ pre všetko ďalšie. *Najväčší kus práce.*
3. **Prerobiť `GearStat`**: priamo zadateľná aktuálna hodnota aj MAX, bez skákania a orezávania počas písania. *Malé.*
4. **Hod na zbroj** v Boji: zbroj + helma, typ útoku (sečný/bodný/šíp), automatické zníženie hodnoty, tlačidlo Opraviť. *Stredné.*
5. **Poškodenie zbraní/štítu pri push** z výsledku hodu. *Malé.*
6. Vlastnosti zbroje (MRŠTNOST −1…) ako aktívne modifikátory pri hodoch. *Stredné.*
7. Koupit & Vybavit: zaplatiť + ponúknuť odloženie súčasnej zbroje do batohu. *Malé.*
8. Kúzla: dodať správny `KouzlaPrintElement.docx`, doplniť školu pre Ľad. *Závisí od zdroja.*

---

## 7. Otázky na teba (pravidlá)

1. **Helma + zbroj**: sčítavajú sa do jedného hodu (pravidlá FL), alebo chceš helmu riešiť zvlášť (napr. pri zásahu do hlavy z kritických zranení)?
2. **Komu ubudne hodnota** pri jednotke na hode na zbroj, keď máš zbroj aj helmu – hráč si vyberie, alebo najprv telo?
3. **Štít**: počítať ho ako bonus vybavenia pri kryte (a poškodzovať pri push), alebo inak?
4. **Koupit & Vybavit** má reálne strhávať peniaze z mešca (a čo keď nestačia)?
5. **Homebrew vylepšenia** zo Zboží (suroviny „+1 k předmětu“, Železná šťáva +1 ke zbroji, pavoučí hedvábí…) – chceš ich v appke ako vylepšenia predmetu, alebo stačí ručne prepísať MAX?
6. Chceš ponechať aj starý tvar dát kvôli importu záloh z 1.8.x, alebo stačí jednorazová migrácia pri načítaní?
