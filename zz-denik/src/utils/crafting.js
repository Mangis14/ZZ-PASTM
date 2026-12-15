/* Výroba (crafting) – čistá logika bez Reactu.
   Parsovanie surovín a talentov z katalógu, efekty špeciálnych surovín,
   plán výroby (čo chýba, kocky, postihy, bonus predmetu) a zápis výsledku
   hodu do postavy. Pravidlá: NAVRH-VYROBA.md, sekcie 2 a 4.

   Importy iba s príponou .js, aby sa modul dal testovať priamo v Node. */
import { createItem, isEmptyItem, itemFromCatalog, putInInventory, usesRating } from './gear.js';
import { parseGearValue } from './items.js';
import { normalizeSearchText } from './search.js';

const EMPTY_VALUES = ['', '-', '–', '—'];
const isBlank = (value) => EMPTY_VALUES.includes(String(value ?? '').trim());
const stripParens = (value) => String(value ?? '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

/* --- Suroviny: názvy a skloňovanie --- */

/* Kanonický názov → tvary, ktoré sa vyskytujú v katalógu (s diakritikou).
   Porovnáva sa bez diakritiky; kanonický názov je vždy tiež tvarom. */
export const MATERIAL_ALIASES = {
    // Základné suroviny
    'Železná ruda': ['železná ruda', 'železné rudy', 'železnou rudu'],
    'Železo': ['železo', 'železa', 'želez', 'železem'],
    'Stříbro': ['stříbro', 'stříbra'],
    'Zlato': ['zlato', 'zlata'],
    'Kámen': ['kámen', 'kamene', 'kameny', 'kamenů', 'kamen'],
    'Sklo': ['sklo', 'skla'],
    'Dřevo': ['dřevo', 'dřeva', 'dřev'],
    'Useň': ['useň', 'usně', 'usní', 'usni'],
    'Látka': ['látka', 'látky', 'látek', 'látku', 'látce', 'látka, vlněná', 'látka, lněná', 'látka, hedvábná',
        'látka vlněná', 'látka lněná', 'látka hedvábná'],
    'Vlna': ['vlna', 'vlny', 'vlnu'],
    'Len': ['len', 'lnu', 'lny'],
    'Obilí': ['obilí'],
    'Maso': ['maso', 'masa'],
    'Kožešina': ['kožešina', 'kožešiny', 'kožešin', 'kožešinu'],
    'Mouka': ['mouka', 'mouky'],
    'Plodiny': ['plodiny', 'plodina', 'plodin'],
    'Ryby': ['ryby', 'ryba', 'ryb'],
    'Chleba': ['chleba', 'chleb'],
    'Lůj': ['lůj', 'loje', 'loj'],
    'Bylinky': ['bylinky', 'bylinka', 'bylinek', 'bylin'],
    'Mléko': ['mléko', 'mléka'],
    'Sušené jídlo': ['sušené jídlo'],
    'Med': ['med', 'medu', 'medem'],
    'Vosk': ['vosk', 'vosku'],
    'Sůl': ['sůl', 'soli'],
    // Výrobky zo Zboží, ktoré sa používajú ako surovina
    'Lepidlo': ['lepidlo', 'lepidla'],
    'Pergamen': ['pergamen', 'pergamenů', 'pergameny', 'pergamenu'],
    // Špeciálne suroviny
    'Lepená tvrzená useň': ['lepená tvrzená useň', 'lepené tvrzené usně'],
    'Skleněná kompozitní useň': ['skleněná kompozitní useň'],
    'Palivové dřevo': ['palivové dřevo', 'palivového dřeva'],
    'Dřevěné uhlí': ['dřevěné uhlí', 'dřevěného uhlí'],
    'Černé uhlí': ['černé uhlí', 'černého uhlí'],
    'Koks': ['koks', 'koksu'],
    'Olovo': ['olovo', 'olova'],
    'Měď': ['měď', 'mědi'],
    'Bronz / Mosaz': ['bronz', 'bronzu', 'mosaz', 'mosazi'],
    'Cín / Zinek': ['cín', 'zinek'],
    'Kované železo': ['kované železo', 'kovaného železa'],
    'Ocel': ['ocel', 'oceli'],
    'Vzácné minerály': ['vzácné minerály', 'vzácných minerálů', 'vzácný minerál'],
    'Kelímková ocel': ['kelímková ocel'],
    'Trpasličí ocel': ['trpasličí ocel'],
    'Poskvrněné maso': ['poskvrněné maso', 'poskvrněná masa', 'poskvrněného masa'],
    'Mog z démona': ['mog z démona'],
    'Kůže monstra': ['kůže monstra'],
    'Useň z monstra': ['useň z monstra'],
    'Trolí kůže': ['trolí kůže'],
    'Trolí useň': ['trolí useň'],
    'Kamenná kůže': ['kamenná kůže'],
    'Dračí kůže': ['dračí kůže'],
    'Dračí useň': ['dračí useň'],
    'Dračí šupiny': ['dračí šupiny'],
    'Šupiny drakoještěra': ['šupiny drakoještěra'],
    'Hrubý chitin': ['hrubý chitin'],
    'Chitinový plát': ['chitinový plát'],
    'Pavoučí žláza': ['pavoučí žláza', 'pavoučí žlázy'],
    'Pavoučí hedvábí': ['pavoučí hedvábí'],
    'Meteoritové železo': ['meteoritové železo', 'meteorit. železo', 'meteoritového železa'],
    'Meteoritová ocel': ['meteoritová ocel'],
    'Meteoritový bronz (Hvězdný bronz)': ['meteoritový bronz', 'hvězdný bronz'],
    'Meteoritové stříbro (Pravostříbro)': ['meteoritové stříbro', 'pravostříbro'],
    'Meteoritové zlato (Elyrium)': ['meteoritové zlato', 'elyrium'],
    'Ruda cinabaritu': ['ruda cinabaritu'],
    'Rtuť': ['rtuť', 'rtuti'],
    'Roh': ['roh', 'rohu', 'rohy', 'zvířecí roh'],
    'Roh monstra': ['roh monstra'],
    'Obří vlas': ['obří vlas', 'obří vlasy'],
    'Kost': ['kost', 'kosti'],
    'Zkamenělá kost': ['zkamenělá kost'],
    'Pazourek': ['pazourek', 'pazourku'],
    'Obsidián': ['obsidián', 'obsidiánu'],
    'Zkamenělé dřevo': ['zkamenělé dřevo'],
    'Luxusní zkamenělé dřevo': ['luxusní zkamenělé dřevo'],
    'Živé dřevo': ['živé dřevo'],
    'Uhlíkaté dřevo': ['uhlíkaté dřevo'],
    'Zlovolné dřevo': ['zlovolné dřevo'],
    'Chladné dřevo': ['chladné dřevo'],
    'Stříbrné dřevo': ['stříbrné dřevo'],
    'Zlaté dřevo': ['zlaté dřevo'],
    'Železodřevo': ['železodřevo', 'železodřeva'],
    'Starodávné dřevo': ['starodávné dřevo', 'starodávného dřeva'],
    'Kamenodřevo': ['kamenodřevo'],
    'Dřevo z enta': ['dřevo z enta'],
    'Pryskyřice / míza': ['pryskyřice', 'míza'],
    'Sušená řasa': ['sušená řasa'],
    'Svítivá řasa': ['svítivá řasa'],
    'Cihly': ['cihly', 'cihla', 'cihel']
};

const lowerExact = (value) => String(value ?? '').normalize('NFC').toLocaleLowerCase('cs').replace(/\s+/g, ' ').trim();

/* Dve tabuľky: presná (s diakritikou, napr. „měď“ ≠ „med“) a bez diakritiky. */
const EXACT_ALIASES = new Map();
const NORMALIZED_ALIASES = new Map();
Object.entries(MATERIAL_ALIASES).forEach(([canonical, forms]) => {
    [canonical, stripParens(canonical), ...forms].forEach(form => {
        const exact = lowerExact(form);
        if (!EXACT_ALIASES.has(exact)) EXACT_ALIASES.set(exact, canonical);
        const normalized = normalizeSearchText(form);
        if (normalized && !NORMALIZED_ALIASES.has(normalized)) NORMALIZED_ALIASES.set(normalized, canonical);
    });
});

/* Množstvo na začiatku textu: „1/2“, „½“, „1,5“, „2×“, „4x“. */
const QTY_PATTERN = /^\s*(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*(?:[×x](?=\s|$))?\s*/i;
const UNICODE_FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

const parseQtyToken = (token) => {
    const clean = token.replace(/\s+/g, '');
    if (UNICODE_FRACTIONS[clean] !== undefined) return UNICODE_FRACTIONS[clean];
    if (clean.includes('/')) {
        const [a, b] = clean.split('/').map(Number);
        return b ? a / b : null;
    }
    const number = Number(clean.replace(',', '.'));
    return Number.isFinite(number) ? number : null;
};

/* „1/2 železa“ → { qty: 0.5, rest: 'železa' }; bez čísla qty = null. */
const splitQty = (text) => {
    const source = String(text ?? '').trim();
    const match = source.match(QTY_PATTERN);
    if (!match || match[0].trim() === '') return { qty: null, rest: source };
    const qty = parseQtyToken(match[1]);
    return { qty, rest: source.slice(match[0].length).trim() };
};

/* Text → kanonický názov suroviny alebo null. Zhoda celého textu (bez množstva
   a zátvoriek), aby „Hudební roh“ či „Zvětšovací sklo“ nepočítali ako surovina. */
export const canonicalMaterial = (text) => {
    const { rest } = splitQty(text);
    const label = stripParens(rest).replace(/[.;:]+$/, '').trim();
    if (!label) return null;
    const exact = EXACT_ALIASES.get(lowerExact(label));
    if (exact) return exact;
    const normalized = normalizeSearchText(label);
    if (NORMALIZED_ALIASES.has(normalized)) return NORMALIZED_ALIASES.get(normalized);
    // „Látka, vlněná“ a podobné názvy v batohu: časť pred čiarkou.
    if (label.includes(',')) {
        const head = label.split(',')[0].trim();
        return EXACT_ALIASES.get(lowerExact(head)) || NORMALIZED_ALIASES.get(normalizeSearchText(head)) || null;
    }
    return null;
};

/* Rozdelí text podľa oddeľovača, ale nie vo vnútri zátvoriek. */
const splitTopLevel = (text, separator) => {
    const parts = [];
    let depth = 0;
    let current = '';
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (char === '(') depth += 1;
        if (char === ')') depth = Math.max(0, depth - 1);
        if (depth === 0) {
            const length = separator(text, index);
            if (length > 0) {
                parts.push(current);
                current = '';
                index += length - 1;
                continue;
            }
        }
        current += char;
    }
    parts.push(current);
    return parts.map(part => part.trim()).filter(Boolean);
};

const isDigit = (char) => /\d/.test(char || '');

/* Zložky: čiarka (nie v „1,5“), samostatné „ + “. */
const componentSeparator = (text, index) => {
    const char = text[index];
    if (char === ',' && !(isDigit(text[index - 1]) && isDigit(text[index + 1]))) return 1;
    if (char === ' ' && text.slice(index, index + 3) === ' + ') return 3;
    return 0;
};

/* Alternatívy: „ nebo “, „|“, „/“ (nie v zlomku „1/2“). */
const optionSeparator = (text, index) => {
    const char = text[index];
    if (char === '|') return 1;
    if (char === '/' && !(isDigit(text[index - 1]) && isDigit(text[index + 1]))) return 1;
    const match = text.slice(index).match(/^\s+nebo\s+/i);
    return match ? match[0].length : 0;
};

const RELATIVE_CLAUSE = /^(které|který|která|kterou|jež|jenž|jejichž)(?=\s|$)/i;

const parseOptions = (raw) => {
    const pieces = splitTopLevel(raw, optionSeparator).map(piece => {
        const { qty, rest } = splitQty(piece);
        return { qty, label: rest || piece };
    });
    const inherited = pieces.find(piece => piece.qty !== null)?.qty ?? 1;
    // Žiadna alternatíva nie je známa surovina (próza lektvarov) → jedno ručné políčko.
    if (pieces.length > 1 && pieces.every(piece => !canonicalMaterial(piece.label))) {
        const { qty, rest } = splitQty(raw);
        return [{ material: null, label: rest || raw, qty: qty ?? 1, explicitQty: qty !== null }];
    }
    return pieces.map(piece => ({
        material: canonicalMaterial(piece.label),
        label: piece.label,
        qty: piece.qty ?? inherited,
        explicitQty: piece.qty !== null
    }));
};

const publicOption = ({ material, label, qty }) => ({ material, label, qty });

/* Text surovín → [{ raw, options: [{ material, label, qty }] }]. */
export const parseMaterials = (text) => {
    if (isBlank(text)) return [];
    const segments = splitTopLevel(String(text), componentSeparator);
    const components = [];
    segments.forEach(segment => {
        const previous = components[components.length - 1];
        // „…, které umí regenerovat“ patrí k predchádzajúcej zložke.
        if (previous && RELATIVE_CLAUSE.test(segment)) {
            previous.raw = `${previous.raw}, ${segment}`;
            previous.options = parseOptions(previous.raw);
            return;
        }
        const options = parseOptions(segment);
        // „1 maso, ryba nebo plodiny“ = výber z troch: zlúči sa s predchádzajúcou zložkou.
        if (previous && options.length > 1 && options.every(option => !option.explicitQty)
            && previous.options.length === 1 && previous.options[0].explicitQty && previous.options[0].material
            && options.every(option => option.material)) {
            previous.raw = `${previous.raw}, ${segment}`;
            previous.options = [
                previous.options[0],
                ...options.map(option => ({ ...option, qty: previous.options[0].qty }))
            ];
            return;
        }
        components.push({ raw: segment, options });
    });
    return components.map(component => ({ raw: component.raw, options: component.options.map(publicOption) }));
};

/* --- Talenty --- */

export const CRAFTING_TALENTS = [
    'Kovář', 'Koželuh', 'Krejčí', 'Lukař', 'Tesař', 'Stavitel', 'Kuchař', 'Travič',
    'Zámečník', 'Alchymista', 'Stopař', 'Průzkumník', 'Cesta písně'
];
/* Talenty, pri ktorých sa dá zvýšiť kvalita (Krejčí cenou namiesto bonusu). */
export const QUALITY_BONUS_TALENTS = ['Kovář', 'Koželuh', 'Lukař', 'Tesař'];
export const QUALITY_PRICE_TALENTS = ['Krejčí'];

const TALENT_BY_KEY = new Map(CRAFTING_TALENTS.map(name => [normalizeSearchText(name), name]));
const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5 };

