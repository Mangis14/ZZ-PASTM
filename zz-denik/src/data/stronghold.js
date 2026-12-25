/* Tvrz: miesta, stavby, najatí ľudia a tabuľky z Příručky (kapitola 8 a str. 194).
   Domáce pravidlá na tom nič nemenia; Stavitel platí v znení talentov skupiny.
   Suroviny majú mená z katalógu, aby sa dali presúvať z batohu a rátať cenou. */

export const FOOD = 'Jídlo';

/* Z čoho sa stavia. `needs` je zoznam možností: stačí jedna z nich. */
const WOOD_TOOLS = ['pila', 'kladivo'];
const STONE_TOOLS = ['velké kladivo', 'krumpáč'];
const ALL_TOOLS = ['velké kladivo', 'krumpáč', 'pila', 'kladivo'];
const EARTH_TOOLS = ['krumpáč', 'lopata'];

export const SITES = [
    { id: 'ruin', name: 'Vyčištěné místo', text: 'Starý hrad, sklepení nebo jeskyně, kterou jste vyčistili. Aspoň dva čtvrtdny práce a hod na Řemesla.', ruin: true },
    { id: 'cottage', name: 'Chalupa', needs: [{ of: { 'Dřevo': 200 }, tools: WOOD_TOOLS }], days: 7, price: 1000 },
    { id: 'tower', name: 'Věž', needs: [{ of: { 'Dřevo': 200 }, tools: WOOD_TOOLS }, { of: { 'Kámen': 400 }, tools: STONE_TOOLS }], days: 14, price: 2000 },
    { id: 'stoneHouse', name: 'Kamenný dům', needs: [{ of: { 'Kámen': 600 }, tools: STONE_TOOLS }], days: 30, price: 3000 },
    { id: 'farm', name: 'Statek', needs: [{ of: { 'Dřevo': 400 }, tools: WOOD_TOOLS }], days: 30, price: 5000 },
    { id: 'fort', name: 'Pevnůstka', needs: [{ of: { 'Dřevo': 1000, 'Kámen': 200 }, tools: ALL_TOOLS }], days: 60, price: 25000 },
    { id: 'fortress', name: 'Pevnost', needs: [{ of: { 'Dřevo': 1000, 'Kámen': 5000 }, tools: ALL_TOOLS }], days: 365, price: 100000 },
    { id: 'castle', name: 'Hrad', needs: [{ of: { 'Dřevo': 1000, 'Kámen': 20000 }, tools: ALL_TOOLS }], days: 1825, price: 300000 },
    { id: 'palace', name: 'Palác', needs: [{ of: { 'Dřevo': 2000, 'Kámen': 50000 }, tools: ALL_TOOLS }], days: 3650, price: 1000000 }
];
export const SITE_BY_ID = Object.fromEntries(SITES.map(site => [site.id, site]));

export const GROUPS = [
    { id: 'home', name: 'Domov' },
    { id: 'defense', name: 'Obrana' },
    { id: 'craft', name: 'Dílny' },
    { id: 'food', name: 'Jídlo a zvířata' }
];

/* `after` = čo už musí stáť, `builder` = treba talent Stavitel, `condition` =
   čo posúdi hráč alebo Vypravěč, `many` = dá sa mať viac kusov. */
