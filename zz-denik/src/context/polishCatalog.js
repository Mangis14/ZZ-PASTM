/* Katalóg pripravený na čítanie: bez kapitálok a s českými názvami. */
import { TALENTS_DATA } from '../data/talents_data.js';
import { prose, rememberNames, sentence, titleOf } from '../utils/prose.js';

const NAMES = new Map([...TALENTS_DATA.general, ...TALENTS_DATA.profession].map(talent => [talent.id, talent.name]));
const TEXTS = ['Účinek', 'Efekt', 'Poznámky'];

export const polishTalent = (talent) => ({
    ...talent,
    name: NAMES.get(talent.id) || titleOf(talent.name),
    description: sentence(talent.description),
    ranks: (talent.ranks || []).map(rank => ({ ...rank, description: sentence(rank.description) }))
});

/* Kde zdrojová tabuľka stratila znak úspechu. */
const LOST_SIGN = {
    'kocici-packa': [/jako jeden \./u, 'jako jeden ⚔.'],
    'nohy-z-kamene': [/každý hozený vyruší/u, 'každý hozený ⚔ vyruší']
};
/* „OBNOVA TĚLA A MYSLI“ sa v dokumente zlomila pred posledným písmenom. */
const LOST_NAME = { i: 'Obnova těla a mysli' };
/* Čo platí pre celú školu. Ľadové kúzla sú preložené z angličtiny inými slovami
   než pravidlá skupiny: Short je v nich „krátká“ a Near „blízká“, inde střední
   a krátká. Pomôckou Symbolismu je samotné znamenie. */
const SCHOOL_WORDS = {
    'Led': (spell) => ({
        ...spell,
        range: { 'krátká': 'střední', 'blízká': 'krátká' }[spell.range] || spell.range,
        description: String(spell.description || '')
            .replace(/(v )?KRÁTKÉ(?= vzdálenost)/gu, (_, before) => `${before ? 've ' : ''}STŘEDNÍ`)
            .replace(/BLÍZKÉ(?= vzdálenost)/gu, 'KRÁTKÉ')
    }),
    'Symbolismus': (spell) => ({ ...spell, ingredient: 'nakreslený nebo vytesaný symbol' })
};
const spellOf = (school) => (spell) => polishSpell({ ...(SCHOOL_WORDS[school]?.(spell) || spell), school: spell.school || school });
/* „(za úroveň)“ alebo „Každý stupeň kouzla“ na začiatku popisu patrí k trvaniu. */
const PER_LEVEL = /^\s*(?:\(za úroveň\)|(?:za )?každý stupeň kouzla)\s*/iu;
/* Šiestim kúzlam sa popis prilepil k pomôcke: „medvědí dráp Umíš kosit…“. */
const GLUED = /^(\p{Ll}[^\p{Lu}]*?)\s+(\p{Lu}\p{Ll}[^]*)$/u;
const unglue = (spell) => {
    const [, ingredient, description] = (!spell.description && String(spell.ingredient || '').match(GLUED)) || [];
    return description ? { ...spell, ingredient, description } : spell;
};
const thing = (ingredient) => (/^x?$/.test(ingredient || '') ? null : prose(ingredient).toLocaleLowerCase('cs').replace(/ (\d+)\.zl/, ' za $1 zl').replace(' tvora co ', ' tvora, co '));
/* Zdroje píšu dosah a trvanie rôzne, v appke majú jedno znenie. */
const RANGES = { 'vzdálenost paže': 'délka paže', 'paže': 'délka paže', 'střední (celá zona)': 'střední (celá zóna)' };
const ONE = { 'směna': 'jedna směna', 'čtvrtden': 'jeden čtvrtden', 'den': 'jeden den', 'týden': 'jeden týden', 'okamžitě': 'okamžité' };
const lasting = (duration) => String(duration || '')
    .replace(/,?\s*kouzelné slůvko.*$/u, '')
    .replace(/ \(15 minut\)/u, '')
    .replace(/^(?:směna|čtvrtden|den|týden|okamžitě)(?![\p{L}/])/u, word => ONE[word])
    .replace(/za (?:každ\p{L}+ )?(?:úroveň síly|stupeň síly(?: kouzla)?)/u, 'za každý stupeň síly');
/* Slůvko (krátka akcia) je v jednom kúzle zapísané až pri trvaní; s hviezdičkou
   je to len možnosť za ďalší bod Vůle, tú vysvetľuje popis. */
const WORD = /kouzelné slůvko(?!\*)/u;

export const polishSpell = (source) => {
    const spell = unglue(source);
    const [lost, found] = LOST_SIGN[spell.id] || [/^\/směna\/okamžitě\s*/u, ''];
    const text = String(spell.description || '').replace(lost, found);
    const scaled = PER_LEVEL.test(text) && !/ za /.test(spell.duration || '');
    return {
        ...spell,
        name: LOST_NAME[spell.id] || titleOf(spell.name),
        tags: WORD.test(spell.duration || '') ? 'kouzelné slůvko' : spell.tags,
        range: RANGES[spell.range] || spell.range,
        ingredient: thing(spell.ingredient),
        duration: `${lasting(spell.duration)}${scaled ? ' za každý stupeň síly' : ''}`,
        description: sentence(text.replace(PER_LEVEL, ''))
    };
};

/* „1-12/čtvrtden“ a „1–12/ čtvrtden“, „čtvrtden“ a „jeden čtvrtden“ je to isté. */
const timeOf = (value) => String(value)
    .replace(/\s*\/\s*/, '/')
    .replace(/(\d)-(\d)/, '$1–$2')
    .replace(/\s+x(?=\/)/, 'x')
    .replace(/\/denně$/u, '/den')
    .replace(/^čtvrtden$/u, 'jeden čtvrtden')
    .replace(/^1 týden$/u, 'jeden týden');

/* Predmety zostávajú tie isté objekty: rovnaké sú v allItems aj podľa kategórií. */
export const polishCatalog = (catalog) => {
    rememberNames(Object.values(catalog.spells || {}).flat().map(spell => LOST_NAME[spell.id] || titleOf(spell.name)));
    const spells = Object.fromEntries(Object.entries(catalog.spells || {}).map(([school, list]) => [school, (list || []).map(spellOf(school))]));
    (catalog.allItems || []).forEach(item => {
        TEXTS.forEach(key => { if (item[key]) item[key] = sentence(item[key]); });
        if (item.Čas) item.Čas = timeOf(item.Čas);
    });
    return {
        ...catalog,
        spells,
        talents: { profession: (catalog.talents?.profession || []).map(polishTalent), general: (catalog.talents?.general || []).map(polishTalent) }
    };
};
