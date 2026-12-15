import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    TOOL_KINDS, characterTalentOptions, groupTalentOptions, groupToolOptions, itemMatchesTalents, itemMatchesTools, itemRequirement,
    keepKnownValues, splitTools, talentFilterOptions, toolFilterOptions
} from '../src/components/zbozi/talentFilter.js';
import { normalizeBrowseState } from '../src/components/zbozi/goodsFormat.js';
import { parseTalentRequirement } from '../src/utils/crafting.js';
import { normalizeSearchText } from '../src/utils/search.js';

const item = (Talent, Předmět = Talent) => ({ Předmět, Talent });

/* Stĺpce Talent a Nářadí z katalógu – rovnaké mapovanie ako legacyItemFromApi v CatalogContext.jsx. */
const apiCatalog = JSON.parse(readFileSync(new URL('../backend/data/catalog.json', import.meta.url), 'utf8'));
const CATALOG = apiCatalog.items.map(entry => ({
    Předmět: entry.name || entry.raw?.Předmět,
    Category: entry.category || entry.raw?.Category,
    Talent: entry.craft?.talent || entry.raw?.Talent || entry.raw?.['Talent/nářadí'] || '',
    Nářadí: entry.craft?.tools || entry.raw?.Nářadí || ''
}));

test('„Kovář, Lukař“ patří pod Kovář i pod Lukař', () => {
    const bow = item('Kovář, Lukař', 'Kuše');
    assert.deepEqual(itemRequirement(bow), { talents: ['Kovář', 'Lukař'], tools: [] });
    assert.equal(itemMatchesTalents(bow, ['Kovář']), true);
    assert.equal(itemMatchesTalents(bow, ['Lukař']), true);
    assert.equal(itemMatchesTalents(bow, ['Krejčí']), false);
    assert.equal(itemMatchesTalents(bow, ['Krejčí', 'Lukař']), true);
    assert.equal(itemMatchesTalents(bow, []), true);
    assert.deepEqual(talentFilterOptions([bow, item('Kovář')]), ['Kovář', 'Lukař']);
});

test('„Kovář (úroveň 3), Kovárna“ → talent Kovář a dílna Kovárna; úroveň se ve filtru nepočítá', () => {
    const plate = item('Kovář (úroveň 3), Kovárna', 'Plátová zbroj');
    assert.deepEqual(itemRequirement(plate), { talents: ['Kovář'], tools: ['Kovárna'] });
    assert.equal(itemMatchesTalents(plate, ['Kovář']), true);
    assert.equal(itemMatchesTools(plate, ['Kovárna']), true);
    assert.equal(itemMatchesTools(plate, ['Koželužna']), false);
    assert.deepEqual(itemRequirement(item('Kovář/ Kovárna')), { talents: ['Kovář'], tools: ['Kovárna'] });
});

test('„Krejčí nebo Koželuh“ jsou dva talenty', () => {
    const cloak = item('Krejčí nebo Koželuh', 'Plášť');
    assert.deepEqual(itemRequirement(cloak).talents, ['Krejčí', 'Koželuh']);
    assert.equal(itemMatchesTalents(cloak, ['Koželuh']), true);
    assert.equal(itemMatchesTalents(cloak, ['Krejčí']), true);
});

test('nástroje: jednotlivě, bez poznámky v závorce, a talent z pravidel není nástroj', () => {
    assert.deepEqual(itemRequirement(item('Nůž / Sekera')), { talents: [], tools: ['Nůž', 'Sekera'] });
    const stoneWood = item('Dřevorubecká sekera (může se zlomit)');
    assert.deepEqual(itemRequirement(stoneWood).tools, ['Dřevorubecká sekera']);
    assert.equal(itemMatchesTools(stoneWood, ['Dřevorubecká sekera']), true);
    assert.equal(itemMatchesTools(stoneWood, ['Sekera']), false);
    assert.deepEqual(itemRequirement(item('Odolný proti bolesti')), { talents: ['Odolný proti bolesti'], tools: [] });
    // Výroba sa nemení: parseTalentRequirement ho stále vracia ako nástroj.
    assert.deepEqual(parseTalentRequirement('Odolný proti bolesti').tools, ['Odolný proti bolesti']);
});

