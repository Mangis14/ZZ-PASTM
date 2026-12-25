# Porovnanie katalógu Zboží: dokument vs. aplikácia

*Dátum: 2026-12-15. Zdroj pravdy: `References/Zboží.docx` (bajtovo zhodný so `zz-denik/import_files/Zboží.docx` aj `zz-denik/backend/source-cache/import_files/Zboží.docx`). Aplikácia: `zz-denik/backend/data/catalog.json` v tvare, ktorý zobrazuje `legacyItemFromApi` (CatalogContext.jsx). Stav po opravách (cena Knihy podľa dokumentu, mena „zlaťák“ v `parsePrice`, jednotka ceny `per`, efekt zlúčených surovín v `effect`, účinok/efekt zobrazený raz).*

## 1. Súhrn

| Tabuľka v dokumente | Riadkov v dokumente | Položiek v aplikácii | Poznámka |
|---|---:|---:|---|
| Zboží | 55 | 55 | zopakovaná hlavička v tabuľke vynechaná |
| Zbraně nablízko | 25 | 25 |  |
| Střelné zbraně | 18 | 18 |  |
| Zbroj | 16 | 16 |  |
| Oblečení | 8 | 8 |  |
| Suroviny (základní) | 27 | 27 |  |
| Suroviny (speciální) | 64 | 60 | 4 riadky zlúčené so základnými surovinami (viď C) |
| Lektvary | 21 | 21 |  |
| Služby | 14 | 14 |  |
| **Spolu** | **248** | **244** | |

Položky v aplikácii podľa kategórie: Zboží 55, Zbraně nablízko 25, Střelné zbraně 18, Zbroj 16, Oblečení 8, Suroviny 87, Lektvary 21, Služby 14 (spolu 244).

| Skupina | Počet |
|---|---:|
| A – zámerné opravy (goodsCorrections) | 64 polí (41 záznamov: 59 polí + 5 premenovaní) |
| B – nezamýšľané rozdiely | 0 (0 v dátach, 0 len v zobrazení ceny) |
| C – chýbajúce / navyše / duplicity | 4 (0 chýba, 0 navyše, 4 zlúčené duplicity) |
| D – len formát | 484 výskytov (z toho 128 je iba cena v inej mene so správnym prepočtom) |
| E – opravy, ktoré už neplatia | 0 (+ 2 poznámky na revíziu) |

**Kontrola cien:** z 244 spárovaných riadkov má 241 číselnú cenu; všetky sedia po prepočte (zlatý = 10 st., meďák = 1/10 st.) – vrátane Knihy (10 st. = 1 zl., podľa dokumentu) a Hostiny („1 zlaťák“ = 1 zl.). Tri riadky nemajú číselnú cenu v dokumente ani v aplikácii (Válečný luk „dvojnásobná“, Poskvrněné maso prázdne, Hrubý chitin „–“). Ceny 4 zlúčených duplicít sú zhodné so základnými. Jednotka za cenou („1 denně“, „1 za hex“) je v dátach ako `price.per` a Zboží ju ukazuje za mincou; platí sa za jednu jednotku.

**Verdikt:** Katalóg v aplikácii zodpovedá dokumentu – okrem zámerných opráv (A) a formátu (D) nie je žiadny nezamýšľaný rozdiel; štyri suroviny zo speciálnej tabuľky sú zlúčené so základnými bez straty údajov (C).

## 2. Rozdiely

### A – Zámerné opravy

Dokument má stále hodnotu `from`, aplikácia ukazuje `to` z `goodsCorrections`. Hodnota v aplikácii je v zobrazenom tvare (napr. dostupnosť „Běžná“).

