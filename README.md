# ZZ Denník

Mobilný a webový denník postavy pre stolovú RPG hru Forbidden Lands / Zapovězené země.

> Aktuálna verzia je `2.1.0`. **[Stiahnuť APK pre Android](https://github.com/Mangis14/ZZ-PASTM/releases/latest)**

## Inštalácia

Stiahni `ZZ-Denik-<verzia>.apk` z [posledného vydania](https://github.com/Mangis14/ZZ-PASTM/releases/latest) a otvor ho v telefóne (Android 7 a novší). Novšia verzia sa nainštaluje cez staršiu a postavy ostanú.

**Prechod zo starej appky 1.8:** verzia 2 sa nainštaluje vedľa nej ako samostatná appka. Postavy prenesieš zálohou:

1. v starej: Menu → Export → Celá záloha → Kopírovat text,
2. v novej: Načíst zálohu → Vložit text → Načíst,
3. keď sú postavy na mieste, starú môžeš odinštalovať.

Ak stará hlási „Kopírování selhalo“, daj v nej radšej Zdieľať / Odeslat a v ponuke telefónu vyber kopírovanie.

## Čo denník vie

- **Družina:** spoločná karta pre hráčov aj Vypravěče – deň, počasie, úkoly, truhla, tvrz a kronika naživo na všetkých zariadeniach. Každý si vyberie, čo o jeho postave a batohu vidia ostatní. Naša skupina Korunní svědci je pripravená aj s dátumom a príbehom.
- **Hody:** ťuknutie na dovednosť, zbraň alebo činnosť pripraví celý hod aj s talentmi, výbavou a zraneniami, ukáže šancu na úspech a zapíše následky. Kocky sú 3D.
- **Boj:** iniciatíva, dlhé a krátke akcie, útok, krytie, úhyb, prijatý zásah so zbrojou, zlomenie a kritické zranenia.
- **Výprava:** štvrtiny dňa, počasie, terén, svetlo, jedlo, voda a spánok, pochod, hliadka, tábor, zber, lov, rybolov, chlad, jedy a choroby.
- **Tvrdza:** založenie, stavby, ľudia, sklad, pokladňa, týždne a obliehanie.
- **Výroba:** recepty z tabuliek tovaru, špeciálne suroviny, kvalita, lektvary, jedy a opravy.
- **Mágia:** kúzla podľa škôl, sila kúzla, prísady, grimoár, nehody a učenie.
- **Knihy:** tovar s nákupom, talenty, kúzla, pravidlá, kronika a počasie. Hľadanie nájde čokoľvek aj s preklepom a bez diakritiky.
- **Krok späť** pri každej zmene, viac postáv, zálohy, svetlá a tmavá téma.

Všetko funguje bez internetu a postavy ostávajú v telefóne. Družina potrebuje vlastný server; ako ho zadarmo nasadiť na Cloudflare, je v [README appky](zz-denik/README.md#nasadenie-zadarmo).

## Podľa akých pravidiel

Najprv domáce pravidlá skupiny, potom jej talenty, kúzla a tovar, až nakoniec oficiálna príručka. Pri každom pravidle a bonuse appka ukáže, odkiaľ je. Podklady skupiny sú v [`References/`](References/).

## Štruktúra repozitára

- [`zz-denik/`](zz-denik/) – appka: web, Android, iOS a server družiny. Ako ju spustiť, zostaviť a vydať, je v [jej README](zz-denik/README.md).
- [`zz-denik/CHANGELOG.md`](zz-denik/CHANGELOG.md) – prehľad zmien.
- [`References/`](References/) – domáce pravidlá, talenty, kúzla, tovar, bohovia a kritické zranenia.
- `FL_1.8.x.apk` – staré verzie appky.

## Licencia

Projekt je licencovaný pod MIT licenciou. Herný systém Forbidden Lands vytvorilo Free League Publishing.
