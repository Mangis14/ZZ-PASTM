/* Zdrojové tabuľky píšu pojmy pravidiel KAPITÁLKAMI a názvy S Veľkými Písmenami.
   Tu sa z nich stane čitateľná veta: vlastnosti, dovednosti, talenty a kúzla
   majú veľké prvé písmeno, ostatné pojmy sú malé. Význam textu sa nemení. */
import { TALENTS_DATA } from '../data/talents_data.js';
import { counted } from './format.js';

const PROPER = /^(?:sval|výdrž|řemes|plížen|zloděj(?:na|ny|ně|nu|nou)$|mrštnost|střelb|ostražitost|příběh|přežit|empati|manipulac|vystupován|léčen|zvířat|síl[ay]?$|sílu$|síle$|silou$|obratnost|bystrost|osobnost)/u;
const ROMAN = /^(?:II|III|IV|V|VI|I)$/;
const TYPOS = { podchalzení: 'podchlazení' };
/* Preklepy a zlomené vety zdrojových dokumentov. Opravia sa pri čítaní,
   katalóg ostáva taký, aký je. */
const WORDS = {
    tvrá: 'trvá', vybábět: 'vyrábět', nemusís: 'nemusíš', odemykáni: 'odemykání', odpočínek: 'odpočinek', čtvrden: 'čtvrtden',
    dvounásobek: 'dvojnásobek', dalčí: 'další', vyžít: 'využít', úděr: 'úder'
};
const WRONG = new RegExp(`(^|[^\\p{L}])(${Object.keys(WORDS).join('|')})(?!\\p{L})`, 'giu');
const PHRASES = [
    [/HORy/g, 'hory'],
    [/LÉČENí/g, 'Léčení'],
    [/(\d) ?x(?![\p{L}\d/])/gu, '$1×'],
    [/(hozený|padne) x(?!\p{L})/gu, '$1 ⚔'],
    [/([Vv])iz\. /g, '$1iz '],
    [/,\./g, '.'],
    [/(\S) ([.,;:])(?=\s|$)/g, '$1$2'],
    [/ - (?=\p{L})/gu, ' – '],
    [/(\+\d) (?=Trvá to)/g, '$1. '],
    [/(Můžete vyrábět látková brnění s )\1/g, '$1'],
    [/hoď 2× a vybrat zvíře/, 'hoď 2× a vyber si zvíře'],
    [/dalšího bodů vůle/, 'dalšího bodu vůle'],
    [/Utraťte (?=1 bod vůle, abys)/, 'Utrať '],
    [/abys okamžitě vyměnili místo/, 'aby sis okamžitě vyměnil místo'],
    [/Další úroveň na zvýší vzpomínky týden, 3\. úroveň na měsíc, 4\. rok/, 'Další úroveň zvýší vzpomínky na týden, 3. úroveň na měsíc, 4. na rok'],
    [/(\p{Ll}{4,})([.!?] )(\p{Ll})(?=\p{Ll}{2})/gu, (match, word, end, letter) => (/^(?:např|resp|popř|příp)$/.test(word) ? match : word + end + letter.toLocaleUpperCase('cs'))]
];
const SHOUT = /\p{Lu}{2,}(?:[ \u00a0]\p{Lu}+)*/gu;
const LETTER = /[\p{L}\d]/u;

export const capital = (text) => text.charAt(0).toLocaleUpperCase('cs') + text.slice(1);
const known = new Set([...TALENTS_DATA.general, ...TALENTS_DATA.profession].map(talent => talent.name.toLocaleLowerCase('cs')));
export const rememberNames = (names) => names.forEach(name => known.add(String(name).toLocaleLowerCase('cs')));

/* Vaše dokumenty volajú akcie „dlouhá“ a „krátká“, staršie texty „pomalá“ a „rychlá“. */
const PACE = { pomal: 'dlouh', rychl: 'krátk' };
const paceWords = (text) => text.replace(/(^|[^\p{L}])(pomal|rychl)(á|é|ou|ých|ým|ými)(?= akc)/giu, (_, before, stem, end) => {
    const word = PACE[stem.toLocaleLowerCase('cs')];
    return `${before}${/^\p{Lu}/u.test(stem) ? capital(word) : word}${end}`;
});