export const BUILDINGS = [
    { id: 'fireplace', group: 'home', name: 'Krb', needs: [{ of: { 'Kámen': 20 } }], days: 1, text: 'V tvrzi tě netrápí zima ani tma.' },
    { id: 'library', group: 'home', name: 'Knihovna', condition: 'větší sbírka knih', needs: [{ of: { 'Dřevo': 100 }, tools: WOOD_TOOLS }], days: 7, reputation: 1, text: 'Doma máš k Příběhům vybavení +2.' },
    { id: 'scriptorium', group: 'home', name: 'Skriptorium', builder: true, condition: 'inkoust a brk', needs: [{ of: { 'Dřevo': 100 }, tools: WOOD_TOOLS }], days: 7, reputation: 1, text: 'Vybavení +2, když zapisuješ kouzlo do grimoáru.' },
    { id: 'shrine', group: 'home', name: 'Svatyně', builder: true, needs: [{ of: { 'Dřevo': 80 }, tools: WOOD_TOOLS }, { of: { 'Kámen': 80 }, tools: STONE_TOOLS }], days: 7, reputation: 1, text: 'Po návratu z cest dostaneš o 1 Vůli víc.' },
    { id: 'well', group: 'home', name: 'Studna', needs: [{ of: { 'Kámen': 50 }, tools: ['velké kladivo', 'lopata'] }], days: 14, text: 'Voda pro všechny, i v obležení. Měch si kdykoli doplníš na k12.' },
    { id: 'stables', group: 'home', name: 'Stáje', needs: [{ of: { 'Dřevo': 400 }, tools: WOOD_TOOLS }], days: 2, text: 'Jízdní zvířata jsou v bezpečí a najedená.' },
    { id: 'dovecote', group: 'home', name: 'Holubník', condition: 'chycení holubi (hod na Zvířata)', needs: [{ of: { 'Dřevo': 30 }, tools: WOOD_TOOLS }], days: 1, reputation: 1, text: 'Asi tucet holubů. Vezmi si je v kleci na cestu, vypuštěný holub doletí se zprávou domů.' },
    { id: 'shootingRange', group: 'home', name: 'Střelnice', needs: [{ of: { 'Dřevo': 20 }, tools: WOOD_TOOLS }], days: 1, practice: 'marksmanship', text: 'Čtvrtden cviku dá 1 zkušenost, která platí jen na Střelbu.' },
    { id: 'trainingGrounds', group: 'home', name: 'Cvičiště', needs: [{ of: { 'Dřevo': 40 }, tools: WOOD_TOOLS }], days: 2, practice: 'melee', text: 'Čtvrtden cviku dá 1 zkušenost, která platí jen na Boj zblízka.' },
    { id: 'marketplace', group: 'home', name: 'Tržiště', needs: [{ of: { 'Dřevo': 60 }, tools: WOOD_TOOLS }], days: 7, reputation: 1, text: 'Kupci sem jezdí sami. Seženeš totéž co ve vesnici a nikoho neplatíš.' },

    { id: 'ramparts', group: 'defense', name: 'Hradby', builder: true, needs: [{ of: { 'Kámen': 600 } }], days: 30, reputation: 1, text: 'Obrana +2. Poškozené dají +1, prolomené nic.' },
    { id: 'portcullis', group: 'defense', name: 'Padací mříž', builder: true, after: ['ramparts', 'forge'], needs: [{ of: { 'Železo': 100 } }], days: 7, text: 'Obrana +1.' },
    { id: 'guardTower', group: 'defense', name: 'Strážní věž', builder: true, needs: [{ of: { 'Dřevo': 200 }, tools: WOOD_TOOLS }, { of: { 'Kámen': 400 }, tools: STONE_TOOLS }], days: 14, text: 'Obrana +1 a doma +2 k Ostražitosti.' },
    { id: 'moat', group: 'defense', name: 'Vodní příkop', builder: true, after: ['ramparts'], needs: [{ of: {}, tools: EARTH_TOOLS }], days: 30, reputation: 1, text: 'Obrana +1.' },
    { id: 'dungeon', group: 'defense', name: 'Žalář', many: true, needs: [{ of: { 'Kámen': 50, 'Železo': 20 }, tools: ['velké kladivo', 'pila', 'kladivo'] }], days: 7, reputation: 1, text: 'Místo pro čtyři vězně. Hlídá je někdo z vás, nebo Žalářník.' },
    { id: 'gallows', group: 'defense', name: 'Šibenice', needs: [{ of: { 'Dřevo': 20 }, tools: WOOD_TOOLS }], days: 1, reputation: 1, text: 'Po veřejné popravě se vám nezvaní hosté na čas vyhnou: příští událost se hází na Reputaci o 2 nižší.' },
    { id: 'vault', group: 'defense', name: 'Pokladnice', builder: true, needs: [{ of: { 'Kámen': 200, 'Dřevo': 100, 'Železo': 10 }, tools: ALL_TOOLS }], days: 14, text: 'Okované dveře mají zbroj 12 a vydrží 50 zranění.' },

    { id: 'forge', group: 'craft', name: 'Kovárna', builder: true, after: ['fireplace'], needs: [{ of: { 'Železo': 60, 'Kámen': 400 }, tools: ['velké kladivo', 'kladivo'] }], days: 7, reputation: 1, text: 'Kovář tu za čtvrtden přetaví 12 rud na železo.' },
    { id: 'tannery', group: 'craft', name: 'Koželužna', many: true, needs: [{ of: { 'Dřevo': 100 }, tools: WOOD_TOOLS }], days: 2, text: 'Koželuh tu za čtvrtden vydělá 12 kožešin na useň.' },
    { id: 'tailorShop', group: 'craft', name: 'Krejčovská dílna', builder: true, needs: [{ of: { 'Dřevo': 100 }, tools: WOOD_TOOLS }], days: 2, text: 'Krejčí tu za čtvrtden utká z 12 vln látku. K šití oděvů máš vybavení +2.' },
    { id: 'mill', group: 'craft', name: 'Mlýn', many: true, builder: true, needs: [{ of: { 'Dřevo': 400, 'Kámen': 10 }, tools: WOOD_TOOLS }], days: 14, text: 'Mlynář tu za čtvrtden semele 12 obilí na mouku.' },
    { id: 'mine', group: 'craft', name: 'Důl', many: true, builder: true, needs: [{ of: { 'Dřevo': 60 }, tools: ['velké kladivo', 'krumpáč', 'lopata'] }], days: 30, reputation: 1, text: 'Pro 12 horníků. Každý vytěží 2 rudy za čtvrtden. Jednou týdně hrozí zával.' },
    { id: 'quarry', group: 'craft', name: 'Lom', many: true, needs: [{ of: {}, tools: ['velké kladivo', 'krumpáč', 'lopata'] }], days: 1, text: 'Pro 12 lidí. Každý naláme 2 kameny za čtvrtden.' },

    { id: 'bakery', group: 'food', name: 'Pekárna', many: true, builder: true, after: ['fireplace'], needs: [{ of: { 'Kámen': 200, 'Dřevo': 40 }, tools: ['velké kladivo', 'pila'] }], days: 7, text: 'Pekař nebo Kuchař tu za čtvrtden upeče z 12 mouky 12 jídla.' },
    { id: 'inn', group: 'food', name: 'Hostinec', builder: true, needs: [{ of: { 'Dřevo': 250 }, tools: WOOD_TOOLS }, { of: { 'Kámen': 500 }, tools: STONE_TOOLS }], days: 7, reputation: 1, text: 'Hostinský nebo někdo z vás tu za čtvrtden uvaří z 12 masa a plodin 12 jídla.' },
    { id: 'rootCellar', group: 'food', name: 'Sklep', builder: true, needs: [{ of: { 'Kámen': 200 }, tools: STONE_TOOLS }], days: 7, text: 'Obilí, mouka, maso, plodiny i jídlo tu vydrží desetkrát déle.' },
    { id: 'field', group: 'food', name: 'Pole', many: true, needs: [{ of: {}, tools: EARTH_TOOLS }], days: 30, text: 'Jednou za podzim sklidíš 300 obilí. Je to týden práce.' },
    { id: 'garden', group: 'food', name: 'Zahrada', many: true, needs: [{ of: {}, tools: EARTH_TOOLS }], days: 30, text: 'Na jaře a v létě dá 10 plodin týdně za čtvrtden práce.' },
    { id: 'pasture', group: 'food', name: 'Pastvina', many: true, herd: 'cow', needs: [{ of: { 'Dřevo': 20 } }], days: 1, text: 'Pro 12 krav. Dojení zabere denně čtvrtden a dá 1 jídlo za krávu.' },
    { id: 'pigsty', group: 'food', name: 'Vepřín', many: true, herd: 'pig', needs: [{ of: { 'Dřevo': 50 }, tools: WOOD_TOOLS }], days: 1, text: 'Pro 12 prasat. Poražené dá 6 masa.' },
    { id: 'sheepfold', group: 'food', name: 'Ovčín', many: true, herd: 'sheep', needs: [{ of: { 'Dřevo': 20 } }], days: 1, text: 'Pro 12 ovcí. Dvakrát ročně je ostříháš, za čtvrtden 2 vlny z každé.' },

    // Zdroje surovín z nášho Zboží. Čo stoja, Příručka nehovorí.
    { id: 'beehives', group: 'food', name: 'Úl', many: true, ours: true, text: 'Třikrát ročně 2 medy a k nim vosk.' },
    { id: 'saltworks', group: 'craft', name: 'Solivar', ours: true, text: 'Zdroj soli. Kolik jí dá, řekne Vypravěč.' }
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map(building => [building.id, building]));