| Tabuľka | Položka | Pole | Hodnota v dokumente | Hodnota v aplikácii | Dôvod |
|---|---|---|---|---|---|
| Zboží | Brousek | Účinek | Pro kovové zbraně může být použit opravě, pokud chybí přesně 1 bod | Pro kovové zbraně může být použit k opravě, pokud chybí přesně 1 bod. | Chybějící předložka v účinku. |
| Zboží | Kniha | Suroviny | 50 pergamenů, 1/2 kůže\|dřeva | 50 pergamenů, 1/2 usně nebo dřeva | Nejasný zápis surovin („kůže\|dřeva“). |
| Zboží | Lepidlo | Dostupnost | běžké | Běžná | Překlep v dostupnosti. |
| Zboží | Olej, lampový | Suroviny | 1/4 loje nebo 2 Lnu | 1/4 loje nebo 1/2 lnu | Alternativa „2 Lnu“ (0,6 st.) byla dražší než olej (0,2 st.); Průvodce hráče uvádí jen 1/4 loje. |
| Zboží | Páčidlo | Dostupnost | (prázdne) | Běžná | Chyběla dostupnost, váha a výroba (bez váhy se nepočítalo do zatížení); doplněno podle Háku na lano (1 železo, 3 st.). |
| Zboží | Páčidlo | Váha | (prázdne) | Normální | Chyběla dostupnost, váha a výroba (bez váhy se nepočítalo do zatížení); doplněno podle Háku na lano (1 železo, 3 st.). |
| Zboží | Páčidlo | Suroviny | (prázdne) | 1 železo | Chyběla dostupnost, váha a výroba (bez váhy se nepočítalo do zatížení); doplněno podle Háku na lano (1 železo, 3 st.). |
| Zboží | Páčidlo | Čas | (prázdne) | čtvrtden | Chyběla dostupnost, váha a výroba (bez váhy se nepočítalo do zatížení); doplněno podle Háku na lano (1 železo, 3 st.). |
| Zboží | Páčidlo | Talent | (prázdne) | Kovář | Chyběla dostupnost, váha a výroba (bez váhy se nepočítalo do zatížení); doplněno podle Háku na lano (1 železo, 3 st.). |
| Zboží | Páčidlo | Nářadí | (prázdne) | kovárna | Chyběla dostupnost, váha a výroba (bez váhy se nepočítalo do zatížení); doplněno podle Háku na lano (1 železo, 3 st.). |
| Zbraně nablízko | Dlouhé kopí | Suroviny | 1/2 železa, 2 dřevo | 1/2 železa, 2 dřeva | Gramatika surovin. |
| Zbraně nablízko | Hůl | Ruce | 2 | 2 (krátká) | Chyběl dosah – podle Průvodce hráče (str. 101) má hůl vzdálenost Krátká jako kopí. |
| Zbraně nablízko | Odrážecí dýka | Talent | Kovář | Kovář (úroveň 3) | Požadovaná úroveň talentu byla zapsaná ve sloupci Nářadí. |
| Zbraně nablízko | Odrážecí dýka | Nářadí | kovárna, (kovář 3) | kovárna | Požadovaná úroveň talentu byla zapsaná ve sloupci Nářadí. |
| Zbraně nablízko | Píka | Suroviny | 1/2 železa, 2 dřevo | 1/2 železa, 2 dřeva | Gramatika surovin. |
| Zbraně nablízko | Šavle | Suroviny | 1 železa, 1/2 usně | 1 železo, 1/2 usně | Gramatika surovin; zranění podle Průvodce hráče (str. 101: 2). |
| Zbraně nablízko | Šavle | Zranění | 1 | 2 | Gramatika surovin; zranění podle Průvodce hráče (str. 101: 2). |
| Zbraně nablízko | Trojzubec | Suroviny | 1 železo, 1 dřeva | 1 železo, 1 dřevo | Gramatika surovin; zranění podle Průvodce hráče (str. 101: 2). |
| Zbraně nablízko | Trojzubec | Zranění | 1 | 2 | Gramatika surovin; zranění podle Průvodce hráče (str. 101: 2). |
| Zbraně nablízko | Velký dřevěný kyj | Vlastnosti | tupá, tupá | těžká, tupá | Zdvojená vlastnost; podle Průvodce hráče (str. 101: těžká, tupá). |
| Střelné zbraně | Dlouhý luk | Vlastnosti | (prázdne) | max dlouhá vzdálenost | Chyběl dostřel (Průvodce hráče str. 103: Dlouhá). |
| Střelné zbraně | Kompozitní kuše | Vlastnosti | nabíjení je dlouhá akce | max dlouhá vzdálenost, nabíjení je dlouhá akce | Chyběl dostřel (jako ostatní kuše). |
| Střelné zbraně | Kompozitní luk | Čas | 1 týden | jeden týden | Sjednocení zápisu úrovně talentu a času. |
| Střelné zbraně | Kompozitní luk | Talent | Lukař 3. | Lukař (úroveň 3) | Sjednocení zápisu úrovně talentu a času. |
| Střelné zbraně | Lehká kuše | Bonus | +2 | +1 | Chyběl dostřel; bonus podle Průvodce hráče (str. 103: +1, Dlouhá) – lehká kuše měla vyšší bonus než těžká. |
| Střelné zbraně | Lehká kuše | Vlastnosti | nabíjení je dlouhá akce | max dlouhá vzdálenost, nabíjení je dlouhá akce | Chyběl dostřel; bonus podle Průvodce hráče (str. 103: +1, Dlouhá) – lehká kuše měla vyšší bonus než těžká. |
| Střelné zbraně | Šipky dřevěný hrot | Předmět (názov) | Šipky dřevěný hrot | Šipky, dřevěný hrot | Sjednocení názvu. |
| Střelné zbraně | Šipky s jedem | Talent | Lukař, travič | Lukař, Travič | Velké písmeno u talentu; cena 1 st. nezahrnuje jed (3–5 st.). |
| Střelné zbraně | Šipky s jedem | Vlastnosti | Při zásahu otráví cíl | Při zásahu otráví cíl (cena nezahrnuje jed) | Velké písmeno u talentu; cena 1 st. nezahrnuje jed (3–5 st.). |
| Střelné zbraně | Šípy dřevěný hrot | Předmět (názov) | Šípy dřevěný hrot | Šípy, dřevěný hrot | Dřevěný hrot nepotřebuje kováře (bez železa, nářadí jen nůž); sjednocení názvu. |
| Střelné zbraně | Šípy dřevěný hrot | Talent | Kovář, Lukař | Lukař | Dřevěný hrot nepotřebuje kováře (bez železa, nářadí jen nůž); sjednocení názvu. |
| Střelné zbraně | Šípy, pazourkový hrot | Talent | Lukař 2. | Lukař (úroveň 2) | Sjednocení zápisu úrovně talentu. |
| Střelné zbraně | Těžká kuše | Vlastnosti | nabíjení je dlouhá akce | max dlouhá vzdálenost, nabíjení je dlouhá akce | Chyběl dostřel (Průvodce hráče str. 103: Dlouhá). |
| Střelné zbraně | Válečný luk | Talent | Lukař 2. | Lukař (úroveň 2) | Sjednocení zápisu úrovně talentu. |
| Zbroj | Balvát (prošívaná čapka) | Váha | normánlí | Normální | Překlep ve váze. |
| Zbroj | Lamelová kožená zbroj | Talent | Koželuh | Kovář, Koželuh | Obsahuje železo – stejně jako Pokovaná kožená zbroj (Průvodce hráče str. 191) vyžaduje Kováře a kovárnu. |
| Zbroj | Lamelová kožená zbroj | Nářadí | jehla a nit | kovárna, jehla a nit | Obsahuje železo – stejně jako Pokovaná kožená zbroj (Průvodce hráče str. 191) vyžaduje Kováře a kovárnu. |
| Zbroj | Lehká brigantina | Suroviny | 5 plátky, železo | 5 látek, 1 železo | Překlepy v surovinách („plátky“), nářadí („kovárka“), talentu a čase. |
| Zbroj | Lehká brigantina | Čas | týden | jeden týden | Překlepy v surovinách („plátky“), nářadí („kovárka“), talentu a čase. |
| Zbroj | Lehká brigantina | Talent | Krejčí, kovář | Krejčí, Kovář | Překlepy v surovinách („plátky“), nářadí („kovárka“), talentu a čase. |
| Zbroj | Lehká brigantina | Nářadí | kovárka, jehla a nit | kovárna, jehla a nit | Překlepy v surovinách („plátky“), nářadí („kovárka“), talentu a čase. |
| Zbroj | Pokovaná kožená čapka | Suroviny | 1/2 železa, 1 usně | 1/2 železa, 1 useň | Gramatika surovin. |
| Zbroj | Prošívanice | Váha | normánlí | Normální | Překlep ve váze, gramatika surovin a času. |
| Zbroj | Prošívanice | Suroviny | 6 látky | 6 látek | Překlep ve váze, gramatika surovin a času. |
| Zbroj | Prošívanice | Čas | 2 dny | dva dny | Překlep ve váze, gramatika surovin a času. |
| Suroviny (základní) | Látka, lněná | Zdroj | 5x Len | 5× len | Sjednocení zápisu úrovně talentu. |
| Suroviny (základní) | Látka, lněná | Talent | Krejčí II. | Krejčí (úroveň 2) | Sjednocení zápisu úrovně talentu. |
| Suroviny (základní) | Lůj | Poznámky | Zabité nebo poražené zvíře poskytne tolik jednotek loje masa vydělený dvěma (zaokrouhleno nahoru). | Zabité nebo poražené zvíře poskytne tolik jednotek loje, kolik dává jednotek masa, vyděleno dvěma (zaokrouhleno nahoru). | Nesrozumitelná věta v poznámce. |
| Suroviny (základní) | Med | Zdroj | Pochodeň, Odolnost proti bolesti | Úl (2 jednotky 3× ročně) | Posunuté sloupce: zdroj byl ve sloupci Talent a nářadí/talent ve sloupci Zdroj. |
| Suroviny (základní) | Med | Talent | (prázdne) | Odolný proti bolesti | Posunuté sloupce: zdroj byl ve sloupci Talent a nářadí/talent ve sloupci Zdroj. |
| Suroviny (základní) | Med | Nářadí | Úl (2 jednotky 3x ročně) | Pochodeň | Posunuté sloupce: zdroj byl ve sloupci Talent a nářadí/talent ve sloupci Zdroj. |
| Suroviny (základní) | Vosk | Poznámky | slouží k přídání odolnosti k vodě | Slouží k přidání odolnosti proti vodě. | Překlep v poznámce. |
| Suroviny (speciální) | Černé uhlí | Čas | (prázdne) | 1/čtvrtden | Posunuté sloupce: rychlost těžby a důl v jednom poli. |
| Suroviny (speciální) | Černé uhlí | Talent/nářadí | 1/Uhelný důl | Uhelný důl | Posunuté sloupce: rychlost těžby a důl v jednom poli. |
| Suroviny (speciální) | Dračí kůže | Čas | 1 směna | 1/směna | Sjednocení zápisu času. |
| Suroviny (speciální) | Dřevěné uhlí | Zdroj | 4× dřevo nebo palivové dřevo | 2× dřevo nebo 4× palivové dřevo | 4× dřevo (1,2 st.) bylo dražší než výsledné uhlí (0,8 st.). |
| Suroviny (speciální) | Meteoritové stříbro Pravostříbro | Předmět (názov) | Meteoritové stříbro Pravostříbro | Meteoritové stříbro (Pravostříbro) | Dva názvy v jedné buňce. |
| Suroviny (speciální) | Meteoritové zlato Elyrium | Předmět (názov) | Meteoritové zlato Elyrium | Meteoritové zlato (Elyrium) | Dva názvy v jedné buňce. |
| Suroviny (speciální) | Meteoritový bronz Hvězdný bronz | Předmět (názov) | Meteoritový bronz Hvězdný bronz | Meteoritový bronz (Hvězdný bronz) | Dva názvy v jedné buňce. |
| Suroviny (speciální) | Palivové dřevo | Čas | (prázdne) | 1/čtvrtden | Posunuté sloupce: rychlost těžby byla ve sloupci Talent/nářadí. |
| Suroviny (speciální) | Palivové dřevo | Talent/nářadí | 1/čtvrtden | Sekera | Posunuté sloupce: rychlost těžby byla ve sloupci Talent/nářadí. |
| Suroviny (speciální) | Rtuť | Efekt | Získává také síru, dá se použít pro získání více zlata ze zlaté rudy pomocí mlýnu. (1:1 místo 1:1 až 1:2) | Získává také síru, dá se použít pro získání více zlata ze zlaté rudy pomocí mlýnu. (1:2 místo 1:1 až 1:2) | Překlep v poměru – rtuť zajistí maximální výtěžnost. |
| Lektvary | Elixír rychlosti | Příklad monstra | gryj, harpyje | gryf, harpyje | Překlep v příkladu monstra. |
| Lektvary | Lektvar vzpružení | Příklad monstra | améba oliheň | améba, oliheň | Chybějící čárka. |

