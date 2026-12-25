/* Automatické bonusy talentov k hodom – prepis dokumentu skupiny
   „UpdatedGeneralTalentFormatted“ (má prednosť pred Příručkou).

   Každý zápis: { talent, rank, skill?/die?, on: [...], when?, note }
   - `skill`: ± kocky dovednosti, `die`: artefaktová kocka (k8…)
   - `on`: druhy hodov (attack, parry, dodge, activity:<id>)
   - `when(ctx)`: true = platí samo; 'ask' = hráč potvrdí; false = neplatí
   Domáce pravidlo „Pouze jedna bonusová kostka za talent“: kocka z vyššieho
   stupňa nahradí +1 toho istého talentu. Pri výrobe (`craft`) to pravidlo píše
   samo, pri ostatných talentoch sa dá vypnúť (rules/house.js). */
import { HOUSE } from './house.js';
import { getTalentRank } from '../utils/talents.js';
import { SOURCE } from './sources.js';

const freeHand = ({ traits, char }) => (
    traits.melee && !traits.twoHanded && !traits.unarmed && !char?.shield?.name?.trim() ? true : 'ask'
);

export const TALENT_BONUSES = [
    // Boj zbraňou
    { talent: 'sermir', rank: 1, skill: 1, on: ['attack', 'parry'], when: ({ traits }) => traits.sword && traits.melee, note: 'meč' },
    { talent: 'sermir', rank: 3, die: 8, on: ['attack', 'parry'], when: ({ traits }) => traits.sword && traits.melee, note: 'meč' },
    { talent: 'sekernik', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.axe && !traits.thrown, note: 'sekera' },
    { talent: 'sekernik', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.axe && !traits.thrown, note: 'sekera' },
    { talent: 'kladivar', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.blunt && traits.melee && !traits.unarmed, note: 'tupá zbraň' },
    { talent: 'kladivar', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.blunt && traits.melee && !traits.unarmed, note: 'tupá zbraň' },
    { talent: 'kopinik', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.spear, note: 'kopí a dřevcové zbraně' },
    { talent: 'kopinik', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.spear, note: 'kopí a dřevcové zbraně' },
    { talent: 'dykar', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.knife && !traits.thrown, note: 'dýka nebo nůž' },
    { talent: 'dykar', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.knife && !traits.thrown, note: 'dýka nebo nůž' },
    { talent: 'bojovnik_s_holi', rank: 1, skill: 1, on: ['parry'], when: ({ traits }) => traits.staff, note: 'odrážení holí' },
    { talent: 'bojovnik_s_holi', rank: 3, die: 8, on: ['attack', 'parry'], when: ({ traits }) => traits.staff, note: 'hůl' },
    { talent: 'rvac', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.unarmed, note: 'beze zbraně' },
    { talent: 'rvac', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.unarmed, note: 'beze zbraně' },
    { talent: 'duelista', rank: 1, skill: 1, on: ['attack'], when: freeHand, note: 'jednoruční zbraň a volná ruka' },
    { talent: 'duelista', rank: 2, skill: 1, on: ['parry'], when: (ctx) => (ctx.source === 'weapon' ? freeHand(ctx) : false), note: 'jednoruční zbraň a volná ruka' },
    { talent: 'duelista', rank: 3, die: 8, on: ['attack', 'parry'], when: (ctx) => (ctx.kind === 'parry' && ctx.source !== 'weapon' ? false : freeHand(ctx)), note: 'jednoruční zbraň a volná ruka' },
    { talent: 'ostrostrelec', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.bow || traits.crossbow, note: 'luk a kuše' },
    { talent: 'ostrostrelec', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.bow || traits.crossbow, note: 'luk a kuše' },
    { talent: 'vrhac', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => (traits.thrown && !traits.spearThrown) || traits.sling, note: 'vrhací zbraň a prak' },
    { talent: 'vrhac', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => (traits.thrown && !traits.spearThrown) || traits.sling, note: 'vrhací zbraň a prak' },
    { talent: 'harpunar', rank: 1, skill: 1, on: ['attack'], when: ({ traits }) => traits.spearThrown, note: 'harpuna a házecí kopí' },
    { talent: 'harpunar', rank: 3, die: 8, on: ['attack'], when: ({ traits }) => traits.spearThrown, note: 'harpuna a házecí kopí' },
    { talent: 'drakobijec', rank: 1, skill: 1, on: ['attack'], when: () => 'ask', note: 'proti nestvůře' },
    { talent: 'drakobijec', rank: 3, die: 8, on: ['attack'], when: () => 'ask', note: 'proti nestvůře' },
    { talent: 'bojovnik_v_sedle', rank: 2, skill: 1, on: ['attack'], when: ({ traits, action }) => (traits.melee ? action === 'mountedCharge' || 'ask' : false), note: 'ze sedla v otevřené zóně' },
    { talent: 'bojovnik_v_sedle', rank: 3, die: 8, on: ['attack'], when: ({ traits, action }) => (traits.melee ? action === 'mountedCharge' || 'ask' : false), note: 'jízdní zteč' },
    { talent: 'pesi_ztec', rank: 2, skill: 1, on: ['attack'], when: ({ traits, action }) => (traits.melee ? action === 'charge' || 'ask' : false), note: 'při zteči' },
    { talent: 'pesi_ztec', rank: 3, die: 8, on: ['attack'], when: ({ traits, action }) => (traits.melee ? action === 'charge' || 'ask' : false), note: 'při zteči' },

    // Obrana
    { talent: 'stitonos', rank: 1, skill: 1, on: ['parry'], when: ({ source }) => source === 'shield', note: 'odrážení štítem' },
    { talent: 'stitonos', rank: 3, die: 8, on: ['parry'], when: ({ source }) => source === 'shield', note: 'odrážení štítem' },
    { talent: 'obrance', rank: 2, skill: 1, on: ['parry'], note: 'všechna odražení' },
    { talent: 'hbite_nohy', rank: 2, skill: 1, on: ['dodge'], note: 'všechny úhyby' },

    // Cestování
    { talent: 'bylinkar', rank: 1, skill: 1, on: ['activity:forage'], note: 'hledání potravy' },
    { talent: 'stopar', rank: 1, skill: 1, on: ['activity:hunt'], note: 'lov' },
    { talent: 'rybar', rank: 1, skill: 1, on: ['activity:fish'], note: 'rybaření' },
    { talent: 'pruzkumnik', rank: 1, skill: 1, on: ['activity:lead'], note: 'udávání směru' },
    { talent: 'pruzkumnik', rank: 3, die: 8, on: ['activity:lead'], note: 'udávání směru' },
    { talent: 'namornik', rank: 1, skill: 1, on: ['activity:sail'], note: 'udávání směru na vodě' },
    { talent: 'namornik', rank: 3, die: 8, on: ['activity:sail'], note: 'udávání směru na vodě' },
    { talent: 'zalesak', rank: 1, skill: 1, on: ['activity:camp'], note: 'utáboření' },
    { talent: 'zalesak', rank: 3, die: 8, on: ['activity:camp'], note: 'utáboření' },
    { talent: 'zalesak', rank: 2, skill: 2, on: ['activity:watch'], when: ({ char }) => (char?.quarter?.marchedNow ? 'ask' : true), note: 'hlídka v tvém táboře' },
    { talent: 'poutnik', rank: 1, skill: 1, on: ['activity:march'], note: 'nucený pochod' },
    { talent: 'teplokrevny', rank: 2, skill: 1, on: ['activity:cold'], note: 'podchlazení' },
    { talent: 'sesty_smysl', rank: 1, skill: 1, on: ['activity:ambushed'], note: 'přepadení' },
    { talent: 'sesty_smysl', rank: 3, die: 8, on: ['activity:ambushed'], note: 'přepadení' },

    // Lidé, řeči a prsty
    { talent: 'kapsar', rank: 1, skill: 1, on: ['activity:steal'], note: 'krádež a ukrývání' },
    { talent: 'kapsar', rank: 3, die: 8, on: ['activity:steal'], note: 'krádež, ukrývání, hazard' },
    { talent: 'zamecnik', rank: 1, skill: 1, on: ['activity:lockpick'], note: 'odemykání' },
    { talent: 'zamecnik', rank: 3, die: 8, on: ['activity:lockpick'], note: 'odemykání' },
    { talent: 'desivy', rank: 2, skill: 1, on: ['activity:threatenMight'], note: 'vyhrožování silou' },
    { talent: 'desivy', rank: 3, die: 8, on: ['activity:threatenMight'], note: 'vyhrožování silou' },
    { talent: 'ostry_jazycek', rank: 2, skill: 1, on: ['activity:insult'], note: 'urážení' },
    { talent: 'ostry_jazycek', rank: 3, die: 8, on: ['activity:insult'], note: 'urážení' },
    { talent: 'intuitivni', rank: 2, skill: 1, on: ['activity:readPeople', 'activity:resistManipulation'], note: 'čtení lidí a odolání manipulaci' },
    { talent: 'zasadovy', rank: 1, skill: 1, on: ['activity:resistManipulation'], note: 'odolání manipulaci' },
    { talent: 'zasadovy', rank: 2, die: 8, on: ['activity:resistManipulation'], note: 'odolání manipulaci' },
    { talent: 'vypravec', rank: 1, skill: 1, on: ['activity:recall'], note: 'osobnosti, artefakty, místa, nestvůry' },
    { talent: 'vypravec', rank: 3, die: 8, on: ['activity:recall', 'activity:distract'], note: 'příběhy a rozptýlení' },

    // Výroba
    { talent: 'alchymista', rank: 2, skill: 1, craft: true, on: ['activity:potion'], note: 'lektvary' },
    { talent: 'alchymista', rank: 3, die: 8, craft: true, on: ['activity:potion'], note: 'lektvary' },
    { talent: 'travic', rank: 2, skill: 1, craft: true, on: ['activity:poison'], note: 'jedy' },
    { talent: 'travic', rank: 3, die: 8, craft: true, on: ['activity:poison'], note: 'jedy' },
    { talent: 'stavitel', rank: 2, skill: 1, craft: true, on: ['activity:stronghold'], note: 'stavba tvrze' },
    { talent: 'stavitel', rank: 3, die: 8, craft: true, on: ['activity:stronghold'], note: 'stavba tvrze' }
];