/* Stáda: čo dá zviera za života a po porážke, a koľko mláďat pribudne za rok.
   Lůj podľa nášho Zboží: polovica masa, zaokrúhlená nahor. */
export const HERDS = {
    cow: { id: 'cow', name: 'Krávy', forms: ['kráva', 'krávy', 'krav'], building: 'pasture', meat: 8, young: 'k6', youngForms: ['tele', 'telata', 'telat'], condition: 'jen s býkem' },
    pig: { id: 'pig', name: 'Prasata', forms: ['prase', 'prasata', 'prasat'], building: 'pigsty', meat: 6, young: '2k6', youngForms: ['sele', 'selata', 'selat'] },
    sheep: { id: 'sheep', name: 'Ovce', forms: ['ovce', 'ovce', 'ovcí'], building: 'sheepfold', meat: 5, young: 'k6', youngForms: ['jehně', 'jehňata', 'jehňat'], wool: 2 }
};
export const HERD_SIZE = 12;

/* Mzdy v meďákoch za deň. `rare` = neobvyklý: vo vesnici ho nájdeš na 4 a viac. */
export const HIRELINGS = [
    { id: 'guard', name: 'Strážný', forms: ['strážný', 'strážní', 'strážných'], wage: 10, text: 'Hlídá, když jste pryč. Každých deset dá +1 k obraně, nejvíc +5.' },
    { id: 'handyman', name: 'Údržbář', forms: ['údržbář', 'údržbáři', 'údržbářů'], wage: 3, text: 'Stará se o údržbu bez hodu.' },
    { id: 'masterBuilder', name: 'Mistr stavitel', forms: ['mistr stavitel', 'mistři stavitelé', 'mistrů stavitelů'], wage: 20, rare: true, text: 'Staví za vás. Má talent, nářadí a vždy uspěje.' },
    { id: 'carpenter', name: 'Tesař', forms: ['tesař', 'tesaři', 'tesařů'], wage: 7, rare: true, text: 'Vyrobí a postaví všechno ze dřeva, vždy uspěje.' },
    { id: 'farmer', name: 'Farmář', forms: ['farmář', 'farmáři', 'farmářů'], wage: 5, text: 'Obdělá Pole a Zahradu, dojí na Pastvině a stříhá v Ovčíně.' },
    { id: 'innkeeper', name: 'Hostinský', forms: ['hostinský', 'hostinští', 'hostinských'], wage: 12, rare: true, building: 'inn', text: 'Vede Hostinec.' },
    { id: 'baker', name: 'Pekař', forms: ['pekař', 'pekaři', 'pekařů'], wage: 6, building: 'bakery', text: 'Peče v Pekárně.' },
    { id: 'miller', name: 'Mlynář', forms: ['mlynář', 'mlynáři', 'mlynářů'], wage: 8, building: 'mill', text: 'Mele ve Mlýně.' },
    { id: 'smith', name: 'Kovář', forms: ['kovář', 'kováři', 'kovářů'], wage: 10, rare: true, building: 'forge', text: 'Taví rudu v Kovárně. Zbraně, zbroj i věci ze železa vyrobí vždy.' },
    { id: 'tanner', name: 'Koželuh', forms: ['koželuh', 'koželuzi', 'koželuhů'], wage: 6, rare: true, building: 'tannery', text: 'Vydělává kůže v Koželužně. Věci z usně vyrobí vždy.' },
    { id: 'tailor', name: 'Krejčí', forms: ['krejčí', 'krejčí', 'krejčích'], wage: 8, building: 'tailorShop', text: 'Tká v Krejčovské dílně. Oděvy ušije vždy.' },
    { id: 'bowyer', name: 'Lukař', forms: ['lukař', 'lukaři', 'lukařů'], wage: 10, rare: true, text: 'Luky, kuše, praky i šípy vyrobí vždy.' },
    { id: 'miner', name: 'Horník', forms: ['horník', 'horníci', 'horníků'], wage: 4, building: 'mine', crew: 12, text: 'Těží v Dole.' },
    { id: 'quarryWorker', name: 'Lamač kamene', forms: ['lamač kamene', 'lamači kamene', 'lamačů kamene'], wage: 3, building: 'quarry', crew: 12, text: 'Láme kámen v Lomu.' },
    { id: 'lumberjack', name: 'Dřevorubec', forms: ['dřevorubec', 'dřevorubci', 'dřevorubců'], wage: 4, text: 'V lese pokácí 2 dřeva za čtvrtden.' },
    { id: 'hunter', name: 'Lovec', forms: ['lovec', 'lovci', 'lovců'], wage: 6, text: 'Za čtvrtden přinese 1 maso a 1 kožešinu. Jednou týdně riskuje kůži.' },
    { id: 'jailer', name: 'Žalářník', forms: ['žalářník', 'žalářníci', 'žalářníků'], wage: 8, building: 'dungeon', text: 'Hlídá vězně v Žaláři.' },
    { id: 'executioner', name: 'Kat', forms: ['kat', 'kati', 'katů'], wage: 0, fee: 10, building: 'gallows', text: 'Bere 1 stříbrný za popravu, ne denní mzdu.' }
];
export const HIRELING_BY_ID = Object.fromEntries(HIRELINGS.map(hireling => [hireling.id, hireling]));

