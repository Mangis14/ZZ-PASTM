/* Príprava hodu („draft“): jedno miesto, kde sa zloží vlastnosť, dovednosť,
   talenty, výbava, rod, obtiažnosť a okolnosti. Obrazovka hodu potom len
   prepína modifikátory; čísla počíta `resolveDraft`. */
import { ATTRIBUTE_BY_ID, SKILLS, getAttribute } from './attributes.js';
import { SOURCE } from './sources.js';
import { createPool, poolSize, skillDicePool, successChance } from './dice.js';
import { talentModifiers, toRoman } from './talentBonuses.js';
import { talentNotes } from './talentNotes.js';
import { ACTIVITIES, effectOf, parseToolPenalty, toolsFor } from './tools.js';
import { effectModifiers } from './effects.js';
import { kinModifiers } from './kinRules.js';
import { homeModifiers, homeTools } from './stronghold.js';
import { mountName, ridingMount } from './mounts.js';
import { strengthLimit, weaponDamage, weaponDice, weaponTraits, UNARMED, critTableFor } from './weapons.js';
import {
    ACTION_BY_ID, ARMOR_TWICE, attackModifiers, dodgeModifiers, fleeModifiers, hinderGear, manipulationModifiers,
    parryModifiers, rangeIdFromLabel, sneakModifiers, SNEAK_RANGES
} from './combat.js';
import { artifactDie, gearSkillModifiers, isEmptyItem, parseModifiers, ARMOR_SLOTS } from '../utils/gear.js';
import { parseGearValue } from '../utils/items.js';
import { getTalentRank } from '../utils/talents.js';

export const DIFFICULTIES = [
    { value: 3, label: 'Triviální' },
    { value: 2, label: 'Jednoduché' },
    { value: 1, label: 'Snadné' },
    { value: 0, label: 'Běžné' },
    { value: -1, label: 'Náročné' },
    { value: -2, label: 'Těžké' },
    { value: -3, label: 'Úděsné' }
];

/* Čo má postava na sebe, v ruke a z vlastnej dielne aj v batohu: „Mrštnost −1“,
   „Manipulace +1“. Zbroj zabalená v batohu nič nerobí. */
const armorModifiers = (char, skill) => (
    [
        ...ARMOR_SLOTS.map(slot => [slot, char?.[slot]]),
        ...(char?.weapons || []).map((item, index) => [`weapon-${index}`, item]),
        ...(char?.inventory || []).filter(item => item?.kind === 'gear').map((item, index) => [`pack-${index}`, item])
    ].flatMap(([id, item]) => {
        if (isEmptyItem(item)) return [];
        return parseModifiers(item.properties)
            .filter(modifier => modifier.skill === skill)
            .map(modifier => ({
                id: `armor-${id}`, label: item.name, hint: 'vlastnost výstroje', source: SOURCE.gear, value: modifier.value, die: 0, on: true
            }));
    })
);

const clothingModifiers = (char, skill, describe) => (
    (char?.inventory || []).flatMap((item, index) => {
        if (isEmptyItem(item)) return [];
        const penalty = parseToolPenalty(item.properties) || parseToolPenalty(item.notes) || parseToolPenalty(describe(item));
        if (!penalty || penalty.skill !== skill) return [];
        return [{ id: `cloth-${index}`, label: item.name, hint: 'oblečení', source: SOURCE.gear, value: -penalty.penalty, die: 0, on: false }];
    })
);

const criticalModifiers = (char, skill, attribute) => (
    (char?.criticalInjuries || []).flatMap((injury, index) => (
        (injury?.modifiers || [])
            .filter(modifier => modifier.skill === skill || modifier.attribute === attribute)
            .map(modifier => ({
                id: `crit-${index}-${modifier.skill || modifier.attribute}`,
                label: injury.injury || injury.description || 'Kritické zranění',
                hint: 'kritické zranění',
                source: SOURCE.handbook,
                value: modifier.value,
                die: 0,
                on: true
            }))
    ))
);

const SITUATIONS = {
    move: fleeModifiers,
    stealth: sneakModifiers,
    manipulation: manipulationModifiers
};

