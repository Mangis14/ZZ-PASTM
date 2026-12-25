/* Strana 1: rod, povolanie, vek a meno. */
import React from 'react';
import { AGE_BY_ID, ageGroupsFor, KIN_BY_ID, KINS, PROFESSION_BY_ID, PROFESSIONS } from '../../data/creation.js';
import { NAMES } from '../../data/beginnings.js';
import { KIN_TALENT_BY_KIN } from '../../data/kin_talents.js';
import { ATTRIBUTE_BY_ID, SKILLS } from '../../rules/attributes.js';
import { chooseAge, chooseKin, chooseProfession } from '../../rules/newCharacter.js';
import { KinPortrait } from '../../ui/KinPortrait.jsx';
import RuleText from '../../ui/RuleText.jsx';
import { PROFESSION_ICON, PROFESSION_TONE } from '../../ui/Sigil.jsx';
import { Field, Hint, IconButton, Segmented, cx } from '../../ui/kit.jsx';
import { Dice5 } from '../../ui/icons.jsx';
import { Label, pick, Tile } from './parts.jsx';

const WhoStep = ({ draft, change }) => {
    const kin = KIN_BY_ID[draft.kin];
    const profession = PROFESSION_BY_ID[draft.profession];
    const talent = KIN_TALENT_BY_KIN[draft.kin];
    const range = kin?.ages[draft.ageGroup];
    const age = AGE_BY_ID[draft.ageGroup];
    return (
        <>
            <Label>Rod</Label>
            <div role="radiogroup" aria-label="Rod" className="grid grid-cols-4 gap-1.5">
                {KINS.map(item => (
                    <Tile key={item.id} active={draft.kin === item.id} onClick={() => change(state => chooseKin(state, item.id))} className="flex flex-col items-center px-0.5 pb-1.5 pt-1">
                        <KinPortrait kin={item.id} size={66} className="max-w-full" />
                        <b className="text-[14.5px] leading-tight">{item.id}</b>
                    </Tile>
                ))}
            </div>
            {kin && (
                <div key={kin.id} className="mt-2 animate-ink-in text-[15.5px] leading-snug">
                    <p className="prose-book text-[17px]">{kin.text}</p>
                    <p className="mt-1"><b className="text-fl-primary">{ATTRIBUTE_BY_ID[kin.key].name} až {profession?.key === kin.key ? 6 : 5}.</b> {talent && <><b>{talent.name}:</b> <RuleText>{talent.ranks[0].description}</RuleText></>}{kin.small && ' Malá postava: Plížení +1, velké zbraně ti nesedí.'}</p>
                </div>
            )}

            <Label>Povolání</Label>
            <div role="radiogroup" aria-label="Povolání" className="grid grid-cols-3 gap-1.5 min-[430px]:grid-cols-4">
                {PROFESSIONS.map(item => {
                    const Icon = PROFESSION_ICON[item.id];
                    const active = draft.profession === item.id;
                    return (
                        <Tile key={item.id} active={active} onClick={() => change(state => chooseProfession(state, item.id))} className="flex min-h-[74px] flex-col items-center justify-center gap-1.5 px-1 py-2">
                            <Icon size={29} style={active ? undefined : { color: PROFESSION_TONE[item.id] }} className={active ? '' : 'dark:brightness-[1.7]'} />
                            <b className="text-[14.5px] leading-none">{item.id}</b>
                        </Tile>
                    );
                })}
            </div>
            {profession && (
                <div key={profession.id} className="mt-2 animate-ink-in text-[15.5px] leading-snug">
                    <p className="prose-book text-[17px]">{profession.text}</p>
                    <p className="mt-1"><b className="text-fl-primary">{ATTRIBUTE_BY_ID[profession.key].name}</b> je klíčová. Nejvíc umí {profession.skills.map(id => SKILLS[id].name.toLocaleLowerCase('cs')).join(', ')}.</p>
                </div>
            )}

            {kin && (
                <>
                    <Label>Věk</Label>
                    <Segmented label="Věková skupina" value={draft.ageGroup} options={ageGroupsFor(kin.id).map(group => ({ id: group.id, label: group.id }))} onChange={value => change(state => chooseAge(state, value))} />
                    <div className="mt-2 flex items-end gap-4">
                        <Field className="w-[7.2rem] shrink-0" label="Kolik je ti let" value={draft.age} inputMode="numeric" placeholder={`${range[0]}–${range[1]}`} onChange={value => change({ age: value.replace(/\D/g, '').slice(0, 4) })} />
                        <Hint className="pb-1.5">{age.attributes} bodů vlastností, {age.skills} dovedností, {age.talents} {age.talents === 1 ? 'obecný talent' : 'obecné talenty'}, reputace {age.reputation}.{kin.id === 'Elf' && ' Elfové jsou vždycky dospělí.'}</Hint>
                    </div>
                </>
            )}

            <Label>Jméno</Label>
            <div className="flex items-end gap-1">
                <Field className="flex-1" aria-label="Jméno postavy" value={draft.name} onChange={value => change({ name: value })} placeholder="Můžeš ho nechat na konec" inputClass="!font-display !text-[27px] !font-semibold" />
                <IconButton icon={Dice5} size={27} label="Navrhnout jméno" className={cx('!h-[48px] !w-[48px] text-fl-primary')} onClick={() => change(state => ({ ...state, name: pick(NAMES[state.kin] || Object.values(NAMES).flat(), state.name) }))} />
            </div>
        </>
    );
};

export default WhoStep;