/* Spracovanie surovín: jeden človek zvládne za čtvrtden tucet. */
export const BATCH = 12;
export const CONVERSIONS = [
    { id: 'smith', from: ['Železná ruda'], to: 'Železo' },
    { id: 'miller', from: ['Obilí'], to: 'Mouka' },
    { id: 'baker', from: ['Mouka'], to: FOOD },
    { id: 'innkeeper', from: ['Maso', 'Plodiny', 'Ryby'], to: FOOD },
    { id: 'tanner', from: ['Kožešina'], to: 'Useň' },
    { id: 'tailor', from: ['Vlna'], to: 'Látka' }
];
export const GATHERING = [
    { id: 'miner', gives: { 'Železná ruda': 2 } },
    { id: 'quarryWorker', gives: { 'Kámen': 2 } },
    { id: 'lumberjack', gives: { 'Dřevo': 2 } },
    { id: 'hunter', gives: { 'Maso': 1, 'Kožešina': 1 } }
];
/* Vydrží jeden deň, takže týždeň bez Sklepa neprežijú. */
export const PERISHABLE = ['Maso', 'Plodiny', 'Ryby', 'Mléko'];

export const FLAWS = [
    { roll: 1, id: 'leak', name: 'Teče střecha', text: 'V zimě a na podzim je uvnitř zima.' },
    { roll: 2, id: 'rats', name: 'Hemží se to krysami', text: 'Krysy najdeš v Průvodci Vypravěče.' },
    { roll: 3, id: 'claim', name: 'Někdo si ji nárokuje', text: 'Kdo to je, ví Vypravěč.' },
    { roll: 4, id: 'ghost', name: 'Straší v ní duch', text: 'Zatím vám dal pokoj.' },
    { roll: 5, id: 'harpies', name: 'Hnízdí v ní harpyje', text: 'Celé hejno. A nerady se stěhují.' },
    { roll: 6, id: 'undead', name: 'Mrtví tu nemají klid', text: 'Občas některý vstane.' }
];

