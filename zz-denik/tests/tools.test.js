import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, resolveDraft } from '../src/rules/draft.js';
import { learnEffects, parseToolBonus, parseToolPenalty } from '../src/rules/tools.js';
import { catalog, gear, makeChar } from './helpers.js';

learnEffects(catalog.allItems);
const tools = (inventory, request) => createDraft(makeChar({ inventory: inventory.map(name => gear(name)) }), { kind: 'skill', ...request }).gear;
const chosen = (inventory, request) => tools(inventory, request).filter(item => item.on).map(item => item.label);

test('každý „Bonus vybavení“ z ceníka patrí k nejakej dovednosti', () => {
    const texts = catalog.allItems.map(item => item.Účinek || '').filter(text => /Bonus vybavení/.test(text));
    assert.ok(texts.length > 15);
    assert.deepEqual(texts.filter(text => !parseToolBonus(text)), []);
});

test('názov dovednosti sa nájde aj vyskloňovaný', () => {
    assert.equal(parseToolBonus('Bonus vybavení +2 na Manipulaci.').skill, 'manipulation');
    assert.equal(parseToolBonus('Bonus vybavení +1 na Střelbu.').skill, 'marksmanship');
    assert.equal(parseToolBonus('Bonus vybavení +1 na Zlodějinu.').skill, 'sleightOfHand');
    assert.equal(parseToolBonus('Bonus vybavení +1 na Empatii.').skill, 'insight');
    assert.deepEqual(parseToolPenalty('Postih –2 na Manipulaci.'), { penalty: 2, skill: 'manipulation' });
});

test('pěkné oblečení pomôže pri Manipulaci, surovina ani lektvar v batohu nie', () => {
    assert.deepEqual(chosen(['Pěkné oblečení'], { skill: 'manipulation' }), ['Pěkné oblečení']);
    assert.deepEqual(tools(['Stříbro', 'Zlato', 'Lektvar nelhářů'], { skill: 'manipulation' }), []);
    assert.deepEqual(tools(['Dřevěné uhlí'], { skill: 'crafting' }), []);
});

test('nástroj na inú činnosť sa nepletie do hodu', () => {
    assert.deepEqual(chosen(['Deka'], { skill: 'endurance', activity: 'cold' }), ['Deka']);
    assert.deepEqual(tools(['Deka'], { skill: 'endurance', activity: 'encumbered' }), []);
    // Bez vybranej činnosti sa ponúkne, ale nezapne.
    assert.deepEqual(tools(['Deka'], { skill: 'endurance' }).map(item => [item.on, item.hint]), [[false, 'platí pro: odolat podchlazení']]);
});

test('dalekohled platí len na diaľku, zapne si ho hráč', () => {
    const [glass] = tools(['Dalekohled'], { skill: 'scouting' });
    assert.deepEqual([glass.on, glass.hint, glass.dice], [false, 'na dlouhou vzdálenost', 2]);
});

test('počet kociek ráta aj s obvazmi', () => {
    const char = makeChar({ inventory: [gear('Obvazy')] });
    const plain = resolveDraft(createDraft(makeChar(), { kind: 'skill', skill: 'healing' })).pool;
    const ready = resolveDraft(createDraft(char, { kind: 'skill', skill: 'healing' })).pool;
    assert.equal(ready.gear, plain.gear + 1);
});
