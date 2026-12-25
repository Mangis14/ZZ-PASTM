import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCharacter } from '../src/state/characterModel.js';

// Ukladanie sa skúša na náhrade prehliadača: pamäť, okno a časovače.
const memory = new Map();
let full = false;
Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => { if (full) throw new Error('QuotaExceededError'); memory.set(key, String(value)); },
        removeItem: (key) => memory.delete(key)
    }
});
globalThis.window = new EventTarget();
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 });

const state = await import('../src/state/characters.js');
const { getUi } = await import('../src/state/ui.js');
const { logEvent, readChronicle } = await import('../src/state/chronicle.js');

const stored = () => JSON.parse(memory.get('fl_characters') || '{}');
const will = (value, options) => state.updateChar(char => ({ ...char, willpower: value }), options);
const past = () => { mock.timers.tick(1000); };
const otherWindow = (saved) => {
    memory.set('fl_characters', JSON.stringify(saved));
    window.dispatchEvent(Object.assign(new Event('storage'), { key: 'fl_characters', newValue: memory.get('fl_characters') }));
};

state.loadCharacters();
state.followOtherWindows();
const radka = state.addCharacter({ id: 'radka', name: 'Radka' });
state.addCharacter({ id: 'borek', name: 'Borek' });
state.openCharacter(radka.id);

test('zmena sa zapíše po krátkej pauze a pri odchode hneď', () => {
    will(3);
    assert.equal(stored().radka.willpower, 0);
    mock.timers.tick(400);
    assert.equal(stored().radka.willpower, 3);
    will(4);
    state.flushSave();
    assert.equal(stored().radka.willpower, 4);
});

test('krok späť: rýchle ťukanie je jeden krok', () => {
    past();
    will(5, { merge: 'will' });
    will(6, { merge: 'will' });
    past();
    will(9, { merge: 'will' });
    assert.equal(state.undo().char.willpower, 6);
    assert.equal(state.getChar().willpower, 6);
    state.undo();
    assert.equal(state.getChar().willpower, 4);
    state.flushSave();
});

test('druhé okno: jeho zmenu prevezmeme a neprepíšeme', () => {
    const theirs = stored();
    theirs.radka.willpower = 8;
    theirs.borek.name = 'Borek Silný';
    otherWindow(theirs);
    assert.equal(state.getChar().willpower, 8);
    assert.equal(state.undo(), null);
    state.updateChar(char => ({ ...char, experience: 2 }));
    state.flushSave();
    assert.deepEqual([stored().radka.willpower, stored().radka.experience, stored().borek.name], [8, 2, 'Borek Silný']);
});

test('druhé okno: rozpísaná zmena má prednosť, ostatné postavy sa prevezmú', () => {
    will(1);
    const theirs = stored();
    theirs.borek.name = 'Borek';
    otherWindow(theirs);
    mock.timers.tick(400);
    assert.deepEqual([stored().radka.willpower, stored().borek.name], [1, 'Borek']);
});

test('druhé okno otvorenú postavu zmazalo: otvorí sa iná a tá zmazaná sa nevráti', () => {
    const theirs = stored();
    delete theirs.radka;
    otherWindow(theirs);
    assert.equal(state.getChar().id, 'borek');
    will(2);
    state.flushSave();
    assert.deepEqual(Object.keys(stored()), ['borek']);
});

test('zmazaná postava sa oneskoreným zápisom nevráti', () => {
    state.addCharacter({ id: 'docasna', name: 'Dočasná' });
    will(7);
    state.removeCharacter('docasna');
    past();
    assert.deepEqual([Object.keys(stored()), state.getChar().id], [['borek'], 'borek']);
});

test('kronika patrí postave a zapíše sa s ňou', () => {
    logEvent('note', 'Našli jsme studnu');
    state.flushSave();
    assert.equal(readChronicle('borek')[0].text, 'Našli jsme studnu');
    state.addCharacter({ id: 'nova', name: 'Nová' });
    assert.deepEqual(readChronicle('nova'), []);
    state.openCharacter('borek');
});

