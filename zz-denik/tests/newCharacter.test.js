import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRIBUTE_IDS, SKILL_IDS } from '../src/rules/attributes.js';
import { AGE_GROUPS, ageGroupsFor, attributeLimit, KINS, MIN_ATTRIBUTE, PROFESSIONS, skillLimit } from '../src/data/creation.js';
import { BEGINNINGS, NAMES, PRIDES, SECRETS } from '../src/data/beginnings.js';
import { MAGIC_TALENTS } from '../src/data/magic_talents.js';
import {
    attributePointsLeft, buildCharacter, canDeepenPath, chooseAge, chooseKin, chooseProfession, createNewCharacterDraft,
    generalTalentCount, isMagic, missingIn, pathsFor, skillPointsLeft, spellSlots, stepsFor, suggested
} from '../src/rules/newCharacter.js';
import { createDefaultCharacter } from '../src/state/characterModel.js';
import { isEmptyItem } from '../src/utils/gear.js';
import { catalog, goods } from './helpers.js';

const start = (kin, profession, ageGroup) => chooseAge(chooseProfession(chooseKin(createNewCharacterDraft(), kin), profession), ageGroup);
const everyone = KINS.flatMap(kin => PROFESSIONS.flatMap(profession => ageGroupsFor(kin.id).map(age => [kin.id, profession.id, age.id])));

test('tabuľka veku podľa domácich pravidiel', () => {
    assert.deepEqual(AGE_GROUPS.map(({ id, attributes, skills, talents }) => [id, attributes, skills, talents]), [
        ['Mladá', 15, 10, 1], ['Dospělá', 14, 14, 2], ['Stará', 13, 18, 3]
    ]);
});

test('návrh na jedno ťuknutie minie presne všetky body a drží limity', () => {
    everyone.forEach(([kin, profession, age]) => {
        const who = `${kin} ${profession} ${age}`;
        const draft = suggested(suggested(start(kin, profession, age), 'attributes'), 'skills');
        assert.equal(attributePointsLeft(draft), 0, `${who}: vlastnosti`);
        assert.equal(skillPointsLeft(draft), 0, `${who}: dovednosti`);
        ATTRIBUTE_IDS.forEach(id => assert.ok(draft.attributes[id] >= MIN_ATTRIBUTE && draft.attributes[id] <= attributeLimit(id, kin, profession), `${who}: ${id}`));
        SKILL_IDS.forEach(id => assert.ok(draft.skills[id] <= skillLimit(id, profession), `${who}: ${id}`));
        assert.deepEqual([missingIn(draft, 'who'), missingIn(draft, 'attributes'), missingIn(draft, 'skills')], ['', '', '']);
    });
});

test('zmena rodu či povolania zreže, čo už nie je dovolené', () => {
    let draft = start('Trpaslík', 'Válečník', 'Dospělá');
    draft = { ...draft, attributes: { ...draft.attributes, strength: 6 }, skills: { ...draft.skills, melee: 3 }, path: 'path-of-the-blade' };
    assert.equal(chooseKin(draft, 'Elf').attributes.strength, 5);
    const bard = chooseProfession(draft, 'Bard');
    assert.deepEqual([bard.attributes.strength, bard.skills.melee, bard.path], [5, 1, null]);
    assert.equal(chooseProfession(draft, 'Válečník'), draft);
    assert.equal(chooseKin({ ...draft, ageGroup: 'Mladá' }, 'Elf').ageGroup, 'Dospělá');
});

test('druhý stupeň cesty stojí jeden obecný talent a mladí naň nemajú', () => {
    const adult = { ...start('Člověk', 'Válečník', 'Dospělá'), pathRank: 2 };
    assert.equal(generalTalentCount(adult), 1);
    assert.equal(chooseAge(adult, 'Mladá').pathRank, 1);
    assert.equal(canDeepenPath(start('Člověk', 'Kouzelník', 'Stará')), false);
    assert.equal(chooseAge({ ...start('Člověk', 'Bard', 'Stará'), general: ['a', 'b', 'c'] }, 'Mladá').general.length, 1);
});