Pozn.: Oprava ceny Knihy (10 → 40) bola z `goodsCorrections` vypustená – platí dokument (10 st. = 1 zl.); oprava Surovín Knihy ostáva.

### B – Nezamýšľané rozdiely

- **Žiadne.** (Predtým: cena Hostiny „1 zlaťák“ ako 1 st., stratené „denně“/„za hex“ pri Tělesném strážci a Poslovi, Efekt Stříbra a Zlata v Poznámkach – opravené.)

Zobrazenie: `legacyItemFromApi` dáva text do `Efekt` len pri položkách zo stĺpca Efekt (speciální suroviny, lektvary, zlúčené suroviny) a karta vypíše `Účinek` len keď sa líši od `Efekt` – žiadna položka neukáže ten istý text dvakrát (predtým 129 položiek s „Účinek: …“ aj „Efekt: …“).

### C – Chýbajúce, navyše a duplicitné položky

- Chýbajúce v aplikácii: **žiadne** (všetkých 248 riadkov dokumentu má v aplikácii položku).
- Navyše v aplikácii (bez riadku v dokumente): **žiadne**. Duplicitné `id`: **žiadne**.
- Zlúčené duplicity (suroviny, ktoré sú v oboch tabuľkách surovín – importér ponechá základnú a speciálny riadok nezobrazí):

