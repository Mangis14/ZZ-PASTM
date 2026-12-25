/* Oprava výbavy. Domáce pravidlá: výrobný talent aspoň I, za každú úroveň navyše
   kocka k6/k8/k10/k12; náročnosť rastie o 1 za každý bod nad pôvodnú hodnotu
   predmetu (surovina, z ktorej je, ju ruší). Příručka: každý ⚔ vráti bod, neúspech
   natrvalo zníži maximum na súčasnú hodnotu a z nuly je predmet zničený. */
import { canonicalMaterial, countMaterial, parseMaterials, recipeRequirement, talentDie, talentRankFor } from '../utils/crafting.js';
import { parseGearValue } from '../utils/items.js';
import { isEmptyItem, usesRating } from '../utils/gear.js';
import { parseToolBonus } from './tools.js';
import { weaponTraits } from './weapons.js';

/* Čo v Zboží nie je (vlastný predmet), sa zaradí podľa názvu. */
const BY_NAME = [
    ['Kovář', /meč|seker|sekyr|dýk|nůž|kopí|píka|oštěp|halapart|trojzub|palcát|kropáč|řemdih|kladiv|bulav|tesák|šavl|kroužk|plát|železn|přilb|helm|štít/],
    ['Koželuh', /kož|vycpáv|cvočk|prak/],
    ['Lukař', /luk|kuš|šíp|šipk|foukač/],
    ['Krejčí', /plášť|oděv|šaty|kápě|stan|deka|látk|prošív/]
];

/* Stačí ktorýkoľvek talent, s ktorým sa dá predmet vyrobiť. `source` = položka zo Zboží. */
export const craftTalentsFor = (item, source = null) => {
    if (source) return recipeRequirement(source).talents.map(({ name }) => name);
    const name = String(item?.name || '').toLocaleLowerCase('cs');
    const known = BY_NAME.find(([, pattern]) => pattern.test(name));
    if (known) return [known[0]];
    // Kovář I: „jakoukoliv zbraň na blízko, štít nebo kovovou zbroj“.
    const smithy = item?.kind === 'shield' || (item?.kind === 'weapon' && weaponTraits(item).melee);
    return smithy ? ['Kovář'] : [];
};

/* Z čoho je vec: lepší materiál je v poznámke z výroby, inak rozhoduje recept. */
const recipeMaterials = (source) => parseMaterials(source?.Suroviny).flatMap(({ options }) => options.map(({ material }) => material)).filter(Boolean);
const madeOf = (item, source) => {
    const noted = String(item?.notes || '').match(/Vyrobeno: ([^.;]*)/)?.[1].split(', ').map(canonicalMaterial).filter(Boolean) || [];
    return noted.length > 0 ? noted : recipeMaterials(source);
};

/* Brousek (Zboží): kovovú zbraň, ktorej chýba práve bod, opraví aj nekováč. */
const METAL = /meč|seker|sekyr|dýk|nůž|kopí|píka|oštěp|harpun|halapart|trojzub|tesák|šavl|kosa|srp|palcát|kropáč|kladiv|řemdih|bulav|želez/;
const isMetal = (item, source) => (source ? recipeMaterials(source).includes('Železo') : METAL.test(String(item.name).toLocaleLowerCase('cs')));
const hasWhetstone = (char, item, source, missing) => missing === 1 && item.kind === 'weapon' && isMetal(item, source)
    && (char?.inventory || []).some(entry => /^\*?brousek/i.test(String(entry?.name || '').trim()));

/* Pôvodná hodnota zo Zboží; pri nástroji ju hovorí jeho účinok. */
const baselineOf = (item, source) => (
    !source ? null : parseGearValue(usesRating(item) ? source.Zbroj : source.Bonus) ?? parseToolBonus(source.Účinek)?.bonus ?? null
);

export const repairInfo = (char, item, source = null) => {
    if (isEmptyItem(item)) return null;
    const field = usesRating(item) ? 'rating' : 'bonus';
    const maxField = field === 'rating' ? 'ratingMax' : 'bonusMax';
    const current = parseGearValue(item[field]);
    const max = parseGearValue(item[maxField]) ?? current;
    if (current === null || max === null || current >= max) return null;
    const talents = craftTalentsFor(item, source);
    const { name: talent, rank } = talentRankFor(char, { talents: talents.map(name => ({ name })) });
    const whetstone = talents.length > 0 && rank < 1 && hasWhetstone(char, item, source, max - current);
    // O koľko je lepší než obyčajný kus a čím sa dá tá prirážka zrušiť.
    const baseline = baselineOf(item, source);
    const better = baseline === null ? 0 : Math.max(0, max - baseline);
    const materials = better > 0 ? madeOf(item, source) : [];
    const material = materials.find(name => countMaterial(char, name) > 0) || materials[0] || null;
    return {
        field, maxField, current, max, missing: max - current,
        talents,
        talent,
        rank,
        whetstone,
        better,
        material,
        have: material ? countMaterial(char, material) : 0,
        allowed: talents.length === 0 || rank >= 1 || whetstone,
        die: talentDie(rank)
    };
};

const formatLike = (template, number) => (
    String(template ?? '').trim().startsWith('+') && number > 0 ? `+${number}` : String(number)
);

export const applyRepair = (item, successes) => {
    const field = usesRating(item) ? 'rating' : 'bonus';
    const maxField = field === 'rating' ? 'ratingMax' : 'bonusMax';
    const current = parseGearValue(item[field]) ?? 0;
    const max = parseGearValue(item[maxField]) ?? current;
    const hits = Math.max(0, Math.floor(Number(successes) || 0));
    if (hits > 0) {
        const value = Math.min(max, current + hits);
        return { item: { ...item, [field]: formatLike(item[maxField], value) }, repaired: value - current, destroyed: false };
    }
    if (current <= 0) return { item: null, repaired: 0, destroyed: true };
    return { item: { ...item, [maxField]: formatLike(item[maxField], current) }, repaired: 0, destroyed: false, lowered: max - current };
};
