/* Filter Zboží podľa talentu a podľa nástroja či dielne. Stĺpec Talent
   v katalógu mieša talenty (aj s úrovňou) s nástrojmi a dielňami
   („Kovář (úroveň 3), Kovárna“, „Nůž / Sekera“). Tu sa rozdelí na
   jednotlivé talenty a jednotlivé nástroje (k nim sa pridá stĺpec Nářadí);
   talenty sa zoskupia na talenty postavy, obecné a talenty povolania.

   Bez Reactu, importy s príponou .js, aby sa dal testovať priamo v Node. */
import { TALENTS_DATA } from '../data/talents_data.js';
import { charTalentRank, impliedTalent, parseTalentRequirement } from '../utils/crafting.js';
import { normalizeSearchText } from '../utils/search.js';

const byCzech = (a, b) => a.localeCompare(b, 'cs');
const stripNotes = (value) => String(value ?? '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

/* Talenty z pravidiel: kľúč bez diakritiky (meno aj id) → { name, profession }. */
const KNOWN_TALENTS = new Map();
[
    ...(TALENTS_DATA.profession || []).map(talent => ({ ...talent, kind: 'profession' })),
    ...(TALENTS_DATA.general || []).map(talent => ({ ...talent, kind: 'general' }))
].forEach(talent => {
    const info = { name: talent.name, kind: talent.kind, profession: talent.profession || '' };
    [talent.name, talent.id].forEach(key => {
        const normalized = normalizeSearchText(key);
        if (normalized && !KNOWN_TALENTS.has(normalized)) KNOWN_TALENTS.set(normalized, info);
    });
});

export const talentInfo = (name) => KNOWN_TALENTS.get(normalizeSearchText(name)) || null;

const BLANK_VALUES = ['', '-', '–', '—'];
const isBlank = (value) => BLANK_VALUES.includes(String(value ?? '').trim());

/* Názov nástroja do filtra: bez poznámky v zátvorke a bodky, s veľkým začiatočným písmenom. */
const toolLabel = (value) => {
    const label = stripNotes(value).replace(/[.;:]+$/, '').trim();
    return label ? label.charAt(0).toLocaleUpperCase('cs') + label.slice(1) : '';
};

/* Stĺpec Nářadí: „kovárna, nůž, jehla a nit“ → ['Kovárna', 'Nůž', 'Jehla a nit'].
   Delí sa podľa „,“, „/“ a „ nebo “ (nie podľa „ a “ – „jehla a nit“ je jeden
   nástroj), mimo zátvoriek. Text za koncom prvej vety (odkaz na stranu) sa zahodí. */
export const splitTools = (text) => {
    if (isBlank(text)) return [];
    const source = String(text).trim().split(/\.\s+(?=\S)/)[0];
    const pieces = [];
    let depth = 0;
    let current = '';
    for (let index = 0; index < source.length; index += 1) {
        const char = source[index];
        if (char === '(') depth += 1;
        if (char === ')') depth = Math.max(0, depth - 1);
        if (depth === 0) {
            if (char === ',' || char === '/') {
                pieces.push(current);
                current = '';
                continue;
            }
            const nebo = source.slice(index).match(/^\s+nebo\s+/i);
            if (nebo) {
                pieces.push(current);
                current = '';
                index += nebo[0].length - 1;
                continue;
            }
        }
        current += char;
    }
    pieces.push(current);
    return pieces.map(toolLabel).filter(label => label && !isBlank(label));
};

/* Požiadavka položky pre filter: { talents: ['Kovář', 'Lukař'], tools: ['Kovárna'] }.
   Úroveň talentu sa ignoruje. Nástroje sú zo stĺpca Talent aj zo stĺpca Nářadí.
   Nástroj v stĺpci Talent, ktorý je v skutočnosti talent z pravidiel (napr.
   „Odolný proti bolesti“), patrí medzi talenty – iba tu vo filtri, výroba
   (parseTalentRequirement) sa nemení. Stĺpec Nářadí talenty nikdy nemá. */
const requirementCache = new Map();
const requirementFromText = (talentText, toolsText) => {
    const key = `${String(talentText ?? '')}\u0000${String(toolsText ?? '')}`;
    if (requirementCache.has(key)) return requirementCache.get(key);
    const parsed = parseTalentRequirement(String(talentText ?? ''));
    const talents = [];
    const tools = [];
    const addUnique = (list, value) => {
        if (value && !list.some(existing => normalizeSearchText(existing) === normalizeSearchText(value))) list.push(value);
    };
    parsed.talents.forEach(talent => addUnique(talents, talentInfo(talent.name)?.name || talent.name));
    parsed.tools.forEach(tool => {
        const label = toolLabel(tool);
        const known = talentInfo(label);
        if (known) addUnique(talents, known.name);
        else addUnique(tools, label);
    });
    splitTools(toolsText).forEach(tool => addUnique(tools, tool));
    const result = { talents, tools };
    requirementCache.set(key, result);
    return result;
};

export const itemRequirement = (item) => requirementFromText(
    [item?.Talent || item?.['Talent/nářadí'], impliedTalent(item)].filter(Boolean).join(', '),
    item?.Nářadí || ''
);

const distinctSorted = (items, pick) => {
    const seen = new Map();
    (items || []).forEach(item => {
        pick(itemRequirement(item)).forEach(value => {
            const key = normalizeSearchText(value);
            if (!seen.has(key)) seen.set(key, value);
        });
    });
    return [...seen.values()].sort(byCzech);
};

/* Jednotlivé talenty z položiek (bez úrovne, bez duplicít), podľa abecedy. */
export const talentFilterOptions = (items) => distinctSorted(items, requirement => requirement.talents);

/* Jednotlivé nástroje a dielne z položiek (stĺpce Talent a Nářadí), bez poznámok v zátvorke. */
export const toolFilterOptions = (items) => distinctSorted(items, requirement => requirement.tools);

const matchesAny = (values, selected) => {
    if (!selected || selected.length === 0) return true;
    const wanted = new Set(selected.map(normalizeSearchText));
    return values.some(value => wanted.has(normalizeSearchText(value)));
};

/* Položka patrí k zvoleným talentom, ak vyžaduje ktorýkoľvek z nich (stačí jeden z uvedených). */
export const itemMatchesTalents = (item, selected) => matchesAny(itemRequirement(item).talents, selected);

export const itemMatchesTools = (item, selected) => matchesAny(itemRequirement(item).tools, selected);

/* Talenty z ponuky, ktoré postava má (úroveň > 0). */
export const characterTalentOptions = (options, char) => (
    (options || []).filter(name => charTalentRank(char, name) > 0)
);

/* Skupiny talentov vo filtri: Tvoje talenty (s úrovňou), Obecné, Povolání.
   Každý talent je iba v jednej skupine; neznáme mená idú do Obecné.
   Prázdne skupiny sa vynechajú. */
export const groupTalentOptions = (options, char) => {
    const mine = [];
    const general = [];
    const profession = [];
    (options || []).forEach(name => {
        const info = talentInfo(name);
        const rank = charTalentRank(char, name);
        if (rank > 0) mine.push({ value: name, label: name, hint: String(rank) });
        else if (info?.kind === 'profession') profession.push({ value: name, label: name, hint: info.profession ? `· ${info.profession}` : '' });
        else general.push({ value: name, label: name, hint: '' });
    });
    return [
        { key: 'mine', label: 'Tvoje talenty', options: mine },
        { key: 'general', label: 'Obecné', options: general },
        { key: 'profession', label: 'Povolání', options: profession }
    ].filter(group => group.options.length > 0);
};

/* Druh nástroja: nástroje (ručné náradie), dielne (kde sa predmet vyrába či
   spracúva) a miesta (kde sa surovina nájde či získa). Kľúč bez diakritiky. */
const TOOL_KIND_NAMES = {
    tool: ['Dřevorubecká sekera', 'Sekera', 'Nůž', 'Krumpáč', 'Kladivo', 'Pila', 'Jehla a nit', 'Inkoust a brk',
        'Kotlík', 'Pochodeň', 'Síť', 'Háček a vlasec'],
    workshop: ['Destilerie', 'Kovárna', 'Koželužna', 'Krejčovská dílna', 'Krejčovství', 'Mlýn', 'Pekárna', 'Pec',
        'Oheň', 'Slunce', 'Solivar'],
    place: ['Důl', 'Důl na sůl', 'Uhelný důl', 'Lom', 'Pole', 'Zahrada', 'Pastvina', 'Ovčín', 'Vepřín', 'Krava']
};
export const TOOL_KINDS = new Map(Object.entries(TOOL_KIND_NAMES).flatMap(([kind, names]) => (
    names.map(name => [normalizeSearchText(name), kind])
)));

/* Neznáme meno je nástroj. */
export const toolKind = (name) => TOOL_KINDS.get(normalizeSearchText(name)) || 'tool';

/* Skupiny nástrojov vo filtri: Nástroje, Dílny, Místa; prázdne sa vynechajú. */
export const groupToolOptions = (options) => {
    const groups = [
        { key: 'tool', label: 'Nástroje', options: [] },
        { key: 'workshop', label: 'Dílny', options: [] },
        { key: 'place', label: 'Místa', options: [] }
    ];
    (options || []).forEach(name => {
        groups.find(group => group.key === toolKind(name)).options.push({ value: name, label: name, hint: '' });
    });
    return groups.filter(group => group.options.length > 0);
};

/* Uložené hodnoty filtra, ktoré už nie sú medzi možnosťami (napr. starý
   tvar „Kovář, Lukař“), sa zahodia. Pri prázdnej ponuke (katalóg sa ešte
   nenačítal) sa nič nezahadzuje. */
export const keepKnownValues = (values, options) => {
    if (!Array.isArray(values)) return [];
    if (!options || options.length === 0) return values;
    const known = new Set(options);
    return values.filter(value => known.has(value));
};
