/* Míňanie Zkušeností: dovednosti a talenty s cenou a podmienkou. */
import React, { useState } from 'react';
import { ATTRIBUTES, SKILLS } from '../rules/attributes.js';
import { skillUpgrade, talentUpgrade } from '../rules/advancement.js';
import { toRoman } from '../rules/talentBonuses.js';
import { isProfessionSkill } from '../data/creation.js';
import { useChar } from '../state/characters.js';
import { buySkill, definitionOf, learnTalent } from '../state/actions/learn.js';
import { navigate } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Hint, Segmented, SourceTag, Switch, cx } from '../ui/kit.jsx';
import { ATTRIBUTE_ICON, ATTRIBUTE_TONE } from '../shell/Header.jsx';
import { BookOpen, Check, Star } from '../ui/icons.jsx';

const Price = ({ cost, affordable, onClick, label }) => (
    <button type="button" disabled={!affordable} onClick={() => { tap('medium'); onClick(); }} aria-label={label} className={cx('press flex h-[48px] w-[62px] shrink-0 flex-col items-center justify-center leading-none cut-block', affordable ? 'bg-fl-primary text-white' : 'bg-fl-border/50 text-fl-text-muted')}>
        <b className="font-display text-[23px] font-semibold leading-[0.85]">{cost}</b><span className="mt-0.5 text-[11.5px] font-bold">zk.</span>
    </button>
);

const AdvanceSheet = ({ onClose }) => {
    const char = useChar();
    const [tab, setTab] = useState('skills');
    const [onlyAffordable, setOnlyAffordable] = useState(false);
    const [teacher, setTeacher] = useState(false);
    const experience = Number(char.experience) || 0;
    const talents = (char.talents || []).map(talent => ({ talent, definition: definitionOf(talent) }))
        .map(entry => ({ ...entry, upgrade: talentUpgrade(char, entry.definition, { teacher }) }))
        .filter(({ upgrade }) => upgrade.available);
    const shown = talents.filter(({ upgrade }) => !onlyAffordable || upgrade.affordable);
    const hasMagic = talents.some(({ upgrade }) => upgrade.magic);
    return (
        <Sheet
            tall
            onClose={onClose}
            label="Učení za zkušenosti"
            header={<div className="flex items-end gap-3"><span key={experience} className="animate-press-in font-display text-[56px] font-bold leading-[0.75] text-fl-primary">{experience}</span><span><b className="block font-display text-[25px] font-semibold leading-none">Zkušeností</b><span className="flex items-center gap-1.5 text-[14px] leading-snug text-fl-text-muted">ceny 5, 5, 10, 15, 25 <SourceTag source="homebrew" /></span></span></div>}
        >
            {(close) => (
                <>
                    <Segmented label="Co se učíš" value={tab} onChange={setTab} options={[{ id: 'skills', label: 'Dovednosti' }, { id: 'talents', label: 'Talenty' }]} />
                    <Switch checked={onlyAffordable} onChange={setOnlyAffordable} label="Jen to, na co mám" />
                    {tab === 'skills' && ATTRIBUTES.map(attribute => {
                        const Icon = ATTRIBUTE_ICON[attribute.id];
                        const skills = attribute.skills.map(id => ({ id, upgrade: skillUpgrade(char, id) })).filter(({ upgrade }) => upgrade.available && (!onlyAffordable || upgrade.affordable));
                        if (skills.length === 0) return null;
                        return (
                            <section key={attribute.id} className="mt-3">
                                <h3 className={cx('flex items-center gap-1.5 text-[15px] font-bold leading-none', ATTRIBUTE_TONE[attribute.id])}><Icon size={18} />{attribute.name}</h3>
                                {skills.map(({ id, upgrade }) => (
                                    <div key={id} className="flex items-center gap-3 border-b border-fl-border/45 py-2">
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-center gap-1.5 text-[16.5px] font-bold leading-tight">{SKILLS[id].name}{isProfessionSkill(char.profession, id) && <Star size={14} className="shrink-0 text-fl-primary" aria-label="dovednost povolání" />}<span className="font-display text-[19px] font-semibold text-fl-text-muted">{upgrade.current} → <span className="text-fl-surface">{upgrade.next}</span></span></span>
                                            <span className="block text-[13.5px] leading-snug text-fl-text-muted">{upgrade.next === 1 && char.session?.usedSkills?.[id] ? <b className="text-fl-good"><Check size={13} className="mr-0.5 inline" />Dnes použitá. </b> : null}{upgrade.practiced && <b className="text-fl-good">Nacvičená v tvrzi, o 1 levnější. </b>}{upgrade.condition}</span>
                                        </span>
                                        <Price cost={upgrade.cost} affordable={upgrade.affordable} label={`${SKILLS[id].name} na ${upgrade.next} za ${upgrade.cost} zkušeností`} onClick={() => buySkill(id)} />
                                    </div>
                                ))}
                            </section>
                        );
                    })}
                    {tab === 'talents' && (
                        <>
                            {hasMagic && <Switch checked={teacher} onChange={setTeacher} label="Mám učitele nebo knihu" hint="Bez nich stojí magické talenty trojnásobek." />}
                            {shown.map(({ talent, definition, upgrade }) => (
                                <div key={talent.id} className="flex items-center gap-3 border-b border-fl-border/45 py-2.5">
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-[16.5px] font-bold leading-tight">{talent.name} <span className="font-display text-[18px] font-semibold text-fl-text-muted">{toRoman(upgrade.current)} → <span className="text-fl-surface">{toRoman(upgrade.next)}</span></span></span>
                                        <span className="mt-0.5 block text-[14.5px] leading-snug"><RuleText>{definition.ranks?.[upgrade.next - 1]?.description}</RuleText></span>
                                        <span className="block text-[13.5px] leading-snug text-fl-text-muted">{upgrade.condition}</span>
                                    </span>
                                    <Price cost={upgrade.cost} affordable={upgrade.affordable} label={`${talent.name} za ${upgrade.cost} zkušeností`} onClick={() => learnTalent(definition, { pay: true, teacher })} />
                                </div>
                            ))}
                            {shown.length === 0 && <Hint className="py-4 text-center">{talents.length > 0 ? 'Na žádný talent teď nemáš dost zkušeností.' : 'Žádný tvůj talent teď nejde zvýšit.'}</Hint>}
                            <Button kind="ink" icon={BookOpen} className="mt-3 w-full" onClick={() => close(() => navigate('talents'))}>Nový talent z knihy (5 zk.)</Button>
                        </>
                    )}
                </>
            )}
        </Sheet>
    );
};

export default AdvanceSheet;