const parseTalentPiece = (piece) => {
    let minRank = 1;
    let name = piece.trim();
    const level = name.match(/\((?:úroveň|uroven|úr\.?)\s*(\d+)\)/i);
    if (level) {
        minRank = Number(level[1]);
        name = name.replace(level[0], '').trim();
    }
    const roman = name.match(/\s+(i{1,3}|iv|v)\.?$/i);
    if (roman && TALENT_BY_KEY.has(normalizeSearchText(name.slice(0, roman.index)))) {
        minRank = ROMAN[roman[1].toLowerCase()];
        name = name.slice(0, roman.index).trim();
    }
    const known = TALENT_BY_KEY.get(normalizeSearchText(name));
    return known ? { talent: { name: known, minRank } } : { tool: piece.trim() };
};

/* „Koželuh (úroveň 2), Koželužna“ → { talents: [{ name: 'Koželuh', minRank: 2 }], tools: ['Koželužna'] } */
export const parseTalentRequirement = (text) => {
    const result = { talents: [], tools: [] };
    if (isBlank(text)) return result;
    const separator = (source, index) => {
        if (source[index] === ',' || source[index] === '/') return 1;
        const match = source.slice(index).match(/^\s+nebo\s+/i);
        return match ? match[0].length : 0;
    };
    splitTopLevel(String(text), separator).forEach(piece => {
        if (isBlank(piece)) return;
        const parsed = parseTalentPiece(piece);
        if (parsed.talent) {
            if (!result.talents.some(talent => talent.name === parsed.talent.name)) result.talents.push(parsed.talent);
        } else {
            result.tools.push(parsed.tool);
        }
    });
    return result;
};