| Tabuľka | Položka | Čo sa stalo |
|---|---|---|
| Suroviny (speciální) | Stříbro | Zlúčené so „Stříbro“ zo Surovin (základní). Efekt („Nahrazuje železo, +1 při výrobě…“) je v poli Efekt (`effect`) základnej položky – vidí ho aj výroba. Ostatné hodnoty sú rovnaké. |
| Suroviny (speciální) | Železná ruda | Zlúčené so „Železná ruda“ zo Surovin (základní). Riadok speciálnej tabuľky nemá nič navyše (Cena 0,4 rovnaká; „Důl“ je v dokumente v stĺpci Čas – zjavne posunuté – a v základnej tabuľke je ako Nářadí „Důl“). Nič podstatné sa nestratilo. |
| Suroviny (speciální) | Železo | Zlúčené so „Železo“ zo Surovin (základní). Efekt je rovnaký ako Poznámky základnej položky (nezdvojuje sa), Kovář/Kovárna sú v Talent/Nářadí, Čas „1-12/čtvrtden“ sa doplnil zo speciálneho riadku. Nič sa nestratilo. |
| Suroviny (speciální) | Zlato | Zlúčené so „Zlato“ zo Surovin (základní). Efekt („Nahrazuje železo, +2 při výrobě…“) je v poli Efekt (`effect`) základnej položky – vidí ho aj výroba. Ostatné hodnoty sú rovnaké. |