export const UNPAID = [
    { roll: 1, leaves: true, rumor: { dice: 2 }, text: 'Odešel a pomlouvá tě. Příští událost se hází se 2 kostkami navíc.', many: 'Odešli a pomlouvají tě. Příští událost se hází se 2 kostkami navíc.' },
    { roll: 2, leaves: true, text: 'Odešel a vzal s sebou něco cenného. Co, určí Vypravěč.', many: 'Odešli a vzali s sebou něco cenného. Co, určí Vypravěč.' },
    { roll: 3, mutiny: true, text: 'Vzbouřil ostatní a odešli všichni.' },
    { roll: 4, idle: true, text: 'Zůstal, ale dokud nedostane zaplaceno, nehne prstem.', many: 'Zůstali, ale dokud nedostanou zaplaceno, nehnou prstem.' },
    { roll: 5, rumor: { reputation: 1 }, text: 'Pracuje dál, ale pomlouvá tě. Příští událost se hází na Reputaci o 1 vyšší.', many: 'Pracují dál, ale pomlouvají tě. Příští událost se hází na Reputaci o 1 vyšší.' },
    { roll: 6, text: 'Pracuje dál a mlčí.', many: 'Pracují dál a mlčí.' }
];

const MEALS = ['jídlo', 'jídla', 'jídel'];
export const UNGUARDED = [
    { roll: 1, id: 'occupied', flee: true, title: 'Tvrz je obsazená', text: 'Místní pán nebo skřetí náčelník tu nechal {n}. Najatí utekli.', count: '2k6', forms: ['muže', 'muže', 'mužů'] },
    { roll: 2, id: 'rivals', flee: true, title: 'Bydlí tu jiní dobrodruzi', text: 'Vyžeňte je, nebo se dohodněte. Najatí utekli.' },
    { roll: 3, id: 'harpies', flee: true, stealsFood: true, title: 'Usadily se tu harpyje', text: 'Snědly všechno jídlo, rozkradly, co se lesklo, a vyhnaly lidi. Vyžeňte je a tvrz znovu vyčistěte.' },
    { roll: 4, id: 'bear', title: 'V tvrzi má doupě šedý medvěd', text: 'Lidé zůstali, jen se mu vyhýbají.' },
    { roll: 5, food: '2k6', title: 'Přespali tu pocestní', text: 'Nechali po sobě nepořádek a snědli {n}.', forms: MEALS },
    { roll: 6, title: 'Nikdo si nevšiml, že jste pryč', text: 'Tentokrát to vyšlo.' }
];