/* Úroveň talentu postavy podľa mena alebo id (bez diakritiky); 0 = nemá. */
export const charTalentRank = (char, name) => {
    const key = normalizeSearchText(name);
    return (char?.talents || []).reduce((best, talent) => {
        const matches = normalizeSearchText(talent?.name) === key || normalizeSearchText(talent?.id) === key;
        return matches ? Math.max(best, Math.max(0, Number(talent.rank) || 0)) : best;
    }, 0);
};

/* Najlepší talent postavy z požiadavky (stačí jeden z uvedených).
   Prednosť má talent, ktorý spĺňa požadovanú úroveň. */
export const talentRankFor = (char, requirement) => {
    const parsed = typeof requirement === 'string' || !requirement ? parseTalentRequirement(requirement) : requirement;
    let best = { name: null, rank: 0, meets: false };
    (parsed.talents || []).forEach(({ name, minRank = 1 }) => {
        const rank = charTalentRank(char, name);
        if (rank <= 0) return;
        const meets = rank >= minRank;
        if (!best.name || (meets && !best.meets) || (meets === best.meets && rank > best.rank)) {
            best = { name, rank, meets };
        }
    });
    return { name: best.name, rank: best.rank };
};

/* Vylepšená výroba: iba jedna kocka talentu (nahrádza sa, nesčíta). */
export const talentDie = (rank) => {
    const value = Number(rank) || 0;
    if (value <= 1) return 0;
    if (value === 2) return 6;
    if (value === 3) return 8;
    if (value === 4) return 10;
    return 12;
};

