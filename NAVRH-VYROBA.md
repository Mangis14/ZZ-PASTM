# ZZ Denník – návrh výroby (crafting)

> **Stav:** implementované podľa sekcií 1–2 s predvolenými odpoveďami zo sekcie 4. Sekcia 3 (oprava, náradie ako predmety, posun času, jedy/lektvary, váha materiálu) zatiaľ nie.

Zdroj pravidiel: `References/Zboží.docx` (stĺpce Suroviny, Čas, Talent, Nářadí; tabuľky surovín a špeciálnych surovín),
`References/Pravidla – homebrew změny (reforged).docx` (Vylepšená výroba, Pouze jedna bonusová kostka za talent),
talenty Kovář, Koželuh, Krejčí, Lukař, Travič, Kuchař v katalógu.

---

## 1. Čo hráč uvidí

### Tlačidlo „Vyrobit“
- V **Zboží** pri každej položke, ktorá má vyplnené suroviny (zbrane, zbroje, väčšina výbavy, suroviny so stĺpcom *Zdroj*).
- Nový rýchly filter v Zboží: **Můžu vyrobit** – položky, na ktoré má postava talent a suroviny v batohu.

### Okno výroby (spodný panel, ako výber výbavy)
1. **Recept** – názov, čas, talent, náradie, výsledné hodnoty (bonus/zranenie/zbroj).
2. **Suroviny** – každá surovina s ✓/✗: *potrebuješ 1 železo · máš 3* (z batohu).
   - Pri „X nebo Y“ si vyberieš variant.
   - **Lepší materiál**: ak má postava v batohu špeciálnu surovinu, ktorá danú surovinu nahrádza
     (kované železo → železo, ocel → železo, lepená tvrzená useň → useň…), dá sa zvoliť. Okno ukáže
     postih k hodu a bonus k predmetu.
3. **Kvalita** podľa talentu (Kovář/Koželuh/Lukař): *Bežná* · *+1 (2× déle, −1)* od úrovne 2 · *+2 (4× déle, −2)* od úrovne 3.
   Krejčí namiesto bonusu: *2× cena* / *4× cena*.
4. **Palivo / pomôcky z batohu** (voliteľné): dřevěné uhlí / černé uhlí +1, koks +2 k Řemeslům (spotrebuje sa).
5. **Počet kusov** – koľko chceš najviac vyrobiť (obmedzené surovinami).
6. **Náradie** – zaškrtávacie „Mám nářadí: kovárna“ (appka náradie nesleduje).
7. **Súhrn hodu** – Síla + Řemesla + kocka talentu + bonusy − postihy → tlačidlo **Hodit na výrobu**.

### Po hode (cez existujúci hádzač, dá sa tlačiť)
- 0 úspechov: nič sa nevyrobí, suroviny ostanú (pravidlá FL: pri neúspechu sa suroviny nestratia – viď otázka 4).
- 1+ úspech: vyrobí sa 1 kus; **každý úspech navyše = ďalší kus**, ak na neho stačia suroviny (homebrew).
- Suroviny sa odpočítajú z batohu, hotové predmety pribudnú do batohu ako úplné predmety
  (s bonusom z materiálu a kvality v hodnote aj v MAX, poznámka *„Vyrobeno: ocel, kvalita +1“*).
- Hláška: *Vyrobeno 2× Dýka (ocel +2). Spotřebováno: 1 ocel, 1 useň. Čas: 2 dny.*

---

## 2. Pravidlá, ako ich appka počíta

| Pravidlo | Výpočet |
|---|---|
| Hod | Síla (aktuálna) + Řemesla + kocka talentu; postihy uberajú a bonusy pridávajú kocky dovednosti |
| Kocka talentu (Vylepšená výroba) | iba jedna kocka: úroveň 2 = k6, 3 = k8, 4 = k10, 5 = k12 (nahrádza sa, nesčíta) |
| Talent | aspoň úroveň 1 jedného z talentov v stĺpci Talent; „–“ = netreba |
| Suroviny | zlomky sa pri výrobe viacerých kusov sčítajú a **zaokrúhlia nahor**: 1 dýka (½ železa) = 1 železo, 2 dýky = 1 železo, 3 dýky = 2 železa |
| Lepší materiál | postih z efektu (−2/−4/−6/−8) **zmenšený o 1 za každú úroveň talentu nad požadovanú** (Kované železo vyžaduje Kovář 2: s Kovářom 3 je postih −1); bonus „+N k předmětu“ ide do bonusu zbrane / hodnoty zbroje aj do MAX; „+k8“ sa zapíše do poznámky ako artefaktová kocka |
| Kvalita z talentu | +1: čas ×2, −1 · +2: čas ×4, −2 (Krejčí: cena ×2/×4) |
| Palivo | dřevěné/černé uhlí +1, koks +2, spotrebuje sa 1 jednotka |
| Kusy navyše | každý úspech nad prvý = ďalší kus, kým stačia suroviny |
| Čas | zobrazí sa (napr. *jeden den × 2 kusy × kvalita*); appka čas sama neposúva |

### Suroviny v batohu
- Rozpoznávanie mien so skloňovaním: *železa → Železo, usně → Useň, látky → Látka, dřeva → Dřevo, kožešiny → Kožešina,
  kamene → Kámen, loje → Lůj, skla → Sklo, bylinky → Bylinky…*
- Jedna jednotka suroviny = 1 kus v batohu (stoh `3× Železo` = 3 jednotky).
- Suroviny, ktoré appka nevie rozpoznať (napr. *pero*, *50 pergamenů*), sa ukážu ako „ručne“ s políčkom *Mám*.

---

## 3. Mimo prvej verzie (neskôr)
- Oprava poškodeného predmetu (zatiaľ si nechal bokom).
- Sledovanie náradia a dielní (kovárna, koželužna) ako predmetov.
- Automatické posunutie času o čas výroby.
- Výroba jedov a lektvarov cez Traviča/Alchymistu (majú vlastné pravidlá s účinnosťou) – teraz sa správajú ako bežná výroba.
- Zmena váhy materiálom (hedvábí ½, meteoritové železo 2×) – v prvej verzii len v poznámke.

---

## 4. Otázky (do odpovede beriem predvolenú voľbu v zátvorke)

1. **„Kovář, Koželuh“** – stačí jeden z talentov, alebo treba oba? *(stačí jeden)*
2. **„snižuje se s úrovní talentu“** – o koľko? *(−1 za každú úroveň nad požadovanú)*
3. **Kvalita +1/+2 a lepší materiál naraz** – sčítajú sa? *(áno, bonusy aj postihy sa sčítajú)*
4. **Neúspešný hod** – stratia sa suroviny? *(nie)*
5. **Tlačenie hodu (push)** – povoliť? *(áno, ako pri iných hodoch)*

---

## 5. Technické rozdelenie (pre implementáciu)

1. `src/utils/crafting.js` + `tests/crafting.test.js` – čistá logika bez Reactu: parsovanie surovín a talentov,
   efekty špeciálnych surovín, plán výroby (čo chýba, čo sa spotrebuje, kocky, postihy, bonus predmetu),
   použitie výsledku hodu na postavu.
2. `src/components/crafting/CraftingModal.jsx` – okno výroby, napojenie na Zboží (tlačidlo, filter *Můžu vyrobit*),
   hod cez existujúci `startRoll` a zápis cez `updateChar`.
