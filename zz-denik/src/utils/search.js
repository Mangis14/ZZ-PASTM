/* Vyhľadávanie bez ohľadu na diakritiku, veľkosť písmen a drobné preklepy.
   „mec“ nájde „Meč“, „kozena“ nájde „Kožená“, „pltova“ nájde „Plátová“.
   Bez importov, aby sa dalo testovať priamo v Node. */

export const normalizeSearchText = (value) => String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const tokenize = (value) => normalizeSearchText(value).split(' ').filter(Boolean);

/* Slovenské a hovorové výrazy → české názvy z pravidiel (bez diakritiky).
   Dá sa dopĺňať; kľúč aj hodnoty sú bez diakritiky a malými písmenami. */
export const SEARCH_SYNONYMS = {
    prilba: ['prilbice', 'capka', 'helma'],
    helma: ['prilbice', 'capka'],
    helmu: ['prilbice', 'capka', 'helma'],
    kon: ['kun'],
    kone: ['kun'],
    kusa: ['kuse'],
    liecenie: ['leceni'],
    liecivy: ['lecivy'],
    liecive: ['lecive', 'lecivy'],
    fakla: ['pochoden', 'pochodne'],
    fakle: ['pochodne'],
    sekera: ['sekyra', 'sekyrka'],
    jedlo: ['jidlo'],
    chlieb: ['chleb', 'chleba'],
    mlieko: ['mleko'],
    cizmy: ['boty'],
    topanky: ['boty'],
    kosela: ['kosile'],
    ihla: ['jehla'],
    striebro: ['stribro'],
    striebornik: ['stribrnak'],
    zlatka: ['zlatak'],
    svieca: ['svicka'],
    svietidlo: ['lucerna', 'lampicka', 'pochoden'],
    lampa: ['lampicka', 'lucerna'],
    hrniec: ['hrnec'],
    kotol: ['kotlik'],
    lano: ['lano', 'provaz'],
    povraz: ['provaz', 'lano'],
    vrece: ['pytel'],
    ruksak: ['batoh'],
    stan: ['stan'],
    deka: ['prikryvka', 'deka'],
    kapsa: ['mesec'],
    pivo: ['pivo'],
    vino: ['vino'],
    palica: ['kyj', 'hul'],
    kopija: ['kopi'],
    ostep: ['ostep'],
    sip: ['sip', 'sipy'],
    sipy: ['sipy', 'sipky'],
    toulec: ['toulec'],
    tulec: ['toulec'],
    zbran: ['zbran', 'zbrane']
};

/* Varianty slova dotazu: samotné slovo + synonymá (synonymum má o niečo nižšie skóre). */
const tokenVariants = (token) => [
    { text: token, factor: 1 },
    ...(SEARCH_SYNONYMS[token] || []).filter(variant => variant !== token).map(text => ({ text, factor: 0.9 }))
];

/* Damerau-Levenshtein (prehodenie susedných písmen = 1 chyba), s limitom. */
const editDistance = (a, b, limit) => {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j += 1) rows[0][j] = j;
    for (let i = 1; i <= a.length; i += 1) {
        let rowMin = Infinity;
        for (let j = 1; j <= b.length; j += 1) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let value = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                value = Math.min(value, rows[i - 2][j - 2] + 1);
            }
            rows[i][j] = value;
            rowMin = Math.min(rowMin, value);
        }
        if (rowMin > limit) return limit + 1;
    }
    return rows[a.length][b.length];
};

const allowedTypos = (length) => (length >= 7 ? 2 : length >= 4 ? 1 : 0);

/* Skóre jedného slova dotazu voči jednému slovu textu (0 = nezhoda). */
const scoreToken = (query, word) => {
    if (word === query) return 100;
    if (word.startsWith(query)) return 85;
    if (query.length >= 2 && word.includes(query)) return 60;
    const typos = allowedTypos(query.length);
    if (typos > 0) {
        // Preklep v celom slove alebo v jeho začiatku (rozpísané slovo).
        const whole = editDistance(query, word, typos);
        if (whole <= typos) return 50 - whole * 10;
        if (word.length > query.length) {
            const prefix = editDistance(query, word.slice(0, query.length), typos);
            if (prefix <= typos) return 40 - prefix * 10;
        }
    }
    return 0;
};