/* --- Efekty špeciálnych surovín --- */

const EFFECT_PATTERNS = {
    replaces: /(?:nahrazuje|nahradit)\s+(?:všechno\s+|½\s+|1\/2\s+)?([\p{L}]+)/iu,
    usedAs: /(?:použit|použita|použito)\s+jako\s+([\p{L}]+)/iu,
    penalty: /[-−–]\s*(\d+)\s+při\s+výrob\p{L}*(?:\s+\p{L}+)?(?:\s*\(snižuje se s úrovní talentu\))?/iu,
    noPenalty: /žádný\s+postih\s+při\s+výrob\p{L}*/iu,
    rollBonus: /(?:bonus\s+)?\+\s*(\d+)\s+při\s+(?:výrob\p{L}*|hodu\s+na\s+řemesla)/iu,
    itemBonusDie: /přidá\s+(?:bonus\s+)?\+?\s*k(\d+)(?:\s+k\s+předmětu)?/iu,
    itemBonus: /přidá\s+(?:bonus\s+)?\+\s*(\d+)\s+(?:bonus\s+)?k[e]?\s+(?:předmětu|zbroji|bonusu)/iu,
    itemBonusAlt: /bonus\s+předmětu\s+\+\s*(\d+)/iu,
    talentCan: /([\p{L}]+)\s+dokáže\s+nahradit/iu,
    fuel: /při\s+hodu\s+na\s+řemesla/iu
};