test('celý katalog: v talentech nejsou nástroje ani dílny, v nástrojích nejsou talenty', () => {
    const talents = talentFilterOptions(CATALOG);
    const tools = toolFilterOptions(CATALOG);
    assert.deepEqual(talents, [
        'Alchymista', 'Cesta písně', 'Kovář', 'Koželuh', 'Krejčí', 'Kuchař', 'Lukař',
        'Odolný proti bolesti', 'Průzkumník', 'Stavitel', 'Stopař', 'Travič', 'Zámečník'
    ]);
    assert.deepEqual(tools, [
        'Destilerie', 'Dřevorubecká sekera', 'Důl', 'Důl na sůl', 'Háček a vlasec', 'Inkoust a brk',
        'Jehla a nit', 'Kladivo', 'Kotlík', 'Kovárna', 'Koželužna', 'Krava', 'Krejčovská dílna',
        'Krejčovství', 'Krumpáč', 'Lom', 'Mlýn', 'Nůž', 'Oheň', 'Ovčín', 'Pastvina', 'Pec', 'Pekárna',
        'Pila', 'Pochodeň', 'Pole', 'Sekera', 'Síť', 'Slunce', 'Solivar', 'Uhelný důl', 'Vepřín', 'Zahrada'
    ]);
    // Oblečenie má nástroje iba v stĺpci Nářadí.
    assert.deepEqual(toolFilterOptions(CATALOG.filter(entry => entry.Category === 'Oblečení')), ['Jehla a nit', 'Kovárna']);
    // Každá položka so starým zápisom „Kovář, Lukař“ je pod Lukař aj pod Kovář.
    const kovarLukar = CATALOG.filter(entry => entry.Talent === 'Kovář, Lukař');
    assert.ok(kovarLukar.length > 0);
    kovarLukar.forEach(entry => {
        assert.equal(itemMatchesTalents(entry, ['Kovář']), true);
        assert.equal(itemMatchesTalents(entry, ['Lukař']), true);
    });
});

test('skupiny: postava s Kovářem 2 – Tvoje talenty, Obecné, Povolání', () => {
    const char = { talents: [{ id: 'kovar', name: 'Kovář', rank: 2 }, { id: 'rvac', name: 'Rváč', rank: 1 }] };
    const options = talentFilterOptions(CATALOG);
    const groups = groupTalentOptions(options, char);
    assert.deepEqual(groups.map(group => group.key), ['mine', 'general', 'profession']);
    assert.deepEqual(groups[0], { key: 'mine', label: 'Tvoje talenty', options: [{ value: 'Kovář', label: 'Kovář', hint: '2' }] });
    assert.equal(groups[1].label, 'Obecné');
    assert.equal(groups[1].options.some(option => option.value === 'Kovář'), false);
    assert.ok(groups[1].options.some(option => option.value === 'Lukař'));
    assert.deepEqual(groups[2], {
        key: 'profession', label: 'Povolání', options: [{ value: 'Cesta písně', label: 'Cesta písně', hint: '· Bard' }]
    });
    // Každý talent je práve v jednej skupine.
    assert.equal(groups.flatMap(group => group.options).length, options.length);
    assert.deepEqual(characterTalentOptions(options, char), ['Kovář']);
});

test('skupiny: talent postavy se pozná i podle id a bez diakritiky; bez postavy není „Tvoje talenty“', () => {
    const bard = { talents: [{ id: 'path_of_song', name: 'cesta pisne', rank: 3 }, { id: 'kovar', name: 'x', rank: 0 }] };
    const groups = groupTalentOptions(['Cesta písně', 'Kovář', 'Neznámý talent'], bard);
    assert.deepEqual(groups[0].options, [{ value: 'Cesta písně', label: 'Cesta písně', hint: '3' }]);
    assert.deepEqual(groups.map(group => group.key), ['mine', 'general']);
    // Neznáme meno ide do Obecné.
    assert.deepEqual(groups[1].options.map(option => option.value), ['Kovář', 'Neznámý talent']);
    assert.deepEqual(groupTalentOptions(['Kovář'], null).map(group => group.key), ['general']);
    assert.deepEqual(characterTalentOptions(['Kovář', 'Lukař'], { talents: [] }), []);
});

test('staré uložené hodnoty filtru se zahodí, toolFilter se ukládá', () => {
    const state = normalizeBrowseState({
        talentFilter: ['Kovář, Lukař', 'Kovář', 'Krejčí nebo Koželuh', 3],
        toolFilter: ['Kovárna', 'Dřevorubecká sekera (může se zlomit)']
    });
    assert.deepEqual(state.talentFilter, ['Kovář, Lukař', 'Kovář', 'Krejčí nebo Koželuh']);
    assert.deepEqual(keepKnownValues(state.talentFilter, talentFilterOptions(CATALOG)), ['Kovář']);
    assert.deepEqual(keepKnownValues(state.toolFilter, toolFilterOptions(CATALOG)), ['Kovárna']);
    assert.deepEqual(normalizeBrowseState({}).toolFilter, []);
    // Kým sa katalóg nenačíta, nič sa nezahadzuje.
    assert.deepEqual(keepKnownValues(['Kovář, Lukař'], []), ['Kovář, Lukař']);
    assert.deepEqual(keepKnownValues(null, ['Kovář']), []);
});

