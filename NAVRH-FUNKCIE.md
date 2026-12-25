# ZZ Denník – návrhy nových funkcií

Stav: `main` @ `614ac1e`. Náročnosť: **S** = pár hodín, **M** = deň, **L** = viac dní.
Návrhy nadväzujú na to, čo appka už má (čtvrtden, počasie, zdroje, kritické zranenia, hody s tlačením, boj, výroba).

---

## 1. Tlačenie hodu so všetkými následkami – **S**

Dnes tlačenie zarátava iba jednotky na kockách výbavy (poškodenie zbrane/štítu). Jednotky na kockách
vlastnosti sa nikde neprepíšu.

- Po tlačení appka ukáže zhrnutie: *„2× jednička na vlastnosti → Síla −2, Vůle +2 · 1× na výbave → Meč 2/3“*
  a jedným ťuknutím všetko zapíše (s tlačidlom **Zpět** v toaste).
- Ktorá vlastnosť sa zraní, vie appka z hodu (útok = Síla/Obratnost, Kouzla = Vůle a pod.).
- Kocka pýchy (k12) ako tlačidlo, ktoré si pamätá, že sa v sedení už použila.
- Trpasličí „Nezlomný“ (dvojité tlačenie) a podobné talenty sa ponúknu priamo v okne hodu.

## 2. Výprava: cestovný čtvrtden – **M/L**

Obrazovka na cestovanie po hexoch, ktorá spojí počasie, čas, zdroje a stavy:

- Výber činnosti na čtvrtden: Pochod, Vedení cesty, Hlídka, Hledání potravy, Lov, Rybaření,
  Táboření, Odpočinek, Spánek, Průzkum – každá má predvyplnený hod (správna dovednost + modifikátory).
- Modifikátory z terénu, tmy (noc/večer) a aktuálneho počasia, ktoré už appka počíta.
- **Ďalší čtvrtden** (už existuje) navyše: raz za deň ponúkne spotrebu Jídla a Vody (hod kockou zdroja),
  a keď postava nejedla/nepila/nespala, nastaví stav Hladový/Žíznivý/Ospalý.
- Výsledky lovu a zberu idú rovno do zdrojov (časť už je v SheetConsumables).

## 3. Kronika výpravy + koniec sedenia – **M**

- Automatický záznam: hody, zranenia, kritické zranenia, nákupy, výroba, kúzla, XP – zoskupené podľa dní
  a čtvrtdní. Rýchle tlačidlo **+ poznámka** (NPC, miesta, stopy, dlhy).
- Vyhľadávanie v kronike („Ako sa volal ten kováč v Ashe?“).
- **Konec sezení**: checklist otázok na XP podľa pravidiel (účasť, nový hex, porazená obluda, poklad,
  pevnosť, pýcha, temné tajomstvo, obeta…) → XP sa pripočíta, pýcha sa „resetne“.
- Export kroniky ako text na zdieľanie do skupinového chatu.

## 4. Odpočinok, spánok a liečenie – **S/M**

- Tlačidlá **Odpočívat** / **Spát**: obnovia vlastnosti podľa pravidiel a zohľadnia stavy
  (napr. hladný neobnoví Sílu, žíznivý nič), Spánek zruší Ospalý.
- Kritické zranenia majú dnes čas liečenia ako voľný text. Návrh: číslo dní, ktoré sa samo odpočítava
  s čtvrtdňami, a pripomienka „Zlomená ruka sa zahojí o 2 dni“. Liečenie (talent Léčitel) skráti dobu.

## 5. Bojové kolo – **S/M**

- Panel „Kolo N · iniciativa 7“ s okienkami **1 pomalá + 1 rýchla akcia**, ktoré sa na nové kolo vyčistia.
- Zoznam akcií s tlačidlom hodu: Útok, Krytí, Úhyb, Odzbrojení, Sevření, Ústup, Nasadit/Vytáhnout,
  Mířit, Vstát… (rýchla/pomalá podľa pravidiel), aby hráč nemusel listovať v ťaháku.
- Šípy po streľbe: hod kockou zdroja šípov (zdroj už je).
- Pripravené efekty talentov (dnes `pendingBonus`) viditeľne pri tlačidle útoku.

## 6. Globálne „Zpět“ (undo) – **S**

Na mobile sa ľahko ťukne vedľa. Každá zmena na liste postavy (vlastnosti, peniaze, zdroje, predmety)
ukáže krátky toast s **Zpět**, a v menu bude **Historie změn** s posledných ~30 krokmi.

## 7. Družina cez QR (offline) – **M**

Bez servera, iba fotoaparát telefónu:

- **Rozdělit kořist**: zadáš nájdené mince a predmety, počet hráčov → appka rozdelí mince (aj s rozmenením)
  a ukáže QR kód pre každého; druhý hráč ho naskenuje a mince/predmet sa mu pripíšu.
- **Poslat předmět** kamarátovi (QR) – presun z batohu do batohu.
- Voliteľne: QR „vizitka“ postavy pre PJ (stav vlastností, zbroj, zdroje) na rýchly prehľad.

## 8. Hod kockami ako zážitok – **S**

- Zatrasenie telefónom = hod (Capacitor Motion), vibrácia pri šestkách a jednotkách, zvuk kociek.
- História posledných hodov v okne hodu (čo, koľko úspechov, či bolo tlačené).
- Veľké čitateľné zhrnutie pre stôl: „3 úspechy · Síla −1 · Vůle +1“.

## Bonus – out of the box

- **Pevnost**: správa pevnosti (funkcie, najatí ľudia, týždenný príjem/náklady), keď sa družina usadí. **L**
- **Mapa hexov**: jednoduchá mriežka, kde si hráči značia preskúmané hexy, miesta a legendy;
  hex z Výpravy sa zapíše sám. **L**
- **Domovský widget (Android)**: Vůle, Síla, zdroje a čtvrtden na ploche telefónu. **M**

---

## Odporúčané poradie

1. **Tlačenie so všetkými následkami** (1) – malé, opravuje medzeru v jadre pravidiel.
2. **Odpočinok a liečenie** (4) + **Zpět** (6) – rýchla úľava pri hraní.
3. **Výprava** (2) – najväčší herný prínos, stavia na počasí, čase a zdrojoch.
4. **Kronika a koniec sedenia** (3) – môže zbierať udalosti z 1, 2 a 4.
5. Bojové kolo (5), QR družina (7), kocky (8) podľa chuti.

## Otázky pred implementáciou

1. Tlačenie: platí v homebrew pravidlách Vůle +1 za každú jednotku na kocke vlastnosti?
2. Výprava: chcete modifikátory terénu podľa Průvodce hráče, alebo má niečo homebrew?
3. Odpočinok: koľko sa obnoví za odpočinok/spánok podľa vašich pravidiel?
