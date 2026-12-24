/* Cesty povolaní: každý stupeň, ktorý stojí Vůli, sa dá zaplatiť jedným
   ťuknutím. Texty a čísla sú podľa talentov skupiny (majú prednosť).

   type 'simple' = pevná cena 1 Vůle, 'effect' = koľko Vůle, taký účinok
   (`resultLabel` je popiska počtu: jedna pre všetky, alebo tri tvary).
   `when`: kedy sa hodí (fight, journey, social, craft); `run`: čo má denník
   po zaplatení urobiť sám. */
import { getTalentActions } from '../utils/talents.js';

const once = (id, minRank, title, description, when, run, cost = 1) => ({ id, minRank, type: 'simple', title, description, when, run, cost });
const scaled = (id, minRank, title, description, resultLabel, when, extra = {}) => ({ id, minRank, type: 'effect', title, description, resultLabel, when, ...extra });

const WILL = ['účinný bod vůle', 'účinné body vůle', 'účinných bodů vůle'];
const PATHS = {
    path_of_praise: [
        scaled('praise-ally', 1, 'Postavit společníka', 'Vyřazený společník do střední vzdálenosti vstane. Za každou Vůli má zpět 1 bod vlastnosti, která mu klesla na nulu.', ['bod společníkovi', 'body společníkovi', 'bodů společníkovi'], 'fight'),
        scaled('praise-group', 2, 'Povzbudit družinu', 'Tolik společníků do střední vzdálenosti si obnoví 1 bod vlastnosti, kterou určíš.', ['společník', 'společníci', 'společníků'], 'fight')
    ],
    path_of_song: [
        scaled('song-attention', 1, 'Upoutat pozornost', 'Posluchači na krátkou vzdálenost mají postih k Ostražitosti.', 'k Ostražitosti', 'social', { sign: '−' })
    ],
    path_of_war_cry: [
        scaled('war-cry-attack', 1, 'Válečný pokřik', 'Společníci do střední vzdálenosti mají na jedno kolo bonus k útoku.', 'k útoku družiny', 'fight', { sign: '+' }),
        scaled('war-cry-scare', 2, 'Ohlušující řev', 'Nepřátelé do střední vzdálenosti mají na jedno kolo postih k útoku.', 'k útoku nepřátel', 'fight', { sign: '−' })
    ],
    path_of_the_blade: [
        once('blade-extra', 2, 'Útok navíc', 'Po všech akcích hned udeř zblízka ještě jednou. Jednou za kolo.', 'fight', 'extraAttack')
    ],
    path_of_the_enemy: [
        once('enemy-initiative', 1, 'Vyměnit iniciativu', 'Vezmi si libovolnou kartu, kterou v tomhle kole nikdo nemá. Příští kolo se vrátíš ke své.', 'fight', 'swapInitiative'),
        once('enemy-undefended', 2, 'Nebránitelný útok', 'Cíl nesmí jeden tvůj útok odrazit ani se mu vyhnout.', 'fight'),
        once('enemy-riposte', 3, 'Protiútok', 'Přebytečné ⚔ z odražení se počítají jako útok, proti kterému se nejde bránit.', 'fight')
    ],
    path_of_the_shield: [
        once('shield-ally', 1, 'Krýt společníka', 'Štítem nebo zbraní odrazíš útok mířený na společníka na krátkou vzdálenost. Je to tvoje akce.', 'fight', 'parryAlly'),
        once('shield-free', 2, 'Odražení zdarma', 'Tohle odražení se nepočítá do tvých akcí.', 'fight', 'parryFree')
    ],
    path_of_the_knight: [
        once('knight-card', 1, 'Karta iniciativy navíc', 'Lízni si kartu navíc a vyber lepší.', 'fight', 'drawInitiative'),
        scaled('knight-block', 2, 'Vyrušit zásah ze sedla', 'Na zvířeti: každá Vůle zruší jeden ⚔ útoku.', ['zrušený ⚔', 'zrušené ⚔', 'zrušených ⚔'], 'fight')
    ],
    path_of_the_companion: [
        once('companion-guard', 1, 'Zvíře tě brání', 'Dokud jsi vyřazený, zvíře stojí nad tebou.', 'fight'),
        once('companion-attack', 3, 'Zvíře útočí s tebou', 'Zvíře zaútočí ve stejnou chvíli jako ty.', 'fight')
    ],
    path_of_the_plains: [
        once('plains-hex', 1, 'O hex dál', 'Zvíře dnes v otevřeném terénu ujede o hex víc.', 'journey'),
        once('plains-flee', 2, 'Ujet z boje', 'Utečeš z boje bez házení.', 'fight'),
        once('plains-speed', 3, 'Tryskem', 'Pohyblivost zvířete je na jedno kolo o stupeň vyšší.', 'fight')
    ],
    path_of_lies: [
        once('lies-detect', 1, 'Poznat lež', 'Vypravěč ti prozradí, jestli postava lže. Neřekne o čem.', 'social'),
        once('lies-believe', 2, 'Uvěří ti', 'Automatický úspěch při Manipulaci.', 'social'),
        once('lies-debt', 3, 'Nic si nevezme', 'Po úspěšné Manipulaci po tobě cíl nic nechce a nezaútočí.', 'social')
    ],
    kupec_cesta_pokladu: [
        scaled('treasure-stock', 2, 'Zboží bude na skladě', 'Neobvyklý předmět stojí 1 Vůli, vzácný 2. Můžeš si nejdřív hodit.', WILL, 'social', { maxSpent: 2 }),
        once('treasure-search', 3, 'Najít skrýše', 'V místnosti najdeš všechny tajné dveře a skryté poklady.', 'journey')
    ],
    path_of_the_forest: [
        once('forest-success', 1, 'Jistá ruka v divočině', 'Automatický úspěch při hledání potravy, lovu nebo udávání směru.', 'journey'),
        once('forest-cold', 2, 'Zima mi nevadí', 'Automatický úspěch při odolávání zimě.', 'journey'),
        once('forest-sated', 3, 'Den bez jídla a pití', 'Dnes nemusíš jíst ani pít.', 'journey', 'sated')
    ],
    path_of_the_beast: [
        once('beast-scout', 1, 'Zvíře na výzvědách', 'Zvíře prozkoumá okolí a varuje před hrozbou.', 'journey'),
        once('beast-fight', 3, 'Zvíře po tvém boku', 'Zvíře s tebou jedno kolo bojuje.', 'fight')
    ],
    path_of_the_arrow: [
        once('arrow-extra', 2, 'Výstřel navíc', 'Po všech akcích hned vystřel ještě jednou. Jednou za kolo.', 'fight', 'extraAttack')
    ],
    path_of_acrobatics: [
        once('acrobatics-die', 1, 'Akrobacie: +k8', 'K hodu na Mrštnost s vybavením přidáš k8.', 'journey', 'moveDie'),
        once('acrobatics-escape', 2, 'Vyvléknout se', 'Dostaneš se z pout nebo se protáhneš malým otvorem.', 'journey'),
        scaled('acrobatics-fall', 3, 'Kočičí dopad', 'Pád tě zraní míň.', 'zranění z pádu méně', 'journey', { maxSpent: 5 })
    ],
    path_of_dexterity: [
        once('dexterity-tools', 1, 'Obejít se bez nářadí', 'S improvizovaným nástrojem nemáš postih a dostaneš kostku vybavení.', 'journey'),
        scaled('dexterity-unseen', 3, 'Nikdo si nevšiml', 'Protivník má u hodu na Ostražitost méně úspěchů.', ['úspěch Ostražitosti pryč', 'úspěchy Ostražitosti pryč', 'úspěchů Ostražitosti pryč'], 'social')
    ],
    path_of_shadows: [
        scaled('shadows-range', 2, 'Ze stínu', 'Bonus k modifikátoru vzdálenosti při přepadení.', 'k přepadení', 'fight', { sign: '+' }),
        scaled('shadows-group', 3, 'Krýt družinu', 'Hodíš na Plížení i za společníky, jedna Vůle za osobu.', ['osoba za tebou', 'osoby za tebou', 'osob za tebou'], 'journey')
    ],
    path_of_destruction: [
        once('destruction-instant', 3, 'Zničit naráz', 'Úspěšný hod okamžitě zničí předmět s třídou zbroje do 8.', 'craft')
    ],
    path_of_durability: [
        scaled('durability-repair', 1, 'Jistá oprava', 'Každá Vůle je jeden úspěch při opravě.', ['úspěch při opravě', 'úspěchy při opravě', 'úspěchů při opravě'], 'craft'),
        once('durability-shield', 2, 'Vydrží to', 'Předmět ignoruje první bod poškození.', 'craft'),
        scaled('durability-bonus', 3, 'Vylepšit vybavení', 'Zvýšíš bonus předmětu, každému jen jednou. Stojí dvojnásobek nového bonusu.', WILL, 'craft')
    ],
    path_of_adaptability: [
        once('adaptability-item', 1, 'Dočasný předmět', 'Vyrobíš předmět na jedno použití bez vybavení.', 'craft'),
        scaled('adaptability-bonus', 2, 'Lepší dočasný předmět', 'Druhý stupeň: bonus +1. Třetí stupeň: až +3, jedna Vůle za každý bod.', 'bonus předmětu', 'craft', { sign: '+', maxResult: rank => (rank >= 3 ? 3 : 1) })
    ],
    path_of_protection: [
        once('protection-topple', 1, 'Povalit na dálku', 'Dlouhá akce: povalíš protivníka na střední vzdálenost.', 'fight'),
        once('protection-swap', 2, 'Vyměnit si místo', 'Krátká akce: prohodíš se se spojencem na krátkou vzdálenost.', 'fight'),
        scaled('protection-take', 3, 'Schytat to za něj', 'Zranění spojence na krátkou vzdálenost utrpíš ty. Zbroj si hodíš až potom.', 'zranění převezmeš', 'fight')
    ],
    path_of_fate: [
        once('fate-edge', 1, 'Osud je na mé straně', 'Do konce kola máš +1 k útokům i obraně proti jednomu protivníkovi.', 'fight', 'edge')
    ],
    path_of_holy_vow: [
        once('vow-die', 1, 'Svatý slib', 'Kostka navíc k hodu, který souvisí s tvou přísahou.', 'fight', 'vow')
    ],
    path_of_the_hound: [
        once('hound-attack', 1, 'Pes bojuje', 'Pes v tvém kole zaútočí s tebou.', 'fight'),
        once('hound-armor', 2, 'Pes najde skulinu', 'Pes při útoku ignoruje zbroj.', 'fight')
    ],
    path_of_the_commander: [
        once('commander-move', 1, 'Rozkaz k pohybu', 'Spojenec na střední vzdálenost hned tasí, běží, ustoupí nebo se připraví.', 'fight'),
        once('commander-attack', 3, 'Rozkaz k útoku', 'Spojenec na střední vzdálenost hned zaútočí: sek, bodnutí, úder, výstřel nebo zteč.', 'fight', null, 2)
    ],
    path_of_the_scholar: [
        once('scholar-legend', 1, 'O tomhle jsem četl', 'Hoď na Příběhy. Každý úspěch navíc ti dá +1 k pozdějšímu hodu, který s tím souvisí.', 'journey', 'legend'),
        once('scholar-inspire', 2, 'Inspirovat spojence', 'Než si spojenec hodí, hoď na Empatii. První úspěch mu dá +2, každý další +1. Při neúspěchu mu překážíš.', 'social', 'inspire'),
        scaled('scholar-debate', 3, 'Rozebrat argumenty', 'Protivník má u Manipulace méně úspěchů.', ['úspěch Manipulace pryč', 'úspěchy Manipulace pryč', 'úspěchů Manipulace pryč'], 'social')
    ],
    path_of_the_face: [
        scaled('face-change', 1, 'Cizí tvář', 'Změníš podobu. Každá další Vůle přidá −1 k odhalení. Druhý stupeň umí i hlas, třetí jiný rod.', WILL, 'social')
    ],
    path_of_the_killer: [
        once('killer-escape', 2, 'Vysmeknout se', 'Dostaneš se z pout nebo se protáhneš malým otvorem.', 'journey'),
        once('killer-hypnosis', 3, 'Hypnóza', 'Donutíš cíl k jedné akci.', 'social')
    ]
};

