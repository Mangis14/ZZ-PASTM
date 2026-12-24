/* Ťahák: pravidlá, na ktoré sa pri stole pýta najčastejšie, vlastnými slovami.
   Každý lístok nesie zdroj – domáce pravidlo → náš talent → Příručka hráče.
   `open` = vrstva, ktorá to pravidlo rovno odohrá, `view` = stránka, kam patrí. */
import { CONDITIONS, ATTRIBUTES, SKILLS } from '../rules/attributes.js';
import { COMBAT_ACTIONS, COVER, RANGES } from '../rules/combat.js';
import { JOURNEY_ACTIVITIES, PREY, TERRAINS } from '../rules/journey.js';
import { SICKNESS } from '../rules/rest.js';
import { RANK_COST } from '../rules/advancement.js';
import { formatCoins } from '../utils/money.js';
import { FLAWS, HIRELINGS, NEGLECT, UNGUARDED, UNPAID } from './stronghold.js';

/* „Vyřazená Síla nebo Obratnost: bez vody nevstaneš…“ */
const whenBroken = ({ broken }) => {
    const names = Object.keys(broken).map(id => ATTRIBUTES.find(attribute => attribute.id === id).name);
    const [text] = Object.values(broken);
    return `Vyřazená ${names.join(' nebo ')}: ${text.charAt(0).toLocaleLowerCase('cs')}${text.slice(1)}`;
};
const signed = (value) => (value === null || value === undefined ? '–' : value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0');
const PACE = { slow: 'dlouhá', fast: 'krátká', free: 'zdarma' };

export const CHAPTERS = [
    { id: 'roll', name: 'Hody' },
    { id: 'fight', name: 'Boj' },
    { id: 'wounds', name: 'Zranění' },
    { id: 'states', name: 'Stavy a odpočinek' },
    { id: 'journey', name: 'Výprava' },
    { id: 'danger', name: 'Nebezpečí' },
    { id: 'magic', name: 'Magie' },
    { id: 'gear', name: 'Výbava' },
    { id: 'hold', name: 'Tvrz' },
    { id: 'growth', name: 'Postava a růst' }
];

export const RULES = [
    /* --- Hody --- */
    { id: 'pool', chapter: 'roll', title: 'Hod', source: 'handbook', text: ['Házíš tolika kostkami, kolik máš právě bodů vlastnosti, plus úroveň dovednosti, plus bonus vybavení.', 'Stačí jedna ⚔ (šestka). Každá další přidává něco navíc: víc zranění, rychlejší výsledek, lepší dojem.'], open: ['quick'] },
    { id: 'push', chapter: 'roll', title: 'Zkusit štěstí', source: 'handbook', text: ['Jednou můžeš přehodit všechny kostky, na kterých není ⚔ ani ☠.', 'Po přehození každá ☠ na kostkách vlastnosti znamená 1 zranění té vlastnosti a 1 bod vůle. Každá ☠ na vybavení mu ubere 1 bonus.', 'Když se takhle vyřadíš sám, kritické zranění neházíš.'] },
    { id: 'modifiers', chapter: 'roll', title: 'Úprava hodu', source: 'handbook', text: ['Mění jen počet kostek dovednosti, od +3 (triviální) do −3 (skoro nemožné).', 'Pod nulou házíš zápornými kostkami: každá jejich ⚔ jednu tvou zruší.'] },
    { id: 'help', chapter: 'roll', title: 'Pomoc druhých', source: 'handbook', text: ['Každý, kdo smysluplně pomáhá, přidá +1. Nejvíc tři lidé, tedy +3.', 'V boji pomocník platí stejně dlouhou akcí. Skupinovou výzvu hází ten nejlepší a neúspěch platí pro všechny.'] },
    { id: 'opposed', chapter: 'roll', title: 'Vzdorovaný hod', source: 'handbook', text: ['Oba hodí. Každá soupeřova ⚔ zruší jednu tvou a tobě musí aspoň jedna zůstat.', 'Štěstí může zkusit jen ten, kdo akci začal.'] },
    { id: 'artifact', chapter: 'roll', title: 'Kostky artefaktů a talentů', source: 'handbook', text: ['Úspěch je od 6. Víc bodů, víc ⚔: 8 a 9 dvě, 10 a 11 tři, 12 čtyři.', 'Má-li takovou kostku zbraň, štít nebo zbroj, napiš jí do vlastností třeba k8 a deník ji přihodí sám.'] },
    { id: 'one-die', chapter: 'roll', title: 'Jedna bonusová kostka za talent', source: 'homebrew', text: ['Vyšší stupeň talentu nahrazuje kostku větší, nepřidává další. Místo k6 tedy k8, pak k10 a k12.', 'S kostkou končí i +1 z nižšího stupně. Hrajete-li to jinak, vypni to v Nastavení.'] },
    { id: 'pride', chapter: 'roll', title: 'Hrdost', source: 'handbook', text: ['Jednou za sezení můžeš po nepovedeném hodu přidat k12, když se ho tvá Hrdost týká.', 'Když ani to nepomůže, Hrdost ztrácíš. Jedno celé sezení hraješ bez ní a pak si zvolíš novou.'] },

    /* --- Boj --- */
    { id: 'round', chapter: 'fight', title: 'Kolo', source: 'handbook', text: ['Máš jednu dlouhou a jednu krátkou akci, nebo dvě krátké.', 'Úhyb a odražení jsou krátké akce, které děláš i mimo svoje pořadí. Odečti si je včas.'] },
    { id: 'initiative', chapter: 'fight', title: 'Iniciativa', source: 'handbook', text: ['Na začátku si každý táhne kartu 1 až 10, jednička hraje první. Pořadí platí celý boj.', 'Na začátku kola si můžeš kartu vyměnit se spolubojovníkem, se kterým mluvíš. Fintou ji vyměníš s nepřítelem od příštího kola.', 'Když soupeře překvapíš, táhni dvě karty a vyber si.'] },
    { id: 'actions', chapter: 'fight', title: 'Všechny akce', source: 'handbook', table: { head: ['Akce', 'Délka', 'Co dělá'], rows: COMBAT_ACTIONS.map(action => [action.name, PACE[action.speed], action.text]) } },
    { id: 'ranges', chapter: 'fight', title: 'Vzdálenosti', source: 'handbook', text: ['Běh tě posune o jednu zónu. Střílet jde i pod délku paže, ale těžko.'], table: { head: ['Vzdálenost', 'Střelba', 'Plížení', 'Útěk'], rows: RANGES.map(range => [range.label, signed(range.shoot), signed(range.sneak), signed(range.flee)]) } },
    { id: 'melee', chapter: 'fight', title: 'Útok zblízka', source: 'handbook', text: ['Boj zblízka plus bonus zbraně. Zásah dá zranění zbraně a 1 za každou ⚔ navíc.', 'Ležícího soupeře zasahuješ s +2. Těžká zbraň s Nápřahem přidá 1 zranění, ve stísněném prostoru má −2.'] },
    { id: 'ranged', chapter: 'fight', title: 'Střelba', source: 'handbook', text: ['Připravit zbraň (krátká), případně zamířit za +1 (krátká), pak výstřel (dlouhá). Kuše se nabíjí dlouhou akcí.', 'Po výstřelu hoď kostkou šípů nebo šipek.', 'Do úplné tmy nebo mlhy −2. Bezbranný nebo nic netušící cíl na délku paže: +3 místo −3.'] },
    { id: 'poison-arrows', chapter: 'fight', title: 'Jed na šípech', source: 'homebrew', text: ['Jed jde nanést na šípy i šipky, vydrží jeden výstřel. Na zásoby házíš normálně.'] },
    { id: 'thrown', chapter: 'fight', title: 'Vrhací zbraně', source: 'homebrew', text: ['Sekyrka na vrhání má bonus +2, oštěp také +2.'] },
    { id: 'defense', chapter: 'fight', title: 'Úhyb a odražení', source: 'handbook', text: ['Obojí je krátká akce, ohlásíš ji dřív, než útočník hodí. Každá tvoje ⚔ zruší jednu jeho.', 'Úhyb: Mrštnost, +2 proti seknutí. Skončíš na zemi, vestoje −2.', 'Odražení: Boj zblízka, zbraň musí být odrážecí, jinak −2. Proti bodnutí zbraň −2, štít +2. Střelu odrazí jen štít.'] },
    { id: 'armor', chapter: 'fight', title: 'Zbroj', source: 'homebrew', text: ['Po zásahu do Síly hodíš tolika kostkami, kolik je třída zbroje a helmy dohromady. Každá ⚔ ubere 1 zranění. Jiné vlastnosti zbroj nechrání.', 'Když něco projde, každá ☠ z hodu ubere bod zbroje nebo helmě, rozdělení je na tobě. Zbroj se nedá zkoušet štěstím.'] },
    { id: 'cover', chapter: 'fight', title: 'Kryt', source: 'handbook', text: ['Chrání jen před střelbou. Hází se před zbrojí a opotřebuje se jako ona.'], table: { head: ['Kryt', 'Kostek'], rows: COVER.map(item => [item.label, item.rating]) } },
    { id: 'ambush', chapter: 'fight', title: 'Útok ze zálohy', source: 'handbook', text: ['Vzdorované Plížení proti Ostražitosti. Vyjde-li, máš jednu akci navíc před iniciativou a cíl neuhne ani neodrazí.', 'Když číháš a cíl jde k tobě, je to přepadení: +2. Celou družinu hází ten s nejnižším Plížením.'] },
    { id: 'social', chapter: 'fight', title: 'Přesvědčování', source: 'handbook', text: ['Manipulace proti Empatii. Úspěch neznamená poslušnost, soupeř si řekne o něco na oplátku.', 'Když uspěješ výhrůžkou, soupeř buď poslechne, nebo na tebe hned zaútočí.'] },
    { id: 'rep-manipulation', chapter: 'fight', title: 'Reputace při manipulaci', source: 'homebrew', text: ['Vyšší reputace než soupeř přidá +1, aspoň dvojnásobná +2.'] },
    { id: 'riding', chapter: 'fight', title: 'Boj ze sedla', source: 'handbook', text: ['Jen jednoruční zbraně. Kdo útočí na jezdce, má −1, může ale mířit na zvíře.', 'Místo Mrštnosti házíš na Zvířata s Obratností zvířete. Lukem ze sedla střílí jen Bojovník v sedle.', 'Zvíře s nulovou Silou umírá. Do hodiny ho zachrání hod na Zvířata.'] },

    /* --- Zranenia --- */
    { id: 'broken', chapter: 'wounds', title: 'Vyřazený', source: 'handbook', text: ['Vlastnost na nule tě vyřadí.', 'Síla: ležíš a krvácíš. Obratnost: zhroutil ses vyčerpáním. Bystrost: panika nebo strnutí. Osobnost: uzavřeš se, nebo zuříš.', 'Vyřazení Síly nebo Bystrosti cizí ranou znamená i kritické zranění.'] },
    { id: 'recovery', chapter: 'wounds', title: 'Zpátky na nohy', source: 'handbook', text: ['Kdo ti pomůže, hází Léčení (Bystrost a Osobnost jde zvednout Vystupováním). Kolik ⚔, tolik bodů se vrátí. Každý to smí zkusit jen jednou.', 'Bez pomoci se zvedneš za k6 hodin s jedním bodem.'] },
    { id: 'recovery-fight', chapter: 'wounds', title: 'Zvedání v boji', source: 'homebrew', text: ['Druhého postavíš na nohy jen tehdy, když nemáš nepřítele na délku paže.'] },
    { id: 'criticals', chapter: 'wounds', title: 'Kritická zranění', source: 'handbook', text: ['Hodíš k66 do tabulky podle typu zranění. Smrtelné zranění potřebuje Léčení dřív, než vyprší čas, a každý léčitel má jeden pokus. Sám sebe léčíš s −2.', 'Vyléčit zranění trvá tolik dní, kolik píše tabulka. Denní péče léčitele zkrátí zbytek na polovinu. Přeražený vaz bez péče zůstane navždy.'], open: ['critical', {}] },
    { id: 'helmet', chapter: 'wounds', title: 'Helma proti smrtící ráně', source: 'handbook', text: ['Padne-li na hlavu nejhorší výsledek, hoď ještě kostkami helmy. Jediná ⚔ tě zachrání.'] },
    { id: 'coup', chapter: 'wounds', title: 'Dorazit bezbranného', source: 'handbook', text: ['Musíš neuspět v hodu na holou Osobnost, zaplatit 1 bod vůle a utrpět 1 zranění Osobnosti.', 'Chladnokrevný I neháže a od II ho to nestojí ani Vůli, ani Osobnost.'] },
    { id: 'fear', chapter: 'wounds', title: 'Strach', source: 'handbook', text: ['Útok strachem zraňuje Bystrost a zbroj nepomůže. Vyřazená Bystrost znamená hod na tabulku hrůzy.'] },

    /* --- Stavy --- */
    { id: 'rest', chapter: 'states', title: 'Odpočinek a spánek', source: 'homebrew', text: ['Celý čtvrtden odpočinku nebo spánku vrátí jen 1 bod každé vlastnosti.', 'Vlastnost, kterou blokuje stav, se nevrací. Vyřazeného musí nejdřív někdo zvednout.'], open: ['rest'] },
    { id: 'short-rest', chapter: 'states', title: 'Krátký odpočinek', source: 'homebrew', text: ['Jednou za čtvrtden si na 15 minut sedni a hoď kostkou zásob. Vlastnost se vrátí o 1, i když zásoba ubude. Vlastnost na nule takhle nezvedneš.'], table: { head: ['Vlastnost', 'Zásoba'], rows: [['Síla', 'Jídlo'], ['Obratnost', 'Voda'], ['Bystrost', 'Tabák nebo čaj'], ['Osobnost', 'Alkohol']] }, open: ['rest'] },
    ...[...CONDITIONS, SICKNESS].map(condition => ({ id: `state-${condition.id}`, chapter: 'states', title: condition.name, source: 'handbook', text: [condition.effect, whenBroken(condition)] })),
    { id: 'cooking', chapter: 'states', title: 'Vaření', source: 'talent', text: ['Kuchař za čtvrtden u ohně promění k6 surovin na jídlo. S kotlíkem k6+2, s polní kuchyní 2k6.', 'Od II přidá jedno jídlo navíc, od III vrátí jídlo 1 Osobnost.'], open: ['cook'] },
    { id: 'daily', chapter: 'states', title: 'Denní potřeby', source: 'handbook', text: ['Každý den jíst, pít a jeden čtvrtden spát. Kdo vynechá, dostane stav Hladový, Žíznivý nebo Ospalý.', 'Porce surového jídla snědená do dne nahradí hod na Jídlo.'] },

    /* --- Výprava --- */
    { id: 'activities', chapter: 'journey', title: 'Činnosti za čtvrtden', source: 'handbook', table: { head: ['Činnost', 'Při pochodu', 'Jak'], rows: JOURNEY_ACTIVITIES.map(activity => [activity.name, activity.withHike ? 'ano' : 'ne', activity.text]) } },
    { id: 'hike', chapter: 'journey', title: 'Pochod', source: 'handbook', text: ['Pěšky dva hexy za čtvrtden, v těžkém terénu jeden. Na koni tři, v těžkém terénu jeden.', 'Dva čtvrtdny denně zdarma. Třetí chce Výdrž, čtvrtý Výdrž −2 a přinese ospalost. Neúspěch stojí 1 Obratnost a zbytek čtvrtdne jen odpočíváš.', 'V sedle se místo Výdrže hází Síla zvířete a tvoje Zvířata. Neúspěch: zvíře ochromne.'] },
    { id: 'terrain', chapter: 'journey', title: 'Terény', source: 'handbook', table: { head: ['Terén', 'Pohyb', 'Sběr', 'Lov'], rows: TERRAINS.map(terrain => [terrain.name, terrain.blocked ? 'neprojdeš' : terrain.boat ? 'lodí' : terrain.difficult ? 'těžký' : 'volný', signed(terrain.forage), signed(terrain.hunt)]) } },
    { id: 'light', chapter: 'journey', title: 'Světlo a tma', source: 'handbook', text: ['Na jaře a na podzim je večer a v noci tma, v létě jen v noci, v zimě svítá až přes den.', 'Kdo ve tmě vede, má −2. Kdo potmě pochoduje a nevidí, hází na Ostražitost, jinak upadne a ztratí 1 Sílu.'] },
    { id: 'prey', chapter: 'journey', title: 'Kořist při lovu', source: 'handbook', text: ['Úspěšné Přežití najde stopu, další ⚔ dovolí kořist přehodit. Pak jediný hod: Střelba se zbraní, u malých zvířat i Přežití s pastí.'], table: { head: ['k6', 'Zvíře', 'Úprava', 'Maso', 'Kožešiny'], rows: PREY.map(animal => [animal.roll, animal.name, signed(animal.difficulty), animal.meat, animal.pelts || '–']) }, open: ['hunt'] },
    { id: 'camp', chapter: 'journey', title: 'Tábor', source: 'handbook', text: ['Jeden hod na Přežití za celou skupinu. Neúspěch hází Vypravěč potají do tabulky nehod.', 'Bez tábora hází na Přežití každý sám, jinak se nevyspí. Oheň nemá, takže si k tomu hodí na zimu.'] },

    /* --- Nebezpečie --- */
    { id: 'fall', chapter: 'danger', title: 'Pád', source: 'handbook', text: ['Od tří metrů útok tolika kostkami, kolik metrů padáš, minus dvě. Tupé zranění, kovová zbroj nechrání.'], open: ['hazard', { kind: 'fall' }] },
    { id: 'cold', chapter: 'danger', title: 'Zima', source: 'handbook', text: ['Výdrž jednou denně až jednou za hodinu podle mrazu. Neúspěch: Prochladlý a hned 1 zranění Síly i Bystrosti.', 'Padne-li prochladlému Síla na nulu, další neúspěch ho zabije.'], open: ['hazard', { kind: 'cold' }] },
    { id: 'poison', chapter: 'danger', title: 'Jed', source: 'handbook', text: ['Účinnost jedu hází proti tvé Výdrži. Když vyhraje, ztrácíš každé kolo 1 bod, dokud nepadneš. Když ne, jen 1.', 'Nanesení na zbraň je dlouhá akce, vydrží čtvrtden nebo do zásahu. Jen sečné a bodné zbraně.'], open: ['hazard', { kind: 'poison' }] },
    { id: 'disease', chapter: 'danger', title: 'Nemoc', source: 'handbook', text: ['Nakažlivost hází proti tvé Výdrži a tobě musí aspoň jedna ⚔ zůstat. Jinak zítra ztratíš 1 Sílu a 1 Obratnost a házíš každý den znovu.', 'Léčitel může házet místo tebe.'], open: ['hazard', { kind: 'disease' }] },
    { id: 'drowning', chapter: 'danger', title: 'Voda', source: 'handbook', text: ['Výdrž jednou za směnu, v kovové zbroji každé kolo. Pod hladinou každé kolo Výdrž, jinak 1 zranění Síly.'], open: ['hazard', { kind: 'water' }] },
    { id: 'dark', chapter: 'danger', title: 'Tma', source: 'handbook', text: ['Běh chce Mrštnost, jinak 1 zranění. Než zaútočíš, najdi cíl Ostražitostí. Střílet jde nejdál na krátkou vzdálenost a s −2.'], open: ['hazard', { kind: 'dark' }] },
    { id: 'goblin-sun', chapter: 'danger', title: 'Skřeti a slunce', source: 'homebrew', text: ['Skřeti od slunce zranění nedostávají.'] },

    /* --- Mágia --- */
    { id: 'casting', chapter: 'magic', title: 'Seslání', source: 'handbook', text: ['Kouzlo se vždy povede. Kolik bodů vůle dáš, taková je síla a tolika kostkami hodíš.', 'Každá ⚔ přidá sílu, každá ☠ znamená nehodu. Pomůcka přidá 1 sílu.', 'Dlouhá akce, kouzelné slůvko krátká, rituál většinou čtvrtden.'], open: ['cast'] },
    { id: 'safe-casting', chapter: 'magic', title: 'Bezpečné kouzlení', source: 'homebrew', text: ['Kouzlo nižšího stupně jde předem zajistit hodem na Vystupování, +1 za každé známé vyšší kouzlo školy.', 'Každá ⚔ ubere jednu kostku, nejvíc o rozdíl stupňů. Pomůcka přidá kostku a při ⚔ na ní se nespotřebuje. Grimoár ubere jednu kostku vždy.'] },
    { id: 'symbols', chapter: 'magic', title: 'Kreslená znamení', source: 'handbook', text: ['Symbolismu stačí jako pomůcka samotné znamení: nakreslené nebo vytesané přidá 1 sílu a platí jednou.', 'Nakreslit ho trvá pár minut a v boji to nejde. Vytesat do kamene čtvrtden i víc.'] },
    { id: 'mishap', chapter: 'magic', title: 'Magické nehody', source: 'homebrew', text: ['Hodí se jednou k66. Jedna ☠ dá −10, dvě nic, každá další +10.', 'Kouzlo o stupeň nad tebou má dvě ☠ jisté.'], open: ['mishap', { table: 'magic' }] },
    { id: 'spell-limit', chapter: 'magic', title: 'Kolik kouzel znáš', source: 'homebrew', text: ['Magické talenty krát Bystrost. S Kurátorem magie krát (Bystrost + jeho stupeň).', 'Navíc z každé školy jedno kouzlo o stupeň výš, nejvíc třetího stupně.'] },
    { id: 'learn-spell', chapter: 'magic', title: 'Učení kouzel', source: 'homebrew', text: ['Nový stupeň školy dá jedno kouzlo toho stupně a k tomu jedno obecné stejného stupně, nebo jedno nižší ze školy.', 'Další se učíš hodem na Bystrost, +1 za každé známé kouzlo školy stejného nebo vyššího stupně. Kolik ⚔, tolik kouzel. Učitel dá jednu ⚔ zdarma.'] },
    { id: 'bind', chapter: 'magic', title: 'Připoutání magie', source: 'homebrew', text: ['Magie připoutaná k předmětu natrvalo stojí bod vůle při každém použití.'] },
    { id: 'willpower', chapter: 'magic', title: 'Body vůle', source: 'handbook', text: ['Získáš je z ☠ na vlastnosti po zkoušení štěstí a za návrat do vlastní tvrze. Nejvíc jich máš 10.'] },

    /* --- Výbava --- */
    { id: 'load', chapter: 'gear', title: 'Nosnost', source: 'handbook', text: ['Neseš dvakrát tolik běžných věcí, kolik máš nejvíc Síly. Lehká váží ½, těžká 2, drobná nic.', 'Každý druh zásob váží 1, sto mincí ½. Přetížený hází při běhu a pochodu na Výdrž. Neúspěch: něco odložíš, zůstaneš stát, nebo jdeš dál za 1 Obratnost.', 'Zvíře unese s jezdcem dvojnásobek své Síly, na uzdě čtyřnásobek.'], open: ['load'] },
    { id: 'supplies', chapter: 'gear', title: 'Zásoby', source: 'handbook', text: ['Po použití hoď kostkou zásoby. Při 1 a 2 klesne o stupeň: k12, k10, k8, k6 a došlo.'] },
    { id: 'wear', chapter: 'gear', title: 'Opotřebení', source: 'handbook', text: ['Vybavení s bonusem na nule je rozbité, dokud ho někdo neopraví.'] },
    { id: 'repair', chapter: 'gear', title: 'Oprava', source: 'homebrew', text: ['Čtvrtden práce a hod na Řemesla. Každá ⚔ vrátí 1 bod, neúspěch natrvalo sníží maximum.', 'Potřebuješ výrobní talent aspoň I. Lepší kus než běžný je těžší o každou kostku navíc. Když na opravu dáš jednotku suroviny, ze které je, nic navíc nepřibude.', 'Zbrani z kovu, které chybí jediný bod, stačí Brousek i bez Kováře.'] },
    { id: 'craft', chapter: 'gear', title: 'Výroba', source: 'homebrew', text: ['Výrobní talent přidá za každý stupeň nad první kostku k6, k8, k10 a k12.', 'Víc ⚔ znamená víc kusů, když máš dost surovin.', 'Lepší surovina nahradí běžnou a její účinek přejde na výrobek: ocel, stříbro, hedvábí, kost i dřevo z enta.', 'Dvojnásobný čas dá +1, čtyřnásobný +2.', 'Neúspěch zničí suroviny na jeden kus. Stejnou věc zkusíš znovu za týden, nebo s vyššími Řemesly.'] },

    /* --- Tvrz --- */
    { id: 'hold-found', chapter: 'hold', title: 'Jak získat tvrz', source: 'handbook', text: ['Vyčistěte zříceninu, sklepení nebo jeskyni: aspoň dva čtvrtdny práce a hod na Řemesla. Hází jeden, ostatní pomáhají. Hotový dům jde koupit, od základů ho postaví jen Stavitel se surovinami a nářadím.', 'Neúspěch znamená vadu. Buď s ní budete žít, nebo hledáte dál.'], table: { head: ['k6', 'Vada'], rows: FLAWS.map(flaw => [flaw.roll, flaw.name]) }, view: 'stronghold' },
    { id: 'hold-home', chapter: 'hold', title: 'Co dává tvrz', source: 'handbook', text: ['Odpočinek a spánek bez rizika nehod.', 'Kdo se vrátí domů a stráví tam aspoň den, dostane 1 bod vůle. Jednou za sezení.', 'Některé stavby přidají Reputaci celé družině.'] },
    { id: 'hold-build', chapter: 'hold', title: 'Stavění', source: 'handbook', text: ['Stavba chce suroviny, nářadí a hod na Řemesla, těžší i talent Stavitel. Pracuje se dva čtvrtdny denně.', 'Po neúspěchu to stejný člověk smí zkusit znovu až s vyššími Řemesly.', 'Najatý Mistr stavitel uspěje vždy.'], view: 'stronghold' },
    { id: 'hold-hirelings', chapter: 'hold', title: 'Najatí lidé', source: 'handbook', text: ['Najdi je ve vesnici, hoď na Manipulaci a plať jim denně. Pracují dva čtvrtdny, za dvojnásobek tři.', 'Když odcházíte, chtějí mzdu předem. Jídlo a vodu si obstarají sami, jen v obležení ne.'], table: { head: ['Kdo', 'Denně', 'Co umí'], rows: HIRELINGS.map(({ name, wage, text }) => [name, wage ? formatCoins(wage) : '–', text]) } },
    { id: 'hold-unpaid', chapter: 'hold', title: 'Najatí bez výplaty', source: 'handbook', text: ['Za každého, kdo nedostal slíbené peníze, hoď k6. Po týdnu znovu, dokud nedostane.'], table: { head: ['k6', 'Co udělá'], rows: UNPAID.map(({ roll, text }) => [roll, text]) } },
    { id: 'hold-upkeep', chapter: 'hold', title: 'Údržba tvrze', source: 'handbook', text: ['Čtvrtden práce denně a jednou týdně hod na Řemesla. Údržbář to zvládne bez hodu.', 'Když se údržba nepovede nebo ji nikdo nedělá, hoď k6.'], table: { head: ['k6', 'Co se stane'], rows: NEGLECT.map(({ roll, title, text, food, forms }) => [roll, `${title}. ${forms ? text.replace('{n}', `${food} ${forms[2]}`) : text}`]) } },
    { id: 'hold-unguarded', chapter: 'hold', title: 'Nehlídaná tvrz', source: 'handbook', text: ['Za každý týden, kdy je tvrz bez vás a bez strážných, hoď k6. Jiní najatí ji neubrání a strážný, který bez výplaty nepracuje, taky ne.'], table: { head: ['k6', 'Co se stane'], rows: UNGUARDED.map(({ roll, title, text, count, food, forms }) => [roll, `${title}. ${forms ? text.replace('{n}', `${count || food} ${forms[2]}`) : text}`]) } },
    { id: 'hold-battle', chapter: 'hold', title: 'Bitva o tvrz', source: 'handbook', text: ['Obě strany hodí tolika kostkami, kolik mají bodů. Každá ⚔ ubere druhé straně bod a ta si vybere, co ztratila. Kdo je na nule, prohrál.', 'V každém kole se navíc jednomu z vás něco přihodí. Bez vás i bez strážných tvrz padne bez boje.'], table: { head: ['Obrana', 'Body'], rows: [['Bojujete taky', '+1'], ['Každých 10 strážných', '+1, nejvýš +5'], ['Hradby', '+2, poškozené +1'], ['Padací mříž, strážní věž, vodní příkop', 'po +1'], ['Strážní mají hlad', '−1']] }, view: 'stronghold' },
    { id: 'hold-attack', chapter: 'hold', title: 'Síla útočníků', source: 'handbook', table: { head: ['Útok', 'Body'], rows: [['Každých 20 útočníků', '+1, nejvýš +5'], ['Vede je velitel', '+1'], ['Mají žebříky nebo háky', '+1'], ['Mají beranidlo', '+1'], ['Každá nestvůra', '+1'], ['Někteří létají', '+1']] } },
    { id: 'hold-siege', chapter: 'hold', title: 'Obléhání', source: 'handbook', text: ['Ven se nedostanete bez boje. Každých pět lidí sní denně 1 jídlo ze skladu, vodu dá studna.', 'Výpad na obléhatele je bitva v poli: bod obrany dá až 20 strážných, hradby ani příkop nepomůžou, ale jim zase žebříky a beranidlo.'] },

    /* --- Postava --- */
    { id: 'experience', chapter: 'growth', title: 'Zkušenosti', source: 'homebrew', text: ['Na konci sezení odpovíte na otázky, za každé ano 1 zkušenost. Nejvíc jich nastřádáš 25.', 'Magické talenty bez učitele nebo knihy stojí trojnásobek.'], table: { head: ['Úroveň', 'Cena'], rows: RANK_COST.slice(1).map((cost, index) => [index + 1, cost]) }, open: ['session'] },
    { id: 'reputation', chapter: 'growth', title: 'Reputace', source: 'handbook', text: ['Mladý začíná na 0, dospělý na 1, starý na 2. Roste za činy, o kterých se bude vyprávět.', 'Na novém místě hoď tolika kostkami, u jiného rodu o dvě méně. Jediná ⚔ a vědí, kdo jsi.'] },
    { id: 'small', chapter: 'growth', title: 'Malé druhy', source: 'homebrew', text: ['Půlčíci a skřeti mají trvale +1 k Plížení a jezdí jen na vlcích a ponících.', 'Dlouhý luk a zbraň nablízko, která není lehká, jim dá −1 k Mrštnosti. Těžkou jednoruční drží obouruč, těžkou obouruční neudrží.'] },
    { id: 'creation', chapter: 'growth', title: 'Nová postava', source: 'homebrew', table: { head: ['Věk', 'Vlastnosti', 'Dovednosti', 'Talenty'], rows: [['Mladá', 15, 10, 1], ['Dospělá', 14, 14, 2], ['Stará', 13, 18, 3]] }, text: ['Vlastnost 2 až 4, klíčová pro rod nebo povolání 5, pro oboje 6. Dovednost nad 1 jen z povolání, třetí úroveň stojí dva body.', 'Dospělá a stará si může místo obecného talentu vzít nemagický talent povolání na II.'], open: ['wizard'] },
    { id: 'skills', chapter: 'growth', title: 'Dovednosti', source: 'handbook', table: { head: ['Dovednost', 'Vlastnost', 'Na co'], rows: ATTRIBUTES.flatMap(attribute => attribute.skills.map(id => [SKILLS[id].name, attribute.name, SKILLS[id].hint])) } }
];
export const RULE_BY_ID = Object.fromEntries(RULES.map(rule => [rule.id, rule]));
export const ruleText = (rule) => [...(rule.text || []), ...(rule.table ? rule.table.rows.map(row => row.join(' ')) : [])].join(' ');