## 3. D – Rozdiely len vo formáte

| Druh | Počet | Príklady (dokument → aplikácia) |
|---|---:|---|
| Dostupnosť – tvar a veľké písmeno (běžné → Běžná) | 134 | Toulec: „běžné“ → „Běžná“; Hák na lano: „neobvyklé“ → „Neobvyklá“; Zvětšovací sklo: „vzácné“ → „Vzácná“ |
| Váha – slovný tvar (lehké → Lehká, normální → Normální) | 107 | Lampička, olejová: „lehké“ → „Lehká“; Polní kuchyně: „těžké“ → „Těžká“; Svíčka, lojová: „drobné“ → „Drobná“ |
| „*“ v názve → odznak homebrew (bez hviezdičky v názve) | 78 | Lepidlo: „*Lepidlo“ → „Lepidlo [homebrew]“; Kniha: „*Kniha“ → „Kniha [homebrew]“; Brousek: „*Brousek“ → „Brousek [homebrew]“ |
| Desatinná čiarka → bodka v zobrazenej cene | 35 | Kotlík: „1,8“ → „1.8 st.“; Přesýpací hodiny: „12“ → „1.2 zl.“; Flétna: „1,5“ → „1.5 st.“ |
| Cena zobrazená v inej mene (meďáky/zlaté) – prepočet sedí | 128 | Toulec: „0,8“ → „8 m. (= 0,8 st.)“; Dlouhý meč: „18“ → „1,8 zl. (= 18 st.)“; Koupel v hostinci: „3 měďáky“ → „3 m. (= 0,3 st.)“ |
| Jednotka ceny („denně“, „za hex“) – v dátach `price.per`, zobrazená za mincou | 2 | Tělesný strážce: „1 denně“ → „1 st. denně“; Posel: „1 za hex“ → „1 st. za hex“ |
| Medzery, bodka na konci, pomlčka – vs -, desatinná čiarka v texte, veľké/malé písmeno v textoch | 0 | texty sa prenášajú doslovne |