test('Nářadí: dělí se podle čárky, lomítka a „nebo“, ne podle „a“', () => {
    assert.deepEqual(splitTools('kovárna, nůž, jehla a nit'), ['Kovárna', 'Nůž', 'Jehla a nit']);
    assert.deepEqual(splitTools('Síť nebo háček a vlasec. Víc o rybaření se dočteš na straně 153.'), ['Síť', 'Háček a vlasec']);
    assert.deepEqual(splitTools('Pastvina, vepřín nebo ovčín'), ['Pastvina', 'Vepřín', 'Ovčín']);
    assert.deepEqual(splitTools('Důl na sůl/Solivar'), ['Důl na sůl', 'Solivar']);
    assert.deepEqual(splitTools('Krava (Pastvina)'), ['Krava']);
    assert.deepEqual(splitTools('–'), []);
    assert.deepEqual(splitTools(''), []);
});

test('Nářadí: nástroje z obou sloupců dohromady, bez duplicit', () => {
    const tongs = { Předmět: 'Kleště', Talent: 'Kovář', Nářadí: 'kovárna' };
    const anvil = { Předmět: 'Kovadlina', Talent: 'Kovář, Kovárna', Nářadí: 'kovárna, nůž' };
    const krava = { Předmět: 'Mléko', Talent: '–', Nářadí: 'Krava (Pastvina)' };
    assert.deepEqual(itemRequirement(tongs), { talents: ['Kovář'], tools: ['Kovárna'] });
    assert.deepEqual(itemRequirement(anvil), { talents: ['Kovář'], tools: ['Kovárna', 'Nůž'] });
    assert.deepEqual(toolFilterOptions([tongs, anvil, krava]), ['Kovárna', 'Krava', 'Nůž']);
    // Kovárna iba v stĺpci Nářadí, malým písmenom.
    assert.equal(itemMatchesTools(tongs, ['Kovárna']), true);
    assert.equal(itemMatchesTools(tongs, ['Nůž']), false);
    assert.equal(itemMatchesTools(krava, ['Krava']), true);
    // Talent v stĺpci Nářadí ostáva nástrojom.
    assert.deepEqual(itemRequirement({ Talent: '', Nářadí: 'Kovář' }), { talents: [], tools: ['Kovář'] });
    // V celom katalógu je každý nástroj raz.
    const keys = toolFilterOptions(CATALOG).map(value => value.toLocaleLowerCase('cs'));
    assert.equal(new Set(keys).size, keys.length);
});

test('nástroje v katalogu mají každý výslovný druh: Nástroje, Dílny, Místa', () => {
    const tools = toolFilterOptions(CATALOG);
    const unclassified = tools.filter(name => !TOOL_KINDS.has(normalizeSearchText(name)));
    assert.deepEqual(unclassified, []);
    const groups = groupToolOptions(tools);
    assert.deepEqual(groups.map(group => [group.label, group.options.map(option => option.value)]), [
        ['Nástroje', ['Dřevorubecká sekera', 'Háček a vlasec', 'Inkoust a brk', 'Jehla a nit', 'Kladivo', 'Kotlík',
            'Krumpáč', 'Nůž', 'Pila', 'Pochodeň', 'Sekera', 'Síť']],
        ['Dílny', ['Destilerie', 'Kovárna', 'Koželužna', 'Krejčovská dílna', 'Krejčovství', 'Mlýn', 'Oheň', 'Pec',
            'Pekárna', 'Slunce', 'Solivar']],
        ['Místa', ['Důl', 'Důl na sůl', 'Krava', 'Lom', 'Ovčín', 'Pastvina', 'Pole', 'Uhelný důl', 'Vepřín', 'Zahrada']]
    ]);
    // Prázdne skupiny sa vynechajú; neznáme meno je nástroj.
    const melee = toolFilterOptions(CATALOG.filter(entry => entry.Category === 'Zbraně nablízko'));
    assert.deepEqual(groupToolOptions(melee).map(group => [group.key, group.options.map(option => option.value)]), [['workshop', ['Kovárna']]]);
    assert.deepEqual(groupToolOptions(['Neznámé nářadí']).map(group => group.key), ['tool']);
});