/* Efekt špeciálnej suroviny z katalógu (legacy tvar). */
export const parseMaterialEffect = (catalogItem) => {
    const text = String(catalogItem?.Efekt || catalogItem?.Účinek || catalogItem?.effect || '').trim();
    const result = {
        replaces: null, penalty: 0, itemBonus: 0, itemBonusDie: 0, rollBonus: 0,
        fuel: false, requiredTalent: null, notes: ''
    };
    const requirement = parseTalentRequirement(catalogItem?.['Talent/nářadí'] || catalogItem?.Talent || '');
    if (requirement.talents.length > 0) result.requiredTalent = { ...requirement.talents[0] };
    if (!text) return result;

    let leftover = text;
    const take = (pattern) => {
        const match = leftover.match(pattern);
        if (match) leftover = leftover.replace(match[0], ' ');
        return match;
    };

    const talentCan = text.match(EFFECT_PATTERNS.talentCan);
    if (talentCan) {
        const known = TALENT_BY_KEY.get(normalizeSearchText(talentCan[1]));
        if (known && !result.requiredTalent) result.requiredTalent = { name: known, minRank: 1 };
    }
    const replaces = take(EFFECT_PATTERNS.replaces) || take(EFFECT_PATTERNS.usedAs);
    if (replaces) result.replaces = canonicalMaterial(replaces[1]);
    const penalty = take(EFFECT_PATTERNS.penalty);
    if (penalty) result.penalty = Number(penalty[1]);
    take(EFFECT_PATTERNS.noPenalty);
    const rollBonus = take(EFFECT_PATTERNS.rollBonus);
    if (rollBonus) {
        result.rollBonus = Number(rollBonus[1]);
        result.fuel = EFFECT_PATTERNS.fuel.test(rollBonus[0]);
    }
    const die = take(EFFECT_PATTERNS.itemBonusDie);
    if (die) result.itemBonusDie = Number(die[1]);
    const bonus = take(EFFECT_PATTERNS.itemBonus) || take(EFFECT_PATTERNS.itemBonusAlt);
    if (bonus) result.itemBonus = Number(bonus[1]);

    // Čo sa nepodarilo rozpoznať (obmedzenia, váha, jed…), ostane v poznámke celé.
    const FILLER = new Set(['může', 'být', 'při', 'výrobě', 'ale', 'a']);
    const rest = (leftover.toLocaleLowerCase('cs').match(/[\p{L}\d]+/gu) || []).filter(word => !FILLER.has(word));
    if (rest.length > 0) result.notes = text;
    return result;
};

/* --- Batoh --- */

const itemQty = (item) => Math.max(1, Math.floor(Number(item?.qty) || 1));

/* Počet jednotiek suroviny v batohu (súčet stohov so zhodným názvom). */
export const countMaterial = (char, material) => {
    if (!material) return 0;
    return (char?.inventory || []).reduce((sum, item) => (
        !isEmptyItem(item) && canonicalMaterial(item.name) === material ? sum + itemQty(item) : sum
    ), 0);
};

const catalogList = (catalog) => {
    if (Array.isArray(catalog)) return catalog;
    if (catalog && typeof catalog === 'object') return Object.values(catalog).flat().filter(Boolean);
    return [];
};

const catalogItemForMaterial = (catalog, material) => (
    catalogList(catalog).find(item => item?.Category === 'Suroviny' && canonicalMaterial(item.Předmět) === material)
    || catalogList(catalog).find(item => canonicalMaterial(item?.Předmět) === material)
    || null
);

/* Špeciálne suroviny v batohu, ktoré nahrádzajú danú surovinu. */
export const findSubstitutes = (char, material, catalog) => {
    if (!material) return [];
    const seen = new Set();
    return catalogList(catalog).flatMap(item => {
        const name = canonicalMaterial(item?.Předmět);
        if (!name || name === material || seen.has(name)) return [];
        const effect = parseMaterialEffect(item);
        if (effect.replaces !== material) return [];
        const available = countMaterial(char, name);
        if (available <= 0) return [];
        seen.add(name);
        return [{ material: name, available, effect }];
    });
};

/* Palivá v batohu (dřevěné / černé uhlí, koks…). */
export const findFuels = (char, catalog) => {
    const seen = new Set();
    return catalogList(catalog).flatMap(item => {
        const name = canonicalMaterial(item?.Předmět);
        if (!name || seen.has(name)) return [];
        const effect = parseMaterialEffect(item);
        if (!effect.fuel) return [];
        const available = countMaterial(char, name);
        if (available <= 0) return [];
        seen.add(name);
        return [{ material: name, available, bonus: effect.rollBonus }];
    });
};

/* --- Plán výroby --- */