/* Kocky píše celá appka po česky: D3 → k3, 1d6 → 1k6. */
const diceWords = (text) => text.replace(/(^|[^\p{L}])[Dd](3|6|8|10|12|66)(?![\p{L}\d])/gu, '$1k$2');

const mend = (text) => PHRASES.reduce(
    (result, [pattern, right]) => result.replace(pattern, right),
    text.replace(WRONG, (_, before, word) => {
        const right = WORDS[word.toLocaleLowerCase('cs')];
        return `${before}${/^\p{Lu}/u.test(word) ? capital(right) : right}`;
    })
);

const calm = (words) => {
    const tail = words.length > 1 && ROMAN.test(words[words.length - 1]) ? words.pop() : '';
    const phrase = words.map(word => { const lower = word.toLocaleLowerCase('cs'); return TYPOS[lower] || lower; });
    const joined = phrase.join(' ');
    const text = known.has(joined) || /^boj\p{L}* zblízka$/u.test(joined) ? capital(joined) : phrase.map(word => (PROPER.test(word) ? capital(word) : word)).join(' ');
    return tail ? `${capital(text)} ${tail}` : text;
};

const startsSentence = (text, offset) => /(?:^|[.!?:•–]\s*)$/u.test(text.slice(0, offset));

export const prose = (value) => {
    if (typeof value !== 'string' || !value) return value;
    const source = mend(value)
        .replace(/\uFE0F/g, '')
        .replace(/\s*\n- Dungeon delver\.?\s*$/i, '')
        .replace(/(použití )?(\d+)\s*BV(?!\p{L})/gu, (_, before = '', count) => before + counted(Number(count), before ? ['bodu vůle', 'bodů vůle', 'bodů vůle'] : ['bod vůle', 'body vůle', 'bodů vůle']))
        .replace(/BV(?= mohou)/g, 'body vůle').replace(/(žádné) BV(?!\p{L})/gu, '$1 body vůle')
        .replace(/(^|[^\p{L}])BV(?!\p{L})/gu, '$1bod vůle')
        .replace(/([.!?])(?=\p{Lu}\p{Ll})/gu, '$1 ')
        .replace(/(\p{Ll})(?=\p{Lu}\p{Ll}+: )/gu, '$1. ');
    return paceWords(diceWords(source)
        .replace(SHOUT, (match, offset) => {
            const before = source.charAt(offset - 1);
            const after = source.charAt(offset + match.length);
            const words = match.split(/[ \u00a0]/);
            if ((before && LETTER.test(before)) || (after && LETTER.test(after))) return match;
            if (words.length === 1 && (ROMAN.test(match) || match.length < 3)) return match;
            const text = calm(words);
            return startsSentence(source, offset) ? capital(text) : text;
        })
        .replace(/(\p{L} )([+–−-]) (?=\d)/gu, '$1$2')
        .replace(/(^|[\s(])-(?=\d)/g, '$1−')
        .replace(/(^|[^.])\.\.(?!\.)/g, '$1.')
        .trim());
};

/* Celá veta s bodkou na konci. V zozname („- “ na novom riadku) každý bod
   zvlášť a ten istý iba raz. */
const ended = (line) => {
    const text = line.replace(/[\s,]+$/u, '');
    return `${capital(text)}${/[\p{L}\d)⚔]$/u.test(text) && !/[.!?] \([^()]*\)$/.test(text) ? '.' : ''}`;
};
export const sentence = (value) => {
    const text = prose(value);
    if (!text || text.split(' ').length < 6) return text;
    return [...new Set(text.split(/\n- /).map(ended))].join('\n- ');
};

/* „Bojovník S Holí“ → „Bojovník s holí“ */
export const titleOf = (name) => {
    const text = String(name || '').replace(/^[^\p{L}\d]+/u, '');
    if (!/\s\p{Lu}/u.test(text) && !/^\p{Lu}{3,}$/u.test(text)) return text;
    return capital(text.toLocaleLowerCase('cs'));
};