const gearFromTools = (char, skill, activity, describe) => {
    // Ku konkrétnej činnosti nepatrí nástroj na inú: deka pri pochode nepomôže.
    const tools = toolsFor(char, { skill, activity }, describe).filter(tool => !activity || !tool.activity || tool.activity === activity);
    const home = homeTools(char, { skill, activity });
    // Z nástrojov na rovnaký účel pomáha jeden – predvybraný je najsilnejší, ktorý sedí.
    const best = tools.filter(tool => tool.matches && tool.activity).sort((a, b) => b.dice - a.dice)[0]
        || tools.filter(tool => tool.matches).sort((a, b) => b.dice - a.dice)[0];
    const atHome = home[0] && !(best?.dice > home[0].dice);
    return [
        ...home.map((item, index) => ({ ...item, on: atHome && index === 0, exclusive: 'tool' })),
        ...tools.map(tool => ({
            id: `tool-${tool.index}`,
            label: tool.item.name,
            hint: tool.when || (tool.activity ? `platí pro: ${ACTIVITIES[tool.activity]?.label.toLocaleLowerCase('cs')}` : 'vybavení'),
            dice: tool.dice,
            on: tool === best && !atHome,
            exclusive: 'tool',
            target: { slot: 'inventory', index: tool.index, itemId: tool.item.id, base: tool.maxDice }
        }))
    ];
};

/* Pomôcky, na ktoré sa kritické/rodové pravidlá pýtajú zvlášť. */
const kinOptions = (char, skill) => {
    const options = [];
    if (getTalentRank(char, 'nocni_tvor') > 0 && skill === 'stealth') {
        options.push({ id: 'kin-night', label: 'Noční tvor', hint: 've tmě: 1 Vůle = 1 úspěch i po hodu', source: SOURCE.handbook });
    }
    return options;
};

/* Vrhač II dohodí aj vrhacou zbraňou a prakom na dlhú vzdialenosť. */
const maxRangeOf = (char, weapon, traits) => {
    const range = rangeIdFromLabel(weapon?.range);
    const thrower = ((traits.thrown && !traits.spearThrown) || traits.sling) && getTalentRank(char, 'vrhac') >= 2;
    return thrower && ['arm', 'near', 'short'].includes(range) ? 'long' : range;
};

/* V sedle hádžeš vlastnosťou zvieraťa a štěstí vyčerpáva jeho, nie teba (str. 58). */
const beastFor = (char, activity) => {
    const stat = ACTIVITIES[activity]?.mount;
    const index = stat ? ridingMount(char) : -1;
    if (index < 0) return null;
    const mount = char.mounts[index];
    return { index, stat, name: mountName(mount), value: Math.max(0, Number(mount[stat]) || 0), label: `${ATTRIBUTE_BY_ID[stat].name} – ${mountName(mount)}` };
};

/* Zloží prípravu hodu. `quarry` = strela na zver pri love: bez vzdialenosti,
   Míření a zranenia, ťažkosť dáva zviera (str. 153).
   request: { kind, skill, attribute, activity, weaponIndex, weapon, source, attack,
              range, action, title, description, difficulty, help, modifiers, gear,
              artifacts, base, canPush, onResolve, notes, paidNotes }
   Modifikátor s `paid` a `paidNotes` sú zaplatené Vůlí na jediný hod. */