/* Jednotky na n kusov: zlomky sa sčítajú a zaokrúhlia nahor. */
export const unitsFor = (needPerItem, count) => Math.ceil(needPerItem * count - 1e-9);

const lowerFirst = (value) => (value ? value.charAt(0).toLocaleLowerCase('cs') + value.slice(1) : value);
const QUALITY_TIME = { 0: 1, 1: 2, 2: 4 };

export const planCraft = ({
    char, recipe, catalog, quantity = 1, choices = {}, substitutes = {}, quality = 0, fuel = null, manualOk = {}
} = {}) => {
    const reasons = [];
    const notes = [];
    const wanted = Math.max(1, Math.floor(Number(quantity) || 1));
    const qualityLevel = Math.min(2, Math.max(0, Math.floor(Number(quality) || 0)));

    // Talent
    const requirement = parseTalentRequirement(recipe?.Talent || recipe?.['Talent/nářadí'] || '');
    const found = talentRankFor(char, requirement);
    const required = requirement.talents.find(talent => talent.name === found.name);
    if (requirement.talents.length > 0) {
        const names = requirement.talents.map(talent => (
            talent.minRank > 1 ? `${talent.name} (úroveň ${talent.minRank})` : talent.name
        ));
        if (!found.name) reasons.push(`Chybí talent: ${names.join(' nebo ')}`);
        else if (required && found.rank < required.minRank) {
            reasons.push(`Talent ${found.name} vyžaduje úroveň ${required.minRank} (máš ${found.rank})`);
        }
    }
    const die = talentDie(found.rank);
    const talent = { name: found.name, rank: found.rank, die, required: requirement.talents };

    const tools = [...requirement.tools];
    if (!isBlank(recipe?.Nářadí)) {
        splitTopLevel(String(recipe.Nářadí), (source, index) => (source[index] === ',' ? 1 : 0)).forEach(tool => {
            if (!tools.some(existing => normalizeSearchText(existing) === normalizeSearchText(tool))) tools.push(tool);
        });
    }

    // Suroviny
    const parsed = parseMaterials(recipe?.Suroviny || recipe?.Zdroj || '');
    let modifier = 0;
    let itemBonus = 0;
    let itemBonusDie = 0;
    const usedSubstitutes = [];

    const components = parsed.map((component, index) => {
        const optionIndex = Math.min(Math.max(0, Number(choices[index]) || 0), component.options.length - 1);
        const option = component.options[optionIndex];
        const manual = !option.material;
        let usedMaterial = option.material;
        let substitute = null;

        const chosen = substitutes[index];
        if (chosen && !manual) {
            const substituteName = canonicalMaterial(chosen) || chosen;
            const catalogItem = catalogItemForMaterial(catalog, substituteName);
            const effect = catalogItem ? parseMaterialEffect(catalogItem) : null;
            if (!effect || effect.replaces !== option.material) {
                reasons.push(`${substituteName} nenahrazuje ${lowerFirst(option.material)}`);
            } else {
                usedMaterial = substituteName;
                const requiredTalent = effect.requiredTalent;
                let reduction = 0;
                if (requiredTalent) {
                    const rank = charTalentRank(char, requiredTalent.name);
                    if (rank < requiredTalent.minRank) {
                        reasons.push(`${substituteName} vyžaduje ${requiredTalent.name}${requiredTalent.minRank > 1 ? ` (úroveň ${requiredTalent.minRank})` : ''}`);
                    }
                    reduction = Math.max(0, rank - requiredTalent.minRank);
                } else if (found.name) {
                    reduction = Math.max(0, found.rank - 1);
                }
                const penalty = Math.max(0, effect.penalty - reduction);
                modifier += effect.rollBonus - penalty;
                itemBonus += effect.itemBonus;
                itemBonusDie = Math.max(itemBonusDie, effect.itemBonusDie);
                if (effect.notes) notes.push(`${substituteName}: ${effect.notes}`);
                substitute = { material: substituteName, penalty, rollBonus: effect.rollBonus, itemBonus: effect.itemBonus, itemBonusDie: effect.itemBonusDie };
                usedSubstitutes.push(substitute);
            }
        }

        const have = manual ? null : countMaterial(char, usedMaterial);
        return {
            index,
            raw: component.raw,
            label: option.label,
            options: component.options,
            optionIndex,
            material: option.material,
            usedMaterial,
            substitute,
            needPerItem: option.qty,
            needTotal: unitsFor(option.qty, wanted),
            have,
            manual,
            ok: manual ? Boolean(manualOk[index]) : false
        };
    });

    // Rovnaká surovina vo viacerých zložkách sa sčíta.
    const needByMaterial = new Map();
    components.forEach(component => {
        if (component.manual) return;
        needByMaterial.set(component.usedMaterial, (needByMaterial.get(component.usedMaterial) || 0) + component.needPerItem);
    });
    const enoughFor = (count) => [...needByMaterial.entries()].every(([material, need]) => (
        unitsFor(need, count) <= countMaterial(char, material)
    ));
    const manualReady = components.every(component => !component.manual || component.ok);

    let maxCraftable = 0;
    if (manualReady) {
        for (let count = wanted; count >= 1; count -= 1) {
            if (enoughFor(count)) { maxCraftable = count; break; }
        }
    }

    components.forEach(component => {
        if (component.manual) {
            if (!component.ok) reasons.push(`Potvrď surovinu: ${component.label}`);
            return;
        }
        const need = unitsFor(needByMaterial.get(component.usedMaterial), 1);
        component.ok = component.have >= need;
        if (!component.ok) {
            reasons.push(`Chybí surovina: ${lowerFirst(component.usedMaterial)} (potřeba ${need}, máš ${component.have})`);
        }
    });

    // Kvalita z talentu
    let priceMultiplier = 1;
    if (qualityLevel > 0) {
        const neededRank = qualityLevel + 1;
        const bonusTalent = QUALITY_BONUS_TALENTS.includes(found.name);
        const priceTalent = QUALITY_PRICE_TALENTS.includes(found.name);
        if (!bonusTalent && !priceTalent) {
            reasons.push(`Kvalitu lze zvýšit jen talentem ${[...QUALITY_BONUS_TALENTS, ...QUALITY_PRICE_TALENTS].join(', ')}`);
        } else if (found.rank < neededRank) {
            reasons.push(`Kvalita +${qualityLevel} vyžaduje ${found.name} úrovně ${neededRank}`);
        }
        if (bonusTalent) itemBonus += qualityLevel;
        if (priceTalent) priceMultiplier = qualityLevel === 1 ? 2 : 4;
        modifier -= qualityLevel;
    }

    // Palivo
    let fuelInfo = null;
    if (fuel) {
        const fuelName = canonicalMaterial(fuel) || fuel;
        const catalogItem = catalogItemForMaterial(catalog, fuelName);
        const effect = catalogItem ? parseMaterialEffect(catalogItem) : null;
        const available = countMaterial(char, fuelName);
        if (!effect || !effect.fuel) reasons.push(`${fuelName} není palivo`);
        else if (available < 1) reasons.push(`Chybí palivo: ${lowerFirst(fuelName)}`);
        else {
            modifier += effect.rollBonus;
            fuelInfo = { material: fuelName, bonus: effect.rollBonus, available };
        }
    }

    // Kocky: Síla + Řemesla (+1 za k6 talentu) ± modifikátor, artefaktová kocka talentu.
    const base = Math.max(0, Number(char?.attributes?.strength?.current) || 0);
    const crafting = Math.max(0, Number(char?.skills?.crafting) || 0);
    const rawSkill = crafting + (die === 6 ? 1 : 0) + modifier;
    if (rawSkill < 0) notes.push(`Postih ${rawSkill} nelze odečíst z kostek dovednosti (zbývá ${-rawSkill}).`);
    const dice = {
        base,
        skill: Math.max(0, rawSkill),
        gear: 0,
        d8: die === 8 ? 1 : 0,
        d10: die === 10 ? 1 : 0,
        d12: die === 12 ? 1 : 0
    };

    const timeMultiplier = QUALITY_TIME[qualityLevel];
    const baseTime = isBlank(recipe?.Čas) ? '' : String(recipe.Čas);
    const timeText = baseTime
        ? [baseTime, timeMultiplier > 1 ? `× ${timeMultiplier} (kvalita)` : ''].filter(Boolean).join(' ')
        : '';

    if (parsed.length === 0 && isBlank(recipe?.Suroviny) && isBlank(recipe?.Zdroj)) notes.push('Recept nemá suroviny.');
    if (itemBonusDie) notes.push(`Artefaktová kostka k${itemBonusDie}`);

    return {
        canCraft: reasons.length === 0 && maxCraftable >= 1,
        reasons,
        talent,
        tools,
        components,
        maxCraftable,
        quantity: wanted,
        quality: qualityLevel,
        substitutes: usedSubstitutes,
        fuel: fuelInfo,
        dice,
        modifier,
        itemBonus,
        itemBonusDie,
        priceMultiplier,
        timeText,
        timeMultiplier,
        notes
    };
};

