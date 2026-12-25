# ZZ Denník – návrh lepšieho vyhľadávania

> **Stav:** body 1–5 sú implementované (celá appka, slovník, zvýraznenie, „Myslel jsi…?“, našepkávač). Body 6 a 7 zatiaľ nie.

## Prečo teraz nič nenájde

Všetky vyhľadávania v appke porovnávajú text doslova (`toLowerCase().includes(...)`):

| Miesto | Súbor | Problém |
|---|---|---|
| Zboží | `src/ZboziSection.jsx` | „mec“ nenájde „Meč“, „stit“ nenájde „Štít“, preklep = nič |
| Našepkávač (zvieratá, starší batoh) | `src/components/common/ItemAutocomplete.jsx` | ozve sa až od 2 písmen, ukáže iba 5 výsledkov, bez diakritiky nič |
| Kúzla a výber kúziel | `src/SpellsSection.jsx`, `src/components/spells/SpellPicker.jsx` | rovnako citlivé na diakritiku |
| Talenty a výber talentov | `src/TalentsSection.jsx`, `src/components/talents/TalentPicker.jsx` | rovnako |
| Sprievodca novou postavou | `src/components/CharacterCreationWizard.jsx` | rovnako |

Navyše výsledky nie sú zoradené podľa zhody – „luk“ ukáže najprv to, čo je v katalógu skôr, nie „Luk“.

## Čo už je hotové

`src/utils/search.js` (použité v novom výbere výbavy, pokryté testami v `tests/search.test.js`):

- **bez diakritiky a veľkosti písmen** – „mec“ → Meč, „kozena“ → Kožená, „stit“ → Štít;
- **preklepy** – 1 chyba od 4 písmen, 2 chyby od 7 písmen, aj prehodené písmená („zborj“ → zbroj, „pltova“ → Plátová);
- **slovenské tvary** často prejdú ako preklep („prilbica“ → přilbice);
- **jedno písmeno** hľadá začiatky slov („l“ → Lano, Luk…);
- **viac slov** – musia sedieť všetky, v ľubovoľnom poradí („zbroj kozena“);
- **poradie podľa zhody** – presná zhoda v názve > začiatok slova > časť slova > preklep; zhoda v názve má prednosť pred popisom.

## Návrh

### 1. Jedno vyhľadávanie všade – **S**
Nahradiť doslovné porovnanie funkciou `searchItems` vo všetkých miestach z tabuľky. Každé miesto si určí,
v ktorých poliach hľadá a s akou váhou:

| Miesto | Polia (váha) |
|---|---|
| Zboží | názov (1), vlastnosti (0,5), účinok (0,4), poznámky (0,3), kategória (0,3) |
| Kúzla | názov (1), škola (0,6), pomôcka (0,4), popis (0,3) |
| Talenty | názov (1), povolanie/rod (0,6), popis úrovní (0,3) |

### 2. Našepkávač – **S**
- Ukázať návrhy už od 1 písmena (začiatky slov), najviac 8, zoradené podľa zhody.
- Pri každom návrhu kategória a cena, aby sa dali rozlíšiť podobné predmety.
- Výber šípkami a Enterom na webe.

### 3. Slovník slovenských a hovorových výrazov – **S**
Malý slovník, ktorý rozšíri dotaz o české výrazy z pravidiel, napr.:

| Napíšeš | Hľadá aj |
|---|---|
| prilba, helma | přilbice, čapka |
| ťažká | těžká |
| kôň | kůň |
| luk, kuša | luk, kuše |
| liečenie, lektvar | léčení, lektvar |
| fakľa | pochodeň |
| sekera | sekyra, sekera |

Slovník by bol jeden súbor (`src/data/search_synonyms.js`), ktorý sa dá ľahko dopĺňať.

### 4. Zvýraznenie zhody – **S**
Nájdená časť v názve tučne, aby bolo jasné, prečo sa položka ukázala (najmä pri preklepoch a zhode v popise).

### 5. Pri prázdnom výsledku poradiť – **S**
Namiesto „Nic nenalezeno“:
- „Myslel si *Plátová zbroj*?“ (najbližší názov aj pri väčšom preklepe),
- ak je zapnutý filter: „V iných kategóriách: 3 výsledky – zobraziť“,
- tlačidlo „Vytvořit vlastní předmět *{dotaz}*“ (otvorí editor s vyplneným názvom).

### 6. Hľadanie podľa čísel a vlastností – **M**
Krátke výrazy, ktoré filtrujú podľa štatistík:
- `zbroj 4`, `bonus +2`, `zranění 2` – presná hodnota,
- `lehká`, `těžká` – váha,
- `homebrew` – len homebrew položky,
- `do 5 st` – podľa ceny.

### 7. Posledné hľadania – **S**
Pod poľom hľadania 3–5 posledných dotazov (uložené v zariadení), jedným ťuknutím znova.

## Odporúčané poradie

1. Jedno vyhľadávanie všade (1) – najväčší rozdiel, funkcia je hotová.
2. Našepkávač (2) a zvýraznenie (4).
3. Slovník (3) – podľa toho, aké slová pri hre reálne píšete.
4. Rady pri prázdnom výsledku (5), čísla a vlastnosti (6), posledné hľadania (7).

## Otázky

1. Chceš slovník slovenských výrazov (3)? Ak áno, aké slová píšete pri hre najčastejšie?
2. Má hľadanie v Zboží prehľadávať aj popisy (účinok, poznámky), alebo len názvy? Popisy dávajú viac výsledkov, ale aj viac „šumu“ (napr. „pochodne“ nájde aj Pevné boty kvôli slovu „pochodu“).