export const createDraft = (char, request = {}, { describe = effectOf, round = {} } = {}) => {
    const kind = request.kind || 'skill';
    const weapon = kind === 'attack' || (kind === 'parry' && request.source !== 'shield')
        ? request.weapon || (request.weaponIndex === undefined || request.weaponIndex === null ? UNARMED : char?.weapons?.[request.weaponIndex]) || UNARMED
        : null;
    const actionId = request.action || request.attack || null;
    const hinder = kind === 'skill' && ['disarm', 'shove'].includes(actionId) ? hinderGear(char, actionId) : [];
    const traits = hinder[0]?.traits || weaponTraits(weapon);

    const skill = request.skill
        || (kind === 'attack' ? (traits.ranged ? 'marksmanship' : 'melee')
            : kind === 'parry' ? 'melee'
                : kind === 'dodge' ? 'move'
                    : null);
    const beast = beastFor(char, request.activity);
    const attribute = beast ? null : request.attribute || SKILLS[skill]?.attribute || null;
    const limit = kind === 'attack' && !beast ? strengthLimit(char, weapon) : null;
    const attributeValue = attribute ? Math.min(getAttribute(char, attribute).current, limit?.base ?? Infinity) : 0;
    const skillLevel = request.level !== undefined
        ? Math.trunc(Number(request.level) || 0)
        : skill ? Math.min(Math.max(0, Number(char?.skills?.[skill]) || 0), limit?.level ?? Infinity) : 0;
    const range = request.range || (traits.ranged ? 'near' : 'arm');

    const ctx = { kind, skill, activity: request.activity || null, traits, source: request.source || 'weapon', action: actionId, char };

    const modifiers = [
        ...armorModifiers(char, skill),
        ...kinModifiers(char, { skill }),
        ...criticalModifiers(char, skill, attribute),
        ...talentModifiers(char, ctx, ACTIVITIES),
        ...effectModifiers(char, { kind, skill, attribute, activity: request.activity }),
        ...(kind === 'attack' && !request.quarry ? attackModifiers(char, { traits, action: actionId, range, round }) : []),
        ...(kind === 'parry' ? parryModifiers(char, { source: request.source || 'weapon', traits, attack: request.attack }) : []),
        ...(kind === 'dodge' ? dodgeModifiers(char, { attack: request.attack }) : []),
        ...(kind === 'skill' && SITUATIONS[skill] && !request.activity ? SITUATIONS[skill](request.range) : []),
        ...clothingModifiers(char, skill, describe),
        ...homeModifiers(char, skill),
        ...(limit?.active ? [{ id: 'war-bow', label: 'Tuhý luk', hint: 'Obratnost nejvýš jako Síla, Střelba jako Svaly', badge: '≤', value: 0, die: 0, on: true, locked: true, source: SOURCE.homebrew }] : []),
        ...(request.modifiers || []).map((modifier, index) => ({
            id: modifier.id || `extra-${index}`, value: 0, die: 0, on: true, source: SOURCE.manual, ...modifier
        }))
    ];

    const gear = [];
    if (weapon && !weapon.unarmed) {
        gear.push({
            id: 'weapon',
            label: weapon.name || 'Zbraň',
            hint: 'bonus zbraně',
            dice: weaponDice(weapon),
            die: artifactDie(weapon),
            on: true,
            locked: true,
            target: request.weaponIndex === undefined || request.weaponIndex === null ? request.gearTarget || null : { slot: 'weapons', index: request.weaponIndex }
        });
    }
    if (kind === 'parry' && request.source === 'shield') {
        gear.push({
            id: 'shield',
            label: char?.shield?.name || 'Štít',
            hint: 'štít při odražení',
            dice: Math.max(0, parseGearValue(char?.shield?.rating) ?? 0),
            die: artifactDie(char?.shield),
            on: true,
            locked: true,
            target: { slot: 'shield' }
        });
    }
    gear.push(...hinder);
    if (kind === 'skill' && skill && !request.noTools) gear.push(...gearFromTools(char, skill, request.activity, describe));
    (request.gear || []).forEach((item, index) => gear.push({ id: `gear-${index}`, on: true, ...item }));

    const action = actionId ? ACTION_BY_ID[actionId] : null;
    return {
        kind,
        title: request.title || action?.name || ACTIVITIES[request.activity]?.label || SKILLS[skill]?.name || ATTRIBUTE_BY_ID[attribute]?.name || 'Hod',
        description: request.description || action?.text || (skill ? SKILLS[skill]?.hint : '') || '',
        attribute,
        skill,
        activity: request.activity || null,
        beast,
        quarry: Boolean(request.quarry),
        base: request.base !== undefined && request.base !== null ? Math.max(0, Number(request.base) || 0) : beast ? beast.value : attributeValue,
        skillLevel,
        difficulty: Math.max(-3, Math.min(3, Number(request.difficulty) || 0)),
        help: Math.max(0, Math.min(3, Number(request.help) || 0)),
        manual: { base: 0, skill: 0, gear: 0 },
        artifacts: [...(request.artifacts || [])],
        modifiers,
        gear,
        range: !request.quarry && ((kind === 'attack' && traits.ranged) || request.range) ? range : null,
        ranges: kind === 'skill' ? SNEAK_RANGES : null,
        maxRange: kind === 'attack' && traits.ranged && !request.quarry ? maxRangeOf(char, weapon, traits) : null,
        weaponIndex: request.weaponIndex ?? null,
        weapon: weapon ? { name: weapon.name, damage: weaponDamage(weapon), traits } : null,
        critTable: weapon ? critTableFor(weapon, request.attack || actionId) : null,
        action: actionId,
        source: request.source || null,
        options: kinOptions(char, skill),
        canPush: request.canPush !== false,
        needed: Math.max(1, Number(request.needed) || 1),
        resolveLabel: request.resolveLabel || null,
        notes: [
            ...(request.paidNotes || []), ...(request.notes || []),
            ...(kind === 'attack' && !request.quarry && /zbroj[^,.]*dvojnásob/i.test(weapon?.properties || '') ? [ARMOR_TWICE] : []),
            ...(request.quarry ? [] : talentNotes(char, ctx))
        ],
        meta: request.meta || null
    };
};

