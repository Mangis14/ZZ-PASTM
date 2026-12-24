import { lentTalentRank } from '../rules/effects.js';
import { effectiveWillpower, hasPsychicPower } from './kinModel.js';

// Půlelf (Duševní síla) – rozpoznání rodu i talentu sdílí utils/kin.
export const isHalfElf = hasPsychicPower;

// Průvodce hráče: první utracený bod vůle se půlelfovi počítá za dva (2 za tři…).
export const getEffectiveWillpower = (char, spent) => {
    const safeSpent = Math.max(0, Number(spent) || 0);
    return effectiveWillpower(safeSpent, hasPsychicPower(char));
};
/* Koľko Vůle treba zaplatiť, aby sa počítala za `cost`. */
export const willpowerCost = (char, cost) => (hasPsychicPower(char) ? Math.max(1, cost - 1) : cost);

const normalizeTalentId = (talentId) => String(talentId || '')
    .toLocaleLowerCase('cs-CZ')
    .replace(/[-\s]+/g, '_');

export const getTalentRank = (char, talentId) => {
    const normalizedId = normalizeTalentId(talentId);
    const talent = (Array.isArray(char?.talents) ? char.talents : [])
        .find(item => normalizeTalentId(item?.id) === normalizedId);
    return Math.max(0, Number(talent?.rank) || 0, lentTalentRank(char, id => normalizeTalentId(id) === normalizedId));
};

/* `resultLabel` je popiska pod číslom: jedna pre všetky počty, alebo tri tvary. */
const WILL = ['účinný bod vůle', 'účinné body vůle', 'účinných bodů vůle'];
const HEALED = ['bod vlastnosti', 'body vlastnosti', 'bodů vlastnosti'];
const TALENT_ACTIONS = {
    path_of_poison: [
        {
            id: 'poison-path-craft',
            minRank: 1,
            type: 'poison',
            title: 'Vytvořit jed z vůle',
            description: 'Za každý účinný bod vůle vytvoříš jed s účinností 3. Od druhé úrovně můžeš zvolit libovolný typ jedu.',
            resultLabel: 'účinnost jedu',
            resultMultiplier: 3
        }
    ],
    path_of_praise: [
        {
            id: 'praise-transfer',
            minRank: 3,
            type: 'effect',
            title: 'Předat vůli',
            description: 'Předá skutečně utracené body vůle společníkovi.',
            resultLabel: ['předaný bod vůle', 'předané body vůle', 'předaných bodů vůle'],
            useEffectiveWillpower: false
        }
    ],
    path_of_song: [
        {
            id: 'song-money',
            minRank: 2,
            type: 'money',
            title: 'Zpěv o peníze',
            description: 'Získáš stříbrňáky podle účinku utracené vůle.',
            resultLabel: ['stříbrný', 'stříbrné', 'stříbrných']
        },
        {
            id: 'song-damage',
            minRank: 3,
            type: 'effect',
            title: 'Trýznivá píseň',
            description: 'Způsobí zranění Síly, které lze rozdělit mezi nepřátele.',
            resultLabel: 'zranění Síly'
        }
    ],
    path_of_war_cry: [
        {
            id: 'war-cry-damage',
            minRank: 3,
            type: 'effect',
            title: 'Děsivý řev',
            description: 'Způsobí zranění Bystrosti nepřátelům.',
            resultLabel: 'zranění Bystrosti'
        }
    ],
    path_of_the_shield: [
        {
            id: 'shield-reduction',
            minRank: 3,
            type: 'effect',
            title: 'Zmírnit zranění po odražení',
            description: 'Sníží příchozí zranění po úspěšném odražení.',
            resultLabel: 'zranění méně'
        }
    ],
    path_of_the_companion: [
        {
            id: 'companion-heal',
            minRank: 2,
            type: 'heal',
            title: 'Pomoc společníka',
            description: 'Jsi vyřazený a zvíře ti pomůže vstát. Za každou Vůli bod vlastnosti, která klesla na nulu.',
            resultLabel: HEALED,
            requireBroken: true
        }
    ],
    path_of_the_beast: [
        {
            id: 'beast-heal',
            minRank: 2,
            type: 'heal',
            title: 'Pomoc šelmy',
            description: 'Jsi vyřazený a zvíře ti pomůže vstát. Za každou Vůli bod vlastnosti, která klesla na nulu.',
            resultLabel: HEALED,
            requireBroken: true
        }
    ],
    path_of_destruction: [
        {
            id: 'destruction-damage',
            minRank: 2,
            type: 'effect',
            title: 'Posílit ničení předmětu',
            description: 'Přidá bonusové poškození ničenému předmětu.',
            resultLabel: 'poškození předmětu navíc'
        }
    ],
    path_of_fate: [
        {
            id: 'fate-reduction',
            minRank: 2,
            type: 'effect',
            title: 'Zázračné vyhnutí',
            description: 'Sníží utržené zranění po hodu na zbroj.',
            resultLabel: 'zranění méně'
        },
        {
            id: 'fate-actions',
            minRank: 3,
            type: 'effect',
            title: 'Zpomalení času',
            description: 'Získáš bojové akce navíc v tomto kole.',
            resultLabel: ['akce navíc', 'akce navíc', 'akcí navíc'],
            maxSpent: 3
        }
    ],
    path_of_the_hound: [
        {
            id: 'hound-damage',
            minRank: 3,
            type: 'effect',
            title: 'Posílit útok psa',
            description: 'Pes zasáhl zblízka: každá Vůle přidá jeho ráně 1 zranění.',
            resultLabel: 'zranění navíc'
        }
    ],
    path_of_the_commander: [
        {
            id: 'commander-protection',
            minRank: 2,
            type: 'effect',
            title: 'Ochraň společníky',
            description: 'Strach zasáhl spojence na krátkou vzdálenost. Vůle za každého: zůstane vyřazený, ale bez kritického zranění. Další Vůle ho udrží na 1 bodu Bystrosti.',
            resultLabel: WILL
        }
    ],
    path_of_many_things: [
        {
            id: 'many-things-item',
            minRank: 1,
            type: 'item',
            title: 'Najít předmět',
            description: 'Vyber předmět, který odpovídá úrovni talentu a utracené vůli.',
            // Koľko smie najdrahší predmet stáť.
            resultLabel: rank => (rank >= 3 ? ['zlatý nejvýš', 'zlaté nejvýš', 'zlatých nejvýš'] : ['stříbrný nejvýš', 'stříbrné nejvýš', 'stříbrných nejvýš'])
        }
    ]
};

export const getTalentActions = (talent) => {
    if (!talent?.id) return [];
    const rank = Math.max(0, Number(talent.rank) || 0);
    return (TALENT_ACTIONS[normalizeTalentId(talent.id)] || []).filter(action => rank >= action.minRank);
};
