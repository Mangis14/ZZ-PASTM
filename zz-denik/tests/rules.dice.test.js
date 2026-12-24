import test from 'node:test';
import assert from 'node:assert/strict';
import {
    addDieToRoll, canPush, createPool, isRerolledOnPush, pushConsequences, pushRoll, rollPool,
    rollResourceDie, skillDicePool, successChance, successesOnDie, summarizeRoll
} from '../src/rules/dice.js';

/* Náhoda na objednávku: 6 na k6 = 5.5/6 a pod. */
const sequence = (values, sides = 6) => {
    const queue = [...values];
    return () => ((queue.shift() ?? 1) - 0.5) / sides;
};
const roll = (dice) => ({ pool: createPool({}), pushes: 0, dice: dice.map(([kind, value, sides = 6], index) => ({ id: String(index), kind, sides, value })) });

test('artefaktová kocka má viac úspechov pri vyšších číslach', () => {
    assert.deepEqual([5, 6, 7, 8, 9, 10, 11, 12].map(value => successesOnDie('artifact', value)), [0, 1, 1, 2, 2, 3, 3, 4]);
    assert.equal(successesOnDie('base', 6), 1);
    assert.equal(successesOnDie('base', 5), 0);
});

test('postih pod nulu mení kocky dovednosti na záporné', () => {
    assert.deepEqual(skillDicePool(2, 1), { skill: 3, negative: 0 });
    assert.deepEqual(skillDicePool(1, -3), { skill: 0, negative: 2 });
});

test('záporná šestka ruší úspech', () => {
    const summary = summarizeRoll(roll([['base', 6], ['negative', 6], ['skill', 6]]));
    assert.equal(summary.successes, 1);
    assert.equal(summary.cancelled, 1);
    assert.equal(summarizeRoll(roll([['negative', 6]])).successes, 0);
});

test('pri zkoušení štěstí ostávajú úspechy a lebky vlastnosti i vybavenia', () => {
    assert.equal(isRerolledOnPush({ kind: 'base', value: 1 }), false);
    assert.equal(isRerolledOnPush({ kind: 'gear', value: 1 }), false);
    assert.equal(isRerolledOnPush({ kind: 'skill', value: 1 }), true);
    assert.equal(isRerolledOnPush({ kind: 'negative', value: 1 }), true);
    assert.equal(isRerolledOnPush({ kind: 'base', value: 6 }), false);
    assert.equal(isRerolledOnPush({ kind: 'artifact', value: 8, sides: 8 }), false);
});

test('následky sú až po zkoušení štěstí: zranenie vlastnosti, Vůle a výbava', () => {
    const first = roll([['base', 1], ['base', 3], ['gear', 1], ['skill', 1]]);
    assert.deepEqual(pushConsequences(first), { attributeDamage: 0, willpower: 0, gearDamage: 0 });
    const pushed = pushRoll(first, sequence([1, 2]));
    assert.deepEqual(pushConsequences(pushed), { attributeDamage: 2, willpower: 2, gearDamage: 1 });
    assert.equal(canPush(pushed), false);
    assert.equal(canPush(pushed, { maxPushes: 2 }), true);
});

test('hod dodrží poradie a počet kociek', () => {
    const result = rollPool({ base: 2, skill: 1, gear: 1, negative: 1, artifacts: [8, 12] }, () => 0.99);
    assert.deepEqual(result.dice.map(die => die.kind), ['base', 'base', 'skill', 'gear', 'negative', 'artifact', 'artifact']);
    assert.deepEqual(result.dice.map(die => die.value), [6, 6, 6, 6, 6, 8, 12]);
    assert.equal(addDieToRoll(result, 12, () => 0.99).dice.at(-1).value, 12);
});

test('šance sedia s tabuľkou v Příručke (str. 47)', () => {
    const table = [17, 31, 42, 52, 60, 67, 72, 77, 81, 84];
    table.forEach((percent, index) => {
        const dice = index + 1;
        assert.ok(Math.abs(successChance({ skill: dice }).first * 100 - percent) < 1, `${dice} kociek`);
    });
    // So zkoušením štěstí: tabuľka je zaokrúhlený stred medzi kockami vlastnosti
    // (lebka ostáva ležať) a dovednosti (hádže sa znova aj lebka).
    const pushed = [29, 50, 64, 74, 81, 87, 90, 93, 95, 96];
    pushed.forEach((percent, index) => {
        const lowest = successChance({ base: index + 1 }).pushed * 100;
        const highest = successChance({ skill: index + 1 }).pushed * 100;
        assert.ok(lowest - 1 <= percent && percent <= highest + 1, `push ${index + 1}: ${lowest.toFixed(1)}–${highest.toFixed(1)}`);
    });
});

test('kostka zdroje klesá pri 1–2, z k6 na nulu', () => {
    assert.deepEqual(rollResourceDie(8, () => 0), { sides: 8, value: 1, dropped: true, nextSides: 6 });
    assert.equal(rollResourceDie(6, () => 0.2).nextSides, 0);
    assert.equal(rollResourceDie(12, () => 0.9).dropped, false);
    assert.equal(rollResourceDie(0), null);
});