export const NEGLECT = [
    { roll: 1, id: 'fire', title: 'Vypukl požár', text: 'Shořelo, co mohlo.' },
    { roll: 2, id: 'collapse', title: 'Něco se zřítilo', text: 'Bude se to muset postavit znovu.' },
    { roll: 3, id: 'accident', title: 'Někdo spadl', text: 'Kritické zranění tupou zbraní.' },
    { roll: 4, id: 'rats', food: '2k6', title: 'Nastěhovaly se krysy', text: 'Sežraly {n}.', forms: MEALS },
    { roll: 5, id: 'leak', title: 'Teče střecha', text: 'V zimě a na podzim všichni uvnitř prochladnou. Oprava je čtvrtden práce a hod na Řemesla.' },
    { roll: 6, title: 'Tvrz drží', text: 'I bez údržby. Tentokrát.' }
];

/* Čo sa počas bitky stane postavám; `open` rovno otvorí správny list. */
export const BATTLE_EVENTS = [
    { roll: 1, id: 'fall', title: 'Strčili tě přes okraj', text: 'Padáš z výšky {n} metrů.' },
    { roll: 2, id: 'surrounded', title: 'Jsi obklíčený', text: 'Proti tobě stojí {n}. Vydrž dvě kola, pak přijde pomoc.' },
    { roll: 3, id: 'duel', title: 'Tváří v tvář', text: 'Jeden z útočníků si vybral právě tebe. Rozhodne boj zblízka.' },
    { roll: 4, id: 'ladders', title: 'Žebříky!', text: 'Shoď je, nebo házej kamení. Hoď na Svaly, úspěch vyřadí k3 útočníky.' },
    { roll: 5, id: 'commander', title: 'Velitel útočníků', text: 'Stojí přímo před tebou. Bojujete, dokud jeden nepadne.' },
    { roll: 6, id: 'mighty', title: 'Dva proti silnému', text: 'Ty a jeden z druhů stojíte proti nestvůře nebo veliteli.' }
];
