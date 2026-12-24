import test from 'node:test';
import assert from 'node:assert/strict';
import {
    adjustSupply,
    clampCharacterResources,
    clampExperience,
    clampResource,
    clampWillpower,
    EXPERIENCE_MAX,
    gainResource,
    gainWillpower,
    supplyRoom,
    WILLPOWER_MAX
} from '../src/utils/resources.js';

test('zásoby majú strop na k12 a dno na nule', () => {
    assert.deepEqual([0, 'K6', 'K10', 'K12'].map(supplyRoom), [4, 3, 1, 0]);
    assert.deepEqual([adjustSupply('K12', 1), adjustSupply('K8', 9), adjustSupply('K6', -1), adjustSupply(0, -1)], ['K12', 'K12', 0, 0]);
});

test('limity zdrojov: Vůle 10, Zkušenosti 25', () => {
    assert.equal(WILLPOWER_MAX, 10);
    assert.equal(EXPERIENCE_MAX, 25);
});

test('clampWillpower drží hodnotu v rozsahu 0–10', () => {
    assert.equal(clampWillpower(5), 5);
    assert.equal(clampWillpower(10), 10);
    assert.equal(clampWillpower(11), 10);
    assert.equal(clampWillpower(14), 10);
    assert.equal(clampWillpower(-3), 0);
    assert.equal(clampWillpower(0), 0);
});

test('clampExperience drží hodnotu v rozsahu 0–25', () => {
    assert.equal(clampExperience(12), 12);
    assert.equal(clampExperience(25), 25);
    assert.equal(clampExperience(40), 25);
    assert.equal(clampExperience(-1), 0);
});

test('clampResource zvládne nečíselné a desatinné vstupy', () => {
    assert.equal(clampResource(undefined, 10), 0);
    assert.equal(clampResource(null, 10), 0);
    assert.equal(clampResource('', 10), 0);
    assert.equal(clampResource('abc', 10), 0);
    assert.equal(clampResource(NaN, 10), 0);
    assert.equal(clampResource(Infinity, 10), 0);
    assert.equal(clampResource('7', 10), 7);
    assert.equal(clampResource(3.9, 10), 3);
});

test('gainResource oreže zisk na strope a povie to', () => {
    assert.deepEqual(gainResource(5, 1, 10), { value: 6, gained: 1, capped: false });
    assert.deepEqual(gainResource(9, 3, 10), { value: 10, gained: 1, capped: true });
    assert.deepEqual(gainResource(10, 1, 10), { value: 10, gained: 0, capped: true });
    assert.deepEqual(gainResource(0, 0, 10), { value: 0, gained: 0, capped: false });
    // Hodnota nad stropom (stará postava) sa najprv oreže, zisk je potom 0.
    assert.deepEqual(gainResource(14, 1, 10), { value: 10, gained: 0, capped: true });
});

test('gainWillpower pripočíta predvolene 1 bod a rešpektuje strop', () => {
    assert.deepEqual(gainWillpower(4), { value: 5, gained: 1, capped: false });
    assert.deepEqual(gainWillpower(10), { value: 10, gained: 0, capped: true });
    assert.deepEqual(gainWillpower(undefined), { value: 1, gained: 1, capped: false });
});

test('clampCharacterResources oreže uložené a importované hodnoty', () => {
    const imported = { name: 'Test', willpower: 14, experience: 40, money: { gold: 1 } };
    const result = clampCharacterResources(imported);
    assert.equal(result.willpower, 10);
    assert.equal(result.experience, 25);
    assert.equal(result.name, 'Test');
    assert.deepEqual(result.money, { gold: 1 });
    // Pôvodný objekt sa nemení.
    assert.equal(imported.willpower, 14);
});

test('clampCharacterResources opraví záporné a chýbajúce hodnoty na 0', () => {
    assert.deepEqual(clampCharacterResources({ willpower: -2 }), { willpower: 0, experience: 0 });
    assert.deepEqual(clampCharacterResources({ willpower: '6', experience: '3' }), { willpower: 6, experience: 3 });
    assert.equal(clampCharacterResources(null), null);
});