/* --- Výsledok hodu --- */

/* Odoberie z batohu jednotky suroviny naprieč stohmi; minutý stoh zmizne
   (batoh je obyčajný zoznam bez prázdnych riadkov). */
const consumeMaterial = (inventory, material, units) => {
    let remaining = units;
    const next = inventory.flatMap(item => {
        if (isEmptyItem(item)) return [];
        if (remaining <= 0 || canonicalMaterial(item.name) !== material) return [item];
        const qty = itemQty(item);
        const used = Math.min(qty, remaining);
        remaining -= used;
        return qty - used > 0 ? [{ ...item, qty: qty - used }] : [];
    });
    return { inventory: next, consumed: units - remaining };
};

const formatBonus = (template, number) => (
    String(template ?? '').trim().startsWith('+') || String(template ?? '').trim() === '' ? `${number >= 0 ? '+' : ''}${number}` : String(number)
);

const addToValue = (value, amount, plus) => {
    const current = parseGearValue(value);
    if (current === null) {
        if (String(value ?? '').trim() === '' || isBlank(value)) return plus ? `+${amount}` : String(amount);
        return null;
    }
    return plus ? formatBonus(value, current + amount) : String(current + amount);
};

const craftedItem = (recipe, plan) => {
    const base = itemFromCatalog(recipe);
    const noteParts = plan.substitutes.map(sub => lowerFirst(sub.material));
    if (plan.quality > 0) noteParts.push(`kvalita +${plan.quality}`);
    const item = { ...base };
    const bonus = plan.itemBonus;
    if (bonus) {
        if (item.kind === 'weapon') {
            const next = addToValue(item.bonus, bonus, true);
            if (next !== null) { item.bonus = next; item.bonusMax = next; } else noteParts.push(`bonus +${bonus}`);
        } else if (usesRating(item)) {
            const next = addToValue(item.rating, bonus, false);
            if (next !== null) { item.rating = next; item.ratingMax = next; } else noteParts.push(`zbroj +${bonus}`);
        } else {
            noteParts.push(`bonus +${bonus}`);
        }
    }
    if (plan.itemBonusDie) noteParts.push(`artefaktová kostka k${plan.itemBonusDie}`);
    if (plan.priceMultiplier > 1) {
        if (item.price?.value) item.price = { ...item.price, value: item.price.value * plan.priceMultiplier };
        noteParts.push(`cena ×${plan.priceMultiplier}`);
    }
    if (noteParts.length > 0) {
        const note = `Vyrobeno: ${noteParts.join(', ')}`;
        item.notes = item.notes ? `${item.notes}; ${note}` : note;
    }
    return item;
};