test('každé povolanie má tri a viac ciest a krok kúziel len mágovia', () => {
    PROFESSIONS.forEach(({ id, magic }) => {
        const draft = start('Člověk', id, 'Dospělá');
        assert.ok(pathsFor(draft, catalog.talents.profession).length >= 3, id);
        assert.equal(stepsFor(draft).some(step => step.id === 'spells'), Boolean(magic), id);
        assert.equal(isMagic(draft), Boolean(magic), id);
        assert.ok(PRIDES[id].length && SECRETS[id].length, id);
    });
    KINS.forEach(({ id }) => assert.ok(NAMES[id].length > 5, id));
});

test('začínajúci mág: škola I, obecná I a nepovinne stupeň vyššie', () => {
    MAGIC_TALENTS.forEach(({ id, profession, school }) => {
        const slots = spellSlots({ ...start('Člověk', profession, 'Dospělá'), path: id });
        assert.deepEqual(slots.map(slot => slot.rank), [1, 1, 2], id);
        slots.forEach(slot => assert.ok(catalog.spells[slot.school].some(spell => Number(spell.rank) === slot.rank), `${school}: ${slot.title}`));
    });
});

test('každá začiatočná vec je v Zboží a po dokončení je na svojom mieste', () => {
    Object.entries(BEGINNINGS).forEach(([profession, { choices, supplies }]) => {
        choices.forEach(choice => choice.options.forEach(name => assert.ok(goods(name), `${profession}: ${name}`)));
        let draft = suggested(suggested(start('Člověk', profession, 'Dospělá'), 'attributes'), 'skills');
        const path = pathsFor(draft, catalog.talents.profession)[0];
        draft = { ...draft, name: ' Radka ', path: path.id, general: catalog.talents.general.slice(0, 2).map(talent => talent.id), free: ['Pochodně', 'Provaz, konopný (10 metrů)'].filter(goods), silver: 7 };
        if (isMagic(draft)) draft.spells = Object.fromEntries(spellSlots(draft).map(slot => [slot.id, catalog.spells[slot.school].find(spell => Number(spell.rank) === slot.rank).id]));
        const char = buildCharacter(draft, createDefaultCharacter(), { talents: catalog.talents, spells: catalog.spells, items: catalog.allItems });
        assert.equal(char.name, 'Radka');
        assert.equal(char.money.silver, 7);
        assert.equal(char.reputation, 1);
        assert.deepEqual(char.talents.map(talent => talent.rank), [1, 1, 1]);
        assert.ok(char.talents.every(talent => talent.name && talent.description), profession);
        assert.equal(char.consumables.food, `K${supplies.food}`);
        const worn = [...char.weapons, char.armor, char.helmet, char.shield, ...char.inventory].filter(item => !isEmptyItem(item));
        assert.ok(worn.length >= choices.length, `${profession}: ${worn.length}`);
        assert.equal(char.spells.length, isMagic(draft) ? 3 : 0, profession);
        assert.equal(char.mounts.length, profession === 'Jezdec' ? 1 : 0);
    });
});

test('sprievodca povie, čo na strane chýba', () => {
    const empty = createNewCharacterDraft();
    assert.equal(missingIn(empty, 'who'), 'Vyber rod');
    assert.equal(missingIn({ ...empty, kin: 'Elf' }, 'who'), 'Vyber povolání');
    assert.equal(missingIn(empty, 'attributes'), 'Zbývá 6');
    const thief = start('Skřet', 'Zloděj', 'Dospělá');
    assert.equal(missingIn(thief, 'talents'), 'Vyber cestu');
    assert.equal(missingIn({ ...thief, path: 'x', general: ['a'] }, 'talents'), 'Vyber ještě 1');
    assert.equal(missingIn({ ...thief, free: ['a', 'b'] }, 'gear'), 'Hoď na stříbro');
    assert.equal(missingIn({ ...thief, name: '  ' }, 'story'), 'Chybí jméno');
});