/* fields: [{ text, weight }] – názov s váhou 1, popisy s menšou váhou.
   Všetky slová dotazu sa musia niekde nájsť; jedno písmeno hľadá iba začiatky slov. */
export const scoreFields = (query, fields) => {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) return 1;
    const fieldTokens = fields
        .filter(field => field && field.text)
        .map(field => ({ weight: field.weight ?? 1, words: tokenize(field.text) }));

    let total = 0;
    for (const token of queryTokens) {
        let best = 0;
        for (const variant of tokenVariants(token)) {
            for (const field of fieldTokens) {
                for (const word of field.words) {
                    const raw = variant.text.length === 1 ? (word.startsWith(variant.text) ? 85 : 0) : scoreToken(variant.text, word);
                    best = Math.max(best, raw * field.weight * variant.factor);
                }
            }
        }
        if (best === 0) return 0;
        total += best;
    }
    return total;
};

/* Vráti položky zoradené podľa zhody; pri prázdnom dotaze pôvodné poradie. */
export const searchItems = (items, query, getFields) => {
    if (!normalizeSearchText(query)) return items;
    return items
        .map((item, index) => ({ item, index, score: scoreFields(query, getFields(item)) }))
        .filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map(entry => entry.item);
};

/* Úseky textu, ktoré zodpovedajú dotazu – [začiatok, koniec) v pôvodnom texte.
   Presná časť slova sa zvýrazní presne, pri preklepe alebo synonyme celé slovo. */
export const highlightRanges = (text, query) => {
    const source = String(text ?? '');
    const queryTokens = tokenize(query);
    if (!source || queryTokens.length === 0) return [];

    // Normalizovaný text znak po znaku s odkazom na pôvodný index.
    let normalized = '';
    const origin = [];
    for (let index = 0; index < source.length; index += 1) {
        const piece = source[index].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        for (const char of piece) {
            normalized += /[a-z0-9]/.test(char) ? char : ' ';
            origin.push(index);
        }
    }

    const words = [];
    normalized.replace(/[a-z0-9]+/g, (word, start) => {
        words.push({ word, start, end: start + word.length });
        return word;
    });

    const ranges = [];
    const addRange = (start, end) => {
        if (end <= start) return;
        ranges.push([origin[start], origin[end - 1] + 1]);
    };

    for (const token of queryTokens) {
        for (const variant of tokenVariants(token)) {
            for (const { word, start, end } of words) {
                const at = variant.text.length === 1 ? (word.startsWith(variant.text) ? 0 : -1) : word.indexOf(variant.text);
                if (at >= 0 && (at === 0 || variant.text.length >= 2)) {
                    addRange(start + at, start + at + variant.text.length);
                } else if (variant.text.length > 1 && scoreToken(variant.text, word) > 0) {
                    addRange(start, end);
                }
            }
        }
    }

    ranges.sort((a, b) => a[0] - b[0]);
    return ranges.reduce((merged, range) => {
        const last = merged[merged.length - 1];
        if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
        else merged.push([...range]);
        return merged;
    }, []);
};

/* „Myslel si…?“ – najbližší názov aj pri väčšom preklepe, inak null. */
export const suggestClosest = (names, query) => {
    const target = normalizeSearchText(query);
    if (target.length < 3) return null;
    const limit = Math.max(2, Math.floor(target.length / 3));
    let best = null;
    for (const name of names) {
        const normalizedName = normalizeSearchText(name);
        if (!normalizedName) continue;
        const candidates = [normalizedName, ...normalizedName.split(' ')];
        for (const candidate of candidates) {
            const distance = editDistance(target, candidate.slice(0, Math.max(target.length, candidate.length)), limit);
            if (distance <= limit && (!best || distance < best.distance)) best = { name, distance };
        }
    }
    return best ? best.name : null;
};