/* Zapíše výsledok hodu: spotrebuje suroviny (a palivo), pridá výrobky do batohu.
   Vstupná postava sa nemení. */
export const applyCraftResult = ({ char, plan, recipe, successes } = {}) => {
    // Prázdne riadky sa zahodia, aby putInInventory výrobky pridal na koniec.
    let inventory = (char?.inventory || []).filter(item => !isEmptyItem(item));
    const consumed = [];
    const hits = Math.max(0, Math.floor(Number(successes) || 0));
    const crafted = hits >= 1 ? Math.min(hits, plan?.maxCraftable || 0) : 0;

    if (crafted > 0) {
        const needByMaterial = new Map();
        plan.components.forEach(component => {
            if (component.manual) return;
            needByMaterial.set(component.usedMaterial, (needByMaterial.get(component.usedMaterial) || 0) + component.needPerItem);
        });
        needByMaterial.forEach((need, material) => {
            const units = unitsFor(need, crafted);
            const result = consumeMaterial(inventory, material, units);
            inventory = result.inventory;
            consumed.push({ material, units: result.consumed });
        });
        plan.components.filter(component => component.manual).forEach(component => {
            consumed.push({ material: null, label: component.label, units: unitsFor(component.needPerItem, crafted), manual: true });
        });
    }

    // Palivo sa spáli vždy, aj pri neúspechu.
    if (plan?.fuel?.material) {
        const result = consumeMaterial(inventory, plan.fuel.material, 1);
        inventory = result.inventory;
        if (result.consumed > 0) consumed.push({ material: plan.fuel.material, units: result.consumed, fuel: true });
    }

    let next = { ...char, inventory };
    let item = null;
    for (let count = 0; count < crafted; count += 1) {
        item = craftedItem(recipe, plan);
        next = putInInventory(next, createItem({ ...item, id: undefined, qty: 1 })).char;
    }

    const name = recipe?.Předmět || recipe?.name || '';
    const consumedText = consumed
        .filter(entry => !entry.manual)
        .map(entry => `${entry.units} ${lowerFirst(entry.material)}`)
        .join(', ');
    // Čas na kus × počet vyrobených kusov (appka čas sama neposúva).
    const timeText = plan?.timeText ? `${plan.timeText}${crafted > 1 ? ` × ${crafted} ks` : ''}` : '';
    const message = crafted > 0
        ? [`Vyrobeno ${crafted}× ${name}.`, consumedText ? `Spotřebováno: ${consumedText}.` : '', timeText ? `Čas: ${timeText}.` : '']
            .filter(Boolean).join(' ')
        : ['Nic se nevyrobilo, suroviny zůstaly.', consumedText ? `Spotřebováno: ${consumedText}.` : ''].filter(Boolean).join(' ');

    return { char: next, crafted, consumed, item, message, timeText };
};