const TALENT_NAMES = {
    sermir: 'Šermíř', sekernik: 'Sekerník', kladivar: 'Kladivář', kopinik: 'Kopiník', dykar: 'Dýkař',
    bojovnik_s_holi: 'Bojovník s holí', rvac: 'Rváč', duelista: 'Duelista', ostrostrelec: 'Ostrostřelec',
    vrhac: 'Vrhač', harpunar: 'Harpunář', drakobijec: 'Drakobijec', bojovnik_v_sedle: 'Bojovník v sedle',
    pesi_ztec: 'Pěší zteč', stitonos: 'Štítonoš', obrance: 'Obránce', hbite_nohy: 'Hbité nohy',
    bylinkar: 'Bylinkář', stopar: 'Stopař', rybar: 'Rybář', pruzkumnik: 'Průzkumník', namornik: 'Námořník',
    zalesak: 'Zálesák', poutnik: 'Poutník', teplokrevny: 'Teplokrevný', sesty_smysl: 'Šestý smysl',
    kapsar: 'Kapsář', zamecnik: 'Zámečník', desivy: 'Děsivý', ostry_jazycek: 'Ostrý jazýček',
    intuitivni: 'Intuitivní', zasadovy: 'Zásadový', vypravec: 'Vypravěč', alchymista: 'Alchymista',
    travic: 'Travič', stavitel: 'Stavitel', bojovnik_s_tezkou_zbrani: 'Těžká zbraň', rychlostrelec: 'Rychlostřelec',
    zakernik: 'Zákeřník', obouruky: 'Obouruký'
};

