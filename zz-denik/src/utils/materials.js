/* Suroviny: ako sa volajú, koľko ich recept chce, kto s nimi vie pracovať a čo
   špeciálny materiál urobí s výrobkom. Texty idú z katalógu Zboží.

   Importy iba s príponou .js, aby sa modul dal testovať priamo v Node. */
import { normalizeSearchText } from './search.js';

const EMPTY_VALUES = ['', '-', '–', '—'];
export const isBlank = (value) => EMPTY_VALUES.includes(String(value ?? '').trim());
const stripParens = (value) => String(value ?? '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
export const lowerFirst = (value) => (value ? value.charAt(0).toLocaleLowerCase('cs') + value.slice(1) : value);
/* Názov suroviny do vety: „Látka, hedvábná“ → „hedvábná látka“. */
export const sayMaterial = (name, start = false) => {
    const [noun, kind] = String(name || '').split(', ');
    const said = kind ? `${kind} ${lowerFirst(noun)}` : lowerFirst(noun);
    return start ? said.charAt(0).toLocaleUpperCase('cs') + said.slice(1) : said;
};
export const recipeName = (recipe) => String(recipe?.Předmět || recipe?.name || '').trim();

export const catalogList = (catalog) => {
    if (Array.isArray(catalog)) return catalog;
    if (catalog && typeof catalog === 'object') return Object.values(catalog).flat().filter(Boolean);
    return [];
};

export const catalogItemForMaterial = (catalog, material) => (
    catalogList(catalog).find(item => item?.Category === 'Suroviny' && canonicalMaterial(item.Předmět) === material)
    || catalogList(catalog).find(item => canonicalMaterial(item?.Předmět) === material)
    || null
);

/* --- Názvy a skloňovanie --- */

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
    'Látka': ['látka', 'látky', 'látek', 'látku', 'látce', 'látka, vlněná', 'látka vlněná'],
    'Látka, lněná': ['látka lněná', 'lněná látka'],
    'Látka, hedvábná': ['látka hedvábná', 'hedvábná látka', 'hedvábí'],
    'Vlna': ['vlna', 'vlny', 'vlnu'],
    'Len': ['len', 'lnu', 'lny'],
    'Obilí': ['obilí'],
    'Maso': ['maso', 'masa'],
    'Kožešina': ['kožešina', 'kožešiny', 'kožešin', 'kožešinu', 'kožka', 'kožky', 'kožek', 'kožku'],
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
export const splitTopLevel = (text, separator) => {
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
/* Talenty, pri ktorých sa dá zvýšiť kvalita. Krejčí zvyšuje cenu, látkovej
   zbroji aj ochranu (a tú za dvojnásobný postih). */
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
    // Pokovanie hotovej veci je iná práca, k výmene suroviny nepatrí.
    plating: /lze\s+použít\s+pro\s+pokování.*$/iu,
    forbids: /nelze\s+(?:vytvořit|použít\s+pro)\s+([^.]*)/iu,
    sameAs: /stejně\s+jako\s+([\p{L}]+)/iu,
    twice: /lze\s+použít\s+2[×x]\s+surovin\s+a\s+přidat\s+další\s+\+\s*(\d+)\s+k\s+předmětu/iu,
    twiceKeeps: /při\s+použití\s+2[×x][^,.]*,\s*nesnižuj[^.]*/iu,
    half: /(?:nahradit\s+(?:½|1\/2)|\s+na\s+(?:½|1\/2))(?=[\s,.])/iu,
    manipulation: /(?:bonus\s+)?\+\s*(\d+)\s+k\s+manipulaci|manipulace\s+\+\s*(\d+)/iu,
    damage: /\+\s*(\d+)\s+ke?\s+zranění/iu,
    heavier: /(\d+)\s*[×x]\s+(?:těžší|větší\s+váha)|zvýší\s+váhu\s+na\s+(\d+)\s*[×x]\s+předmětu/iu,
    lighter: /(?:sníží|snižuje)\s+váhu\s+o\s+(½|1\/2|\d+)/iu,
    armorLoss: /sníží\s+zbroj\s+o\s+(\d+)/iu,
    easesMove: /odebere\s+(\d+)\s+postih\p{L}*\s+mrštnosti/iu,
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

/* Na čo sa surovina hodí a na čo nie. Šípy sú zbrane, hoci sa neberú do ruky. */
const USES = {
    weapon: { fits: (recipe) => ['Zbraně nablízko', 'Střelné zbraně', 'Zbraně na dálku'].includes(recipe?.Category), name: 'zbraně' },
    armor: { fits: (recipe) => recipe?.Category === 'Zbroj', name: 'zbroj' },
    hardened: { fits: (recipe) => recipe?.Category === 'Zbroj' && /tvrzen/i.test(recipeName(recipe)), name: 'tvrzenou zbroj' },
    tool: { fits: (recipe) => recipe?.Category === 'Zboží' && /bonus|umožňuje/i.test(recipe?.Účinek || recipe?.Efekt || ''), name: 'nářadí' },
    cutlery: { fits: (recipe) => /^(?:nůž na jídlo|lžíce|vidlička)/i.test(recipeName(recipe)), name: 'příbory' }
};
const FORBIDDEN = [['weapon', /zbra[nň]/i], ['armor', /zbroj/i], ['tool', /nářadí/i], ['cutlery', /příbor/i]];
const LIMITED = [['weapon', /u zbraní|při výrobě zbraně/i], ['armor', /u zbroje(?:\s+na\s+(?:½|1\/2))?/i], ['hardened', /u tvrzené(?:\s+kůže)?/i]];

/* Čo si hotová vec odnesie okrem čísel (Zboží, stĺpec Efekt). */
export const MATERIAL_TRAITS = {
    'Olovo': 'U ohně taje.',
    'Trpasličí ocel': 'Nerezaví.',
    'Meteoritový bronz (Hvězdný bronz)': 'Zásah otráví smrtícím jedem 6. Otrávit se můžeš i při opravě.',
    'Meteoritové zlato (Elyrium)': 'Když sesíláš kouzlo nebo nějaké dostaneš, hoď na bonus: každý úspěch sníží úroveň kouzla o 1.',
    'Kost': 'Slabá.',
    'Živé dřevo': 'Na slunci se mimo zimu samo opraví o 1 za den.',
    'Uhlíkaté dřevo': '+2 k uhašení ohně.',
    'Chladné dřevo': '+2 k uhašení ohně, chladné na dotek.',
    'Zlovolné dřevo': 'Zásah otráví smrtícím jedem 3. Otrávit se můžeš i při opravě.',
    'Dřevo z enta': 'Namočené ve vodě: +4 k opravě.'
};

/* Efekt špeciálnej suroviny z katalógu (legacy tvar). Ľan a hodváb ho majú
   v poznámkach. Keď surovina robí iné so zbraňou a iné so zbrojou, druhá
   polovica textu je v `also`. */
export const parseMaterialEffect = (catalogItem) => {
    const note = /^nahrazuje/i.test(catalogItem?.Poznámky || '') ? catalogItem.Poznámky : '';
    const full = String(catalogItem?.Efekt || catalogItem?.Účinek || catalogItem?.effect || note).trim();
    const requirement = parseTalentRequirement(catalogItem?.['Talent/nářadí'] || catalogItem?.Talent || '');
    const [text, ...others] = full.split(/(?=nahrazuje\s)/i);
    const effect = parseEffectText(text, requirement.talents[0], full);
    return others.length > 0 ? { ...effect, also: others.map(other => parseEffectText(other, requirement.talents[0], full)) } : effect;
};

const parseEffectText = (source, talent, full) => {
    const text = String(source || '').trim();
    const result = {
        replaces: null, penalty: 0, itemBonus: 0, itemBonusDie: 0, rollBonus: 0,
        manipulation: 0, damage: 0, heavier: 1, lighter: 0, armorLoss: 0, easesMove: 0, share: 1,
        twice: null, only: null, forbids: [], armorBonus: false, sameAs: null,
        fuel: false, requiredTalent: talent ? { ...talent } : null, notes: ''
    };
    if (!text) return result;

    let leftover = text;
    const take = (pattern) => {
        const match = leftover.match(pattern);
        if (match) leftover = leftover.replace(match[0], ' ');
        return match;
    };
    const amount = (match) => (match ? Number(match.slice(1).find(Boolean).replace(/½|1\/2/, '0.5')) : 0);

    const plating = take(EFFECT_PATTERNS.plating);
    const forbids = take(EFFECT_PATTERNS.forbids);
    if (forbids) result.forbids = FORBIDDEN.filter(([, pattern]) => pattern.test(forbids[1])).map(([use]) => use);
    result.only = LIMITED.find(([, pattern]) => take(pattern))?.[0] || null;
    result.sameAs = canonicalMaterial(take(EFFECT_PATTERNS.sameAs)?.[1] || '');
    const twice = take(EFFECT_PATTERNS.twice);
    if (twice) result.twice = { itemBonus: Number(twice[1]) };
    else if (take(EFFECT_PATTERNS.twiceKeeps)) result.twice = { itemBonus: 0, keeps: true };
    if (EFFECT_PATTERNS.half.test(text)) result.share = 0.5;
    result.manipulation = amount(take(EFFECT_PATTERNS.manipulation));
    result.damage = amount(take(EFFECT_PATTERNS.damage));
    result.heavier = amount(take(EFFECT_PATTERNS.heavier)) || 1;
    result.lighter = amount(take(EFFECT_PATTERNS.lighter));
    result.armorLoss = amount(take(EFFECT_PATTERNS.armorLoss));
    result.easesMove = amount(take(EFFECT_PATTERNS.easesMove));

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
    result.armorBonus = /zbroji/i.test(bonus?.[0] || '');

    // Čo sa nepodarilo rozpoznať (jed, oheň, čas…), ostane v poznámke celé.
    const FILLER = new Set(['může', 'být', 'při', 'výrobě', 'ale', 'a', 'přidá', 'přidává']);
    const rest = (leftover.toLocaleLowerCase('cs').match(/[\p{L}\d]+/gu) || []).filter(word => !FILLER.has(word));
    if (rest.length > 0 || plating || forbids) result.notes = full;
    return result;
};

/* „Stejně jako ocel, ale…“ doplní, čo o oceli hovorí jej vlastný riadok. */
export const materialEffect = (catalogItem, catalog) => {
    const effect = parseMaterialEffect(catalogItem);
    if (!effect.sameAs) return effect;
    const model = parseMaterialEffect(catalogItemForMaterial(catalog, effect.sameAs));
    return {
        ...model, sameAs: effect.sameAs, notes: effect.notes,
        requiredTalent: effect.requiredTalent || model.requiredTalent,
        manipulation: model.manipulation + effect.manipulation, damage: model.damage + effect.damage
    };
};

/* Čo surovina urobí s týmto výrobkom; null = na toto sa nehodí. `doubled` =
   dvojnásobok suroviny (hodváb pridá ďalší bod, pavoučí hedvábí nič neuberie). */
export const fitMaterial = (effect, recipe, doubled = false) => {
    const fits = (use) => USES[use].fits(recipe);
    const part = [effect, ...(effect.also || [])].find(({ only, forbids }) => (!only || fits(only)) && !forbids.some(fits));
    if (!part) return null;
    const armor = USES.armor.fits(recipe);
    const twice = doubled && part.twice ? part.twice : null;
    const worse = twice?.keeps ? 0 : 1;
    return {
        penalty: part.penalty,
        rollBonus: part.rollBonus,
        itemBonus: (part.armorBonus && !armor ? 0 : part.itemBonus) + (twice?.itemBonus || 0) - (armor ? part.armorLoss * worse : 0),
        itemBonusDie: part.itemBonusDie,
        manipulation: part.manipulation,
        damage: USES.weapon.fits(recipe) ? part.damage : 0,
        heavier: part.heavier,
        lighter: part.lighter * worse,
        easesMove: armor ? part.easesMove : 0,
        share: part.share,
        twice: part.twice,
        units: part.share * (twice ? 2 : 1)
    };
};
/* „Olovo se nehodí na zbraně“, „Zkamenělá kost se hodí jen na zbraně“. */
export const misfitText = (name, effect, recipe) => {
    const banned = effect.forbids.find(use => USES[use].fits(recipe));
    if (banned) return `${sayMaterial(name, true)} se nehodí na ${USES[banned].name}`;
    const uses = [effect, ...(effect.also || [])].map(({ only }) => only && USES[only].name).filter(Boolean);
    return `${sayMaterial(name, true)} se hodí jen na ${uses.join(' a ')}`;
};
