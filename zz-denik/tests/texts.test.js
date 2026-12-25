import test from 'node:test';
import assert from 'node:assert/strict';
import { diceStats } from '../src/rules/diceStats.js';
import { readBackup } from '../src/state/backup.js';
import { polishSpell } from '../src/context/polishCatalog.js';
import { ingredientFate, ingredientHelps, isPowerWord } from '../src/rules/magic.js';
import { talentUpgrade } from '../src/rules/advancement.js';
import { canLearnSpell, castPlan } from '../src/rules/magic.js';
import { talentUses } from '../src/rules/paths.js';
import { schoolForTalent } from '../src/data/magic_talents.js';
import { ALL_TALENTS } from '../src/state/characterModel.js';
import { unitFor } from '../src/utils/format.js';
import { prose, sentence, titleOf } from '../src/utils/prose.js';
import { catalog, makeChar, talent } from './helpers.js';

test('pojmy z tabuliek prestanú kričať, význam ostáva', () => {
    assert.equal(prose('Hoď na SÍLU + ŘEMESLA'), 'Hoď na Sílu + Řemesla');
    assert.equal(prose('Stojí 2 BV a trvá D6 kol'), 'Stojí 2 body vůle a trvá k6 kol');
    assert.equal(prose('Při použití 2 BV je delší. Další BV mohou přidat cíl, negeneruje žádné BV. Za další BV'), 'Při použití 2 bodů vůle je delší. Další body vůle mohou přidat cíl, negeneruje žádné body vůle. Za další bod vůle');
    assert.equal(prose('RYCHLÁ AKCE'), 'Krátká akce');
    assert.equal(prose('Bonus - 2 k hodu'), 'Bonus −2 k hodu');
    assert.equal(titleOf('Bojovník S Holí'), 'Bojovník s holí');
    assert.equal(titleOf('Kovář'), 'Kovář');
    assert.equal(sentence('jedna dva tři čtyři pět šest'), 'Jedna dva tři čtyři pět šest.');
    assert.deepEqual([prose(''), prose(null), prose(undefined)], ['', null, undefined]);
});