/* Kedy sa hodia akcie, ktoré denník poznal už predtým. */
const KNOWN = {
    'poison-path-craft': 'craft', 'praise-transfer': 'fight', 'song-money': 'social', 'song-damage': 'fight',
    'war-cry-damage': 'fight', 'shield-reduction': 'fight', 'companion-heal': 'fight', 'beast-heal': 'fight', 'destruction-damage': 'craft', 'fate-reduction': 'fight', 'fate-actions': 'fight',
    'hound-damage': 'fight', 'commander-protection': 'fight', 'many-things-item': 'journey'
};

const keyOf = (id) => String(id || '').toLocaleLowerCase('cs').replace(/[-\s]+/g, '_');

/* Všetko, čo sa dá s talentom urobiť na jeho terajšom stupni. */
export const talentUses = (talent) => {
    const rank = Number(talent?.rank) || 0;
    const own = (PATHS[keyOf(talent?.id)] || []).filter(action => action.minRank <= rank);
    const known = getTalentActions(talent).map(action => ({ ...action, when: KNOWN[action.id] || 'fight' }));
    return [...own, ...known].sort((a, b) => a.minRank - b.minRank);
};

export const usesFor = (char, when) => (char?.talents || []).flatMap(talent => (
    talentUses(talent).filter(action => action.when === when).map(action => ({ talent, action }))
));

export const VOW_DIE = [0, 8, 10, 12];

/* Výrobné talenty nemajú čo zaplatiť Vůlí; ich použitím sú recepty zo Zboží. */
const CRAFTERS = { kovar: 'Kovář', kozeluh: 'Koželuh', krejci: 'Krejčí', lukar: 'Lukař', stavitel: 'Stavitel', kuchar: 'Kuchař', travic: 'Travič', alchymista: 'Alchymista' };
export const recipesOf = (talent) => CRAFTERS[keyOf(talent?.id)] || null;