/* Ten istý hod ešte raz: čo bolo zaplatené na ten prvý, už neplatí. */
export const withoutPaid = (request) => ({ ...request, paidNotes: [], modifiers: (request.modifiers || []).filter(modifier => !modifier.paid) });

/* Prepne modifikátor; z tých, čo majú rovnaké `exclusive`, platí len jeden. */
export const toggleModifier = (draft, id) => {
    const target = draft.modifiers.find(modifier => modifier.id === id);
    if (!target || target.locked) return draft;
    const next = !target.on;
    return {
        ...draft,
        modifiers: draft.modifiers.map(modifier => {
            if (modifier.id === id) return { ...modifier, on: next };
            if (next && target.exclusive && modifier.exclusive === target.exclusive) return { ...modifier, on: false };
            return modifier;
        })
    };
};

export const toggleGear = (draft, id) => {
    const target = draft.gear.find(item => item.id === id);
    if (!target || target.locked) return draft;
    const next = !target.on;
    return {
        ...draft,
        gear: draft.gear.map(item => {
            if (item.id === id) return { ...item, on: next };
            if (next && target.exclusive && item.exclusive === target.exclusive) return { ...item, on: false };
            return item;
        })
    };
};

/* Výsledná hŕstka kociek + rozpis „odkiaľ sa berú“. */
export const resolveDraft = (draft) => {
    const active = draft.modifiers.filter(modifier => modifier.on);
    const modifierSum = active.reduce((sum, modifier) => sum + (Number(modifier.value) || 0), 0)
        + draft.difficulty + draft.help + (Number(draft.manual?.skill) || 0);
    const { skill, negative } = skillDicePool(draft.skillLevel, modifierSum);
    const gearItems = draft.gear.filter(item => item.on && (item.dice > 0 || item.die));
    const gear = gearItems.reduce((sum, item) => sum + item.dice, 0) + (Number(draft.manual?.gear) || 0);
    const pool = createPool({
        base: draft.base + (Number(draft.manual?.base) || 0),
        skill,
        negative,
        gear,
        artifacts: [...draft.artifacts, ...[...active, ...gearItems].filter(item => item.die).map(item => item.die)]
    });
    const damageBonus = active.reduce((sum, modifier) => sum + (Number(modifier.damage) || 0), 0);
    return { pool, modifierSum, gearItems, active, damageBonus, chance: successChance(pool, draft.needed) };
};

/* Koľko kociek pripraví ťuknutie na hod. Záporné kocky úspechy berú, preto ich
   prehľady odčítajú (`power`); `thrown` je počet kociek, čo naozaj padne. */
export const poolOf = (char, request, options) => {
    const { pool, modifierSum } = resolveDraft(createDraft(char, request, options));
    const thrown = poolSize(pool);
    return { thrown, power: Math.max(0, thrown - 2 * pool.negative), worse: modifierSum < 0 };
};

export { toRoman, gearSkillModifiers };