Pozn.: všetkých 78 položiek s „*“ má v aplikácii `homebrew = true` a žiadna položka bez „*“ ho nemá. Medené/zlaté ceny: 71 v zlatých, 57 v meďákoch. Tabuľka Oblečení nemá stĺpec Váha – aplikácia drží „–“ a váhu nezobrazí (nejde o rozdiel).

## 4. E – Opravy, ktoré už neplatia

- **Žiadne.** Všetkých 41 záznamov `goodsCorrections` (60 polí + 5 premenovaní) nájde v dokumente presne svoju hodnotu `from` a v aplikácii je `to`; import neohlásil žiadne preskočenie.
- `goodsReviewNotes` (len poznámky, nič nemenia; dokument má stále pôvodné hodnoty):
  - Pokovaná kožená čapka: v tabulce Normální, Průvodce hráče (str. 190) uvádí lehká.
  - Vrhací sekera: bonus +2, Průvodce hráče (str. 103) uvádí +1.

## 5. Ako som porovnával

- Dokument som parsoval nezávisle od importéra (Python `zipfile` + `xml.etree` nad `word/document.xml`): bunka = jej odstavce spojené medzerou, `w:br` = medzera, `gridSpan` rozbalený na prázdne bunky vpravo; zopakovaná hlavička v tabuľke Zboží sa preskočila, nepomenovaný stĺpec v Surovinách (základní) je vo všetkých riadkoch prázdny. Dokument nemá zvislé zlúčenia ani revízie (track changes).
- Aplikáciu som bral z `catalog.json` cez vlastnú kópiu `legacyItemFromApi`; páruje sa podľa tabuľky (subtype) a názvu bez „*“ (po premenovaní z `goodsCorrections`), zlúčené duplicity podľa kategórie a názvu. Každý stĺpec dokumentu sa porovnal s poľom, ktoré aplikácia zobrazí (Materiál → Suroviny, Talent/nářadí, Zdroj, Trvanlivost, Příklad monstra z `raw`).
- Cena: číslo z dokumentu v striebre (s „meďák“ ÷10, so „zlaťák“ ×10) proti `price.value` × mena; text za číslom („denně“, „za hex“) proti `price.per`. Každý rozdiel sa najprv testoval proti `goodsCorrections` (A), potom proti formátovacím pravidlám (D), zvyšok je B.
- Menej isté riadky: bunky cez dva stĺpce (`gridSpan`) – Lepidlo, Šípy/Šipky železný hrot, Látka vlněná, Maso, Ryby, Med, Sůl, Tělesný strážce, Pěkné ubytování – text som priradil prvému stĺpcu (rovnako ako importér; napr. pri Rybách je tak „Víc o rybaření… str. 153“ v Nářadí, nie v Poznámkach). Viacodstavcové bunky (Efekt pri Meteoritovom striebre a Zlovolnom dreve) a názvy na dvoch riadkoch (Meteoritový bronz/Hvězdný bronz, …) sa spojili medzerou a sedia s aplikáciou.
- Skript na opakovanie: `zz-denik/scripts/compare_zbozi/compare.py` (výstup `results.json`/`results.txt`), report z neho robí `make_report.py` v tom istom adresári.