test('jedno ťuknutie je jeden krok späť, aj keď zmení postavu viackrát', () => {
    past();
    const before = state.getChar();
    state.updateChar(char => ({ ...char, willpower: 5 }), { label: 'Útok' });
    state.updateChar(char => ({ ...char, experience: 9 }), { label: 'Jed' });
    past();
    const step = state.undo();
    assert.equal(step.label, 'Útok');
    assert.deepEqual([state.getChar().willpower, state.getChar().experience], [before.willpower, before.experience]);
});

test('obnova celej zálohy: kronika je tá zo zálohy, stará zmizne', () => {
    logEvent('note', 'Zápis, ktorý v zálohe nie je');
    const backup = [{ id: 'borek', name: 'Borek', chronicle: [{ id: 'z1', kind: 'note', text: 'Ze zálohy', at: 1 }] }, { id: 'druha', name: 'Druhá' }];
    assert.equal(state.replaceAllCharacters(backup), 2);
    state.flushSave();
    past();
    assert.deepEqual(readChronicle('borek').map(({ text }) => text), ['Ze zálohy']);
    assert.deepEqual([Object.keys(stored()).sort(), readChronicle('nova')], [['borek', 'druha'], []]);
    state.openCharacter('borek');
});

test('stará záloha sa pri plnom úložisku nepodarí, denník sa aj tak otvorí', () => {
    const { warn } = console;
    console.warn = () => {};
    memory.set('fl_characters', JSON.stringify({ stara: { id: 'stara', name: 'Stará', willpower: 4 } }));
    memory.set('fl_last_char_id', 'stara');
    full = true;
    state.loadCharacters();
    full = false;
    console.warn = warn;
    assert.deepEqual([state.getChar().name, state.getChar().willpower, memory.has('fl_characters_backup_v1')], ['Stará', 4, false]);
    state.addCharacter({ id: 'borek', name: 'Borek' });
});

test('plné úložisko: hráč sa to dozvie a zmena ostane na obrazovke', () => {
    const { error } = console;
    console.error = () => {};
    full = true;
    will(10);
    state.flushSave();
    full = false;
    console.error = error;
    assert.equal(getUi().toast.type, 'error');
    assert.equal(state.getChar().willpower, 10);
});

test('zdvojený talent sa pri načítaní zlúči na vyšší stupeň', () => {
    const talents = [
        { id: 'kovar', name: 'Kovář', rank: 1 },
        { id: 'sermir', name: 'Šermíř', rank: 3 },
        { id: 'kovar', name: 'Kovář', rank: 2 },
        { name: 'Vlastní talent' }, { name: 'Druhý vlastní' }
    ];
    const loaded = normalizeCharacter({ id: 'x', name: 'Test', talents }).talents;
    assert.deepEqual(loaded.map(talent => [talent.name, talent.rank]), [['Kovář', 2], ['Šermíř', 3], ['Vlastní talent', undefined], ['Druhý vlastní', undefined]]);
});

test('talent s iným označením spoznáme podľa mena, vlastný necháme tak', () => {
    const talents = [
        { id: 'path_of_blood', name: 'Cesta krve', rank: 2 }, { id: 'custom-1', name: 'KOVAR', rank: 3 },
        { id: 'custom-2', name: 'Lamač okovů', rank: 1 }, { id: 'custom-3', name: '', rank: 1 }
    ];
    const loaded = normalizeCharacter({ id: 'x', name: 'Test', talents }).talents;
    assert.deepEqual(loaded.map(({ id, name, rank }) => [id, name, rank]), [
        ['cesta_krve', 'Cesta krve', 2], ['kovar', 'Kovář', 3], ['custom-2', 'Lamač okovů', 1], ['custom-3', '', 1]
    ]);
});
