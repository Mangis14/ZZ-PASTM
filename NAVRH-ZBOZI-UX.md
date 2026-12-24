# ZZ Denník – návrh UI/UX pre Zboží

Podklad: prechod sekcie Zboží v mobilnom zobrazení (375 × 812) a kód `src/ZboziSection.jsx`.
Náročnosť: **S** = pár hodín, **M** = deň, **L** = viac dní.

---

## 1. Čo dnes brzdí

| # | Problém | Prečo to vadí |
|---|---|---|
| 1 | **Filtre sú hneď otvorené** a zaberú celú prvú obrazovku (Cesta mnoha věcí, Váha, Dostupnosť). Prvý predmet je až pod okrajom. | Na telefóne treba vždy najprv skrolovať. |
| 2 | **Zbalená karta neukazuje dôležité hodnoty** – pri meči nevidno bonus ani zranenie, pri zbroji hodnotu zbroje, pri výbave účinok. Treba rozbaľovať kartu po karte. | Porovnať dve zbrane = rozbaliť obe a skrolovať medzi nimi. |
| 3 | **Predmety bez číselnej ceny rozbijú riadok** – Válečný luk („dvojnásobná“) úplne stratí meno, „Poskvrněné …“ je orezané. | Niektoré položky sa nedajú prečítať. |
| 4 | **Predvolené radenie podľa ceny** dá na začiatok zoznamu práve tieto podivné položky bez ceny. Nedá sa radiť podľa názvu ani hodnôt (bonus, zranenie, zbroj). | Začiatok zoznamu je najmenej užitočný. |
| 5 | **Rozbalená karta** je dlhý stĺpec „Pole: hodnota“ a pod ním až 4 rovnocenné veľké tlačidlá (Do batohu, Do košíku, Koupit & Vybavit, Vyrobit). | Nie je jasné, čo je hlavná akcia; karta je veľmi vysoká. |
| 6 | **Výber kategórie** je veľká mriežka, ktorá odsunie obsah. **Späť / Escape pri otvorenom výbere vyhodí zo Zboží do Denníka** (chyba). | Zbytočne veľa ťukania; chyba v navigácii. |
| 7 | **Všetkých 244 kariet má detail v DOM** (aj zbalené). | Na slabších telefónoch spomaľuje skrolovanie a písanie do hľadania. |
| 8 | **Cesta mnoha věcí** je na najlepšom mieste aj pre postavy, ktoré talent nemajú. | Zaberá miesto väčšine hráčov. |
| 9 | **Appka nevie, čo si môžeš dovoliť alebo čo už máš** – cena je rovnaká, či máš v mešci 1 st alebo 100 zl. | Treba to počítať v hlave. |

---

## 2. Návrh

### 2.1 Hlavička: hľadanie hore, filtre v paneli — **S**
- Prilepená hlavička: **pole hľadania · tlačidlo Filtre (s počtom aktívnych) · radenie**.
- **Kategórie ako vodorovné „čipy“** pod hľadaním (Vše · Zboží · Nablízko · Střelné · Zbroj · Oblečení · Suroviny · Lektvary · Služby), dá sa ich vybrať viac. Nahradí veľkú mriežku.
- **Rýchle čipy**: *Můžu vyrobit* · *Na co mám* (cena ≤ mešec) · *Mám v batohu* · *Homebrew*.
- **Všetky ostatné filtre v spodnom paneli** (Váha, Dostupnosť, Talent, Materiál, Zbroj, Zranění, Ruce, Čas, Cesta mnoha věcí). Panel sa zavrie Späť / Escape a ukáže „Zobraziť 37 výsledkov“.
- **Cesta mnoha věcí** sa ukáže medzi rýchlymi čipmi iba postave s týmto talentom a stupeň sa predvyplní podľa talentu.

### 2.2 Riadok zoznamu s hlavnými hodnotami — **S**
Zbalený riadok ukáže to, podľa čoho sa vyberá, podľa kategórie:

| Kategória | Druhý riadok pod názvom |
|---|---|
| Zbraně nablízko | `+2 · zran. 2 · Paže · 1 ruka` + vlastnosti skratkou (sečná, bodná) |
| Střelné zbraně | `+2 · zran. 1 · Dlouhá · 2 ruce` |
| Zbroj | `zbroj 4 · MRŠTNOST −1` |
| Zboží, Oblečení, Lektvary | prvá veta účinku (jeden riadok, „…“) |
| Suroviny | efekt skratkou („nahrádza železo · −2 · +1“) |
| Služby | cena za jednotku („1 st / denně“) |

- **Názov sa zalomí na 2 riadky**, nikdy ho nevytlačí cena.
- **Cena** ako malý štítok `1,2 zl` (farba mince); bez ceny „—“; pri jednotke „/ denně“. Keď na ňu nemáš, štítok je červený.
- **Štítky**: *Homebrew* (malý), *v batohu 2×*.

### 2.3 Detail ako spodný panel namiesto rozbaľovania — **M**
Ťuknutie na riadok otvorí panel (ako výber výbavy), zoznam ostane na mieste:
- **Hlavička**: názov, kategória, cena (aj „v mešci máš 4 zl 2 st“).
- **Mriežka hodnôt** (2–3 stĺpce dlaždíc): Bonus · Zranenie · Dosah · Ruky · Váha · Dostupnosť (pri zbroji Zbroj · Postih).
- **Vlastnosti a účinok** – každý text iba raz.
- **Výroba** (ak má recept): suroviny s ✓/✗ podľa batohu, talent, čas, náradie a tlačidlo *Vyrobit*.
- **Akcie**: jedna hlavná podľa druhu predmetu – zbraň/zbroj **Koupit a nasadit**, inak **Koupit** – a pod ňou menšie *Do košíku* · *Zdarma do batohu* · *Vyrobit*.
- Späť / Escape zavrie panel, nie celú sekciu.

### 2.4 Radenie — **S**
*Shoda* (pri hľadaní) · *Název* · *Cena ↑ / ↓* · *Hodnota* (bonus, zranenie, zbroj – v zbraniach a zbrojách). Položky bez ceny vždy na koniec.

### 2.5 Porovnanie predmetov — **M**
Dlhé podržanie (alebo ikonka) na 2–3 zbraniach či zbrojach → **tabuľka vedľa seba**: bonus, zranenie, dosah, ruky, váha, cena, vlastnosti; najlepšia hodnota zvýraznená. Rýchle rozhodnutie „kúpiť dlhý alebo široký meč?“.

### 2.6 Mešec a košík — **S**
- V hlavičke Zboží zostatok mešca.
- Košík ukáže „po nákupe zostane …“ a pri nedostatku peňazí to povie skôr, než ťukneš na Zaplatiť.

### 2.7 Výkon — **S**
- Detail sa vytvorí až pri otvorení (nie 244× dopredu).
- Zoznam po 40 položkách + „Zobraziť ďalšie“ (alebo plynulé načítanie pri skrolovaní).

### 2.8 Chyby, ktoré opraviť hneď — **S**
- Späť / Escape pri otvorenom výbere kategórie nesmie opustiť Zboží.
- Riadok bez číselnej ceny nesmie stratiť názov.

---

## 3. Odporúčané poradie

1. **Rýchle výhry (S)**: 2.8 chyby, 2.2 hodnoty v riadku, 2.1 filtre do panelu a čipy kategórií, 2.4 radenie, 2.7 výkon.
2. **Detail ako panel (M)** 2.3 + mešec 2.6.
3. **Porovnanie (M)** 2.5.

## 4. Otázky

1. Detail ako spodný panel (2.3), alebo ponechať rozbaľovanie karty a len ho prerobiť (hodnoty v mriežke, jedna hlavná akcia)?
2. Hlavná akcia pri zbrani a zbroji: **Koupit a nasadit**, alebo **Koupit** (do batohu)?
3. Chceš rýchly čip **Na co mám** (len položky, na ktoré máš v mešci)?