export const talentName = (id) => TALENT_NAMES[id] || id;

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
export const toRoman = (rank) => ROMAN[rank] || String(rank);

/* Vráti modifikátory talentov pre hod. `ctx.kind` je attack | parry | dodge | skill;
   pri dovednosti s konkrétnou činnosťou platí talent sám, bez nej ho ponúkneme
   ako vypnutú možnosť („jen při lovu“). */
export const talentModifiers = (char, ctx, activities = {}) => {
    const activitySkill = (id) => activities[id]?.skill;
    const result = [];

    TALENT_BONUSES.forEach(entry => {
        const owned = getTalentRank(char, entry.talent);
        if (owned < entry.rank) return;

        let state = false;
        entry.on.forEach(target => {
            if (state === true) return;
            if (target === ctx.kind) {
                const verdict = entry.when ? entry.when(ctx) : true;
                if (verdict) state = verdict === true ? true : state || 'ask';
            } else if (target.startsWith('activity:') && ctx.kind === 'skill') {
                // Stopař pomáha hľadať stopu (Přežití), nie strieľať.
                const activity = target.slice('activity:'.length);
                if (activitySkill(activity) !== ctx.skill) return;
                if (ctx.activity === activity) state = (entry.when ? entry.when(ctx) : true) || state;
                else if (!ctx.activity) state = state || 'ask';
            }
        });
        if (!state) return;

        result.push({
            id: `talent-${entry.talent}-${entry.die ? 'die' : 'skill'}-${entry.rank}`,
            group: entry.talent,
            exclusive: entry.craft || HOUSE.oneTalentDie ? entry.talent : null,
            label: `${talentName(entry.talent)} ${toRoman(entry.rank)}`,
            hint: entry.note,
            source: SOURCE.talent,
            value: entry.skill || 0,
            die: entry.die || 0,
            on: state === true
        });
    });

    const bestDie = new Map();
    result.forEach(item => {
        if (item.die && item.die > (bestDie.get(item.group)?.die || 0)) bestDie.set(item.group, item);
    });
    return result.filter(item => {
        const best = bestDie.get(item.group);
        return item.die ? item === best : !(item.exclusive && best?.on && item.on);
    });
};