test('v katalógu nezostal text písaný samými veľkými písmenami', () => {
    const texts = [
        ...catalog.allItems.flatMap(item => [item.Účinek, item.Efekt, item.Poznámky]),
        ...Object.values(catalog.spells).flat().map(spell => spell.description),
        ...[...catalog.talents.profession, ...catalog.talents.general].flatMap(talent => (talent.ranks || []).map(rank => rank.description))
    ].filter(Boolean);
    const loud = texts.filter(text => /(?:^|[^\p{L}])\p{Lu}{5,}(?![\p{L}\d])/u.test(text));
    assert.deepEqual(loud, []);
    assert.ok(texts.every(text => !/\bundefined\b|\bnull\b|\[object/.test(text)));
});

test('kúzlo „za úroveň“ má trvanie na jednom mieste', () => {
    const spell = polishSpell({ id: 'x', name: 'Ohnivá Stěna', duration: 'jedna směna', description: '(za úroveň) Oheň hoří.' });
    assert.deepEqual([spell.name, spell.duration], ['Ohnivá stěna', 'jedna směna za každý stupeň síly']);
    assert.doesNotMatch(spell.description, /za úroveň/);
});

test('popis kúzla nikdy nechýba a pomôcka je len vec', () => {
    const spells = Object.values(catalog.spells).flat();
    const find = (name) => spells.find(spell => spell.name === name);
    assert.deepEqual(spells.filter(spell => !/^\p{Lu}/u.test(spell.name) || !/^\p{Lu}[^]{30}/u.test(spell.description)).map(spell => spell.name), []);
    assert.deepEqual(spells.filter(spell => (spell.ingredient || '').length > 75 || /\p{Lu}/u.test(spell.ingredient || '')).map(spell => spell.name), []);
    assert.deepEqual([find('Medvědí tlapa').ingredient, find('Medvědí tlapa').description.slice(0, 27)], ['medvědí dráp', 'Umíš kosit nepřátele silou ']);
    assert.deepEqual([find('Krvavá ruka').duration, ingredientHelps(find('Krvavá ruka'))], ['jedno kolo za každý stupeň síly', false]);
    assert.deepEqual([find('Průvodce').ingredient, find('Magický maják').ingredient, ingredientFate(find('Magický maják'))], [null, 'drahokam za 2 zl (nespotřebuje se)', '']);
});

test('preklepy zdrojov sa opravia a zoznam v talente ostane zoznamom', () => {
    assert.equal(sentence('Při opravě máš +1 k8\n- Můžeš předmět vyrobit s bonusem +2 Tvrá to 4x déle s postihem -2\n- Můžeš vybábět ocel.'), 'Při opravě máš +1 k8.\n- Můžeš předmět vyrobit s bonusem +2. Trvá to 4× déle s postihem −2.\n- Můžeš vyrábět ocel.');
    assert.equal(sentence('Umíš házet noži (např. nějakým nožem, viz. dýkař)'), 'Umíš házet noži (např. nějakým nožem, viz dýkař).');
});

test('dosah a trvanie kúziel majú jedno znenie a slůvko je krátka akcia', () => {
    const spells = Object.values(catalog.spells).flat();
    const find = (name) => spells.find(spell => spell.name === name);
    assert.deepEqual(spells.filter(spell => /^(?:směna|čtvrtden|den|týden)$|úroveň|15 minut|slůvko/.test(spell.duration)).map(spell => spell.name), []);
    assert.deepEqual(spells.filter(spell => /^paže|vzdálenost|zona/.test(spell.range)).map(spell => spell.name), []);
    assert.equal(find('Krvavá kletba').duration, 'jeden čtvrtden za každý stupeň síly');
    assert.deepEqual([find('Obnova těla a mysli').duration, isPowerWord(find('Obnova těla a mysli'))], ['okamžité', true]);
    // „kouzelné slůvko*“ je len možnosť za ďalší bod Vůle.
    assert.deepEqual([find('Okřídlený pád').duration, isPowerWord(find('Okřídlený pád'))], ['jedna směna', false]);
});

test('štatistika kociek: úspešnosť, najlepší hod a šťastie až od 60 kociek', () => {
    const roll = (successes, values, pushes = 0) => ({ kind: 'roll', successes, pushes, dice: values.map(value => ['base', 6, value]) });
    const small = diceStats([roll(2, [6, 6, 1]), roll(0, [2, 3], 1), { kind: 'note' }]);
    assert.deepEqual([small.rolls, small.hits, small.rate, small.pushes, small.best.successes, small.luck], [2, 1, 50, 1, 2, null]);
    assert.deepEqual(small.faces, [1, 1, 1, 0, 0, 2]);
    const fair = diceStats([roll(10, Array.from({ length: 60 }, (_, index) => (index % 6) + 1))]);
    assert.equal(fair.luck, 1);
    assert.deepEqual([diceStats().rolls, diceStats().best], [0, null]);
});

test('záloha: jedna postava, mapa postáv aj poškodený text', () => {
    assert.equal(readBackup('{"name":"Radka","attributes":{}}').characters.length, 1);
    assert.equal(readBackup('{"a":{"name":"Radka"},"b":{"name":"Borek"},"c":5}').characters.length, 2);
    assert.match(readBackup('{"name":').error, /poškozený/);
    assert.match(readBackup('{}').error, /žádná postava/);
    assert.match(readBackup('').error, /poškozený/);
});

test('každé kúzlo vie, do ktorej školy patrí, a Symbolismu pomáha samotné znamenie', () => {
    Object.entries(catalog.spells).forEach(([school, list]) => assert.deepEqual(list.filter(spell => spell.school !== school).map(spell => spell.name), []));
    const druid = makeChar({ talents: [talent('cesta_ledu', 1)] });
    const [cold, heart] = ['Mrazivá vlna', 'Ledové srdce'].map(name => catalog.spells.Led.find(spell => spell.name === name));
    assert.deepEqual([canLearnSpell(druid, cold), canLearnSpell(druid, heart).upcast, castPlan(druid, heart).extraSkulls], [{ ok: true, upcast: false }, true, 2]);
    assert.ok(catalog.spells.Symbolismus.every(spell => ingredientHelps(spell) && /Platí jednou/.test(ingredientFate(spell))));
    assert.match(catalog.spells.Led.find(spell => spell.name === 'Salva rampouchů').description, /ve střední vzdálenosti/);
});

test('Cesta ničení nie je ľadová mágia', () => {
    const learn = catalog.talents.profession.find(path => path.id === 'path_of_destruction' || path.name === 'Cesta ničení');
    assert.deepEqual([schoolForTalent(learn), schoolForTalent({ id: 'cesta_niceni', name: 'Cesta ničení' }), schoolForTalent({ id: 'path_of_justice', name: 'Cesta spravedlnosti' })], [null, null, null]);
    assert.deepEqual([schoolForTalent({ id: 'x', name: 'Cesta ledu' }), schoolForTalent({ id: 'path-of-ice', name: '' })], ['Led', 'Led']);
    assert.equal(talentUpgrade(makeChar({ experience: 30 }), learn).cost, 5);
    // V katalógu sú magické len cesty, ktoré majú svoju školu kúziel.
    assert.deepEqual([...new Set(catalog.talents.profession.map(schoolForTalent).filter(Boolean))].filter(school => !catalog.spells[school]?.length), []);
});

test('popiska pod číslom talentu sedí ku každému počtu', () => {
    const uses = [...catalog.talents.profession, ...ALL_TALENTS].flatMap(path => talentUses({ ...path, rank: 3 })).filter(action => action.type !== 'simple');
    uses.forEach(({ title, resultLabel }) => {
        const label = typeof resultLabel === 'function' ? resultLabel(3) : resultLabel;
        assert.ok(label && (typeof label === 'string' || label.length === 3), title);
        // Podstatné meno, ktoré sa s počtom mení, musí mať tri tvary.
        assert.ok(typeof label !== 'string' || !/^(bodů|společníků|osob|akcí|úspěchů|stříbrných|účinná)/.test(label), `${title}: ${label}`);
    });
    assert.deepEqual([1, 3, 5].map(count => unitFor(count, ['společník', 'společníci', 'společníků'])), ['společník', 'společníci', 'společníků']);
});
