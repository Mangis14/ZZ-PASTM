/* Kúzlo: opis, seslanie a učenie hodom na Bystrost (domáce pravidlá). */
import React, { useMemo, useState } from 'react';
import { canLearnSpell, isPowerWord, isRitual, learningBonus, schoolRank } from '../rules/magic.js';
import { toRoman } from '../rules/talentBonuses.js';
import { useSpellText } from '../hooks/useSpellText.js';
import { useChar, useHasChar } from '../state/characters.js';
import { forgetSpell, learnSpell } from '../state/actions/learn.js';
import { openRoll } from '../state/actions/rolls.js';
import { openLayer, toast } from '../state/ui.js';
import { confirmAction } from '../shell/Confirm.jsx';
import Sheet from '../ui/Sheet.jsx';
import SpellCircle from '../ui/SpellCircle.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Hint, SourceTag, Switch } from '../ui/kit.jsx';
import { Dices, Flame, Trash2 } from '../ui/icons.jsx';

const Fact = ({ label, value }) => (value && !/^[-–—\s]*$/.test(value) ? <div className="min-w-0"><dt className="text-[13px] font-bold leading-tight text-[#c7b2ee]">{label}</dt><dd className="text-[16px] font-medium leading-tight">{value}</dd></div> : null);

const SpellSheet = ({ spell: given, onClose }) => {
    const current = useSpellText();
    const spell = useMemo(() => current(given), [current, given]);
    const char = useChar();
    const played = useHasChar();
    const [teacher, setTeacher] = useState(false);
    const owned = (char.spells || []).some(item => item.id === spell.id);
    const check = canLearnSpell(char, spell);
    const bonus = learningBonus(char, spell);
    const rank = schoolRank(char, spell.school);

    const study = (close) => close(() => openRoll({
        kind: 'skill', attribute: 'wits', title: `Učení: ${spell.name}`, canPush: false, noTools: true,
        description: 'Kolik úspěchů, tolik kouzel si můžeš zapsat. Štěstí se nezkouší.',
        modifiers: bonus ? [{ id: 'known', label: 'Známá kouzla školy', value: bonus, on: true, source: 'homebrew', hint: `${bonus}× +1` }] : [],
        resolveLabel: 'Zapsat'
    }, {
        onResolve: (successes) => {
            const total = successes + (teacher ? 1 : 0);
            if (total < 1) { toast('Kouzlo ti zatím nejde do hlavy.', 'error'); return; }
            learnSpell(spell);
            if (total > 1) toast(`${spell.name} zapsáno. Vyber si ještě ${total - 1} ${total === 2 ? 'kouzlo' : 'kouzla'} z téhle školy.`);
        }
    }));

    return (
        <Sheet
            tall
            onClose={onClose}
            label={spell.name}
            header={
                <div>
                    <div className="min-w-0"><h2 className="font-display text-[28px] font-semibold leading-none">{spell.name}</h2><p className="mt-1 text-[14.5px] font-bold leading-snug text-fl-will">{spell.school}{isPowerWord(spell) ? ' · kouzelné slůvko' : isRitual(spell) ? ' · rituál' : ''}</p></div>
                </div>
            }
            footer={played && ((close) => (owned ? (
                <div className="flex flex-wrap gap-2">
                    <Button kind="paper" size="lg" icon={Trash2} aria-label="Zapomenout kouzlo" className="!px-4" onClick={async () => { if (await confirmAction({ title: `Zapomenout ${spell.name}?`, message: 'Kouzlo zmizí z deníku a uvolní místo.', confirmLabel: 'Zapomenout', danger: true })) close(() => forgetSpell(spell.id)); }} />
                    <Button kind="ember" size="lg" icon={Flame} className="flex-1" onClick={() => close(() => openLayer('cast', { spell }))}>Seslat</Button>
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button kind="paper" size="lg" className="flex-1 whitespace-nowrap !px-3" onClick={() => close(() => learnSpell(spell))}>Zapsat rovnou</Button>
                    <Button kind="ember" size="lg" icon={Dices} className="flex-[1.35] !px-3" disabled={!check.ok} onClick={() => study(close)}>Učit se hodem</Button>
                </div>
            )))}
        >
            <div className="mt-1 flex items-center gap-3.5 bg-[#432c69] p-3 text-[#c7b2ee] cut-block [--circle-core:#432c69]">
                <SpellCircle name={spell.name} school={spell.school} className="h-[142px] w-[142px] shrink-0"><span className="font-display text-[36px] font-bold leading-none text-[#f9f5ff]">{toRoman(Number(spell.rank) || 1)}</span></SpellCircle>
                <dl className="min-w-0 flex-1 space-y-2 text-[#f6f0ff]">
                    <Fact label="Dosah" value={spell.range} />
                    <Fact label="Trvání" value={spell.duration} />
                    <Fact label="Pomůcka" value={spell.ingredient} />
                </dl>
            </div>
            <div className="mt-3 whitespace-pre-line text-[16.5px] leading-relaxed prose-book"><RuleText>{spell.description}</RuleText></div>
            {played && !owned && (
                <div className="mt-4 border-t border-fl-border pt-2">
                    {check.ok ? (
                        <>
                            <p className="flex items-center gap-1.5 text-[15px] font-bold leading-snug">{check.upcast ? 'Tohle je tvé jedno kouzlo nad stupeň školy: při seslání má jistě 2 lebky.' : `Bystrost${bonus ? ` +${bonus} za známá kouzla` : ''}.`}<SourceTag source="homebrew" /></p>
                            <Switch checked={teacher} onChange={setTeacher} label="Mám učitele" hint="Jeden úspěch dostaneš automaticky." />
                        </>
                    ) : <p className="text-[15px] font-bold leading-snug text-fl-blood">{check.reason}{rank > 0 ? ` Školu máš na ${toRoman(rank)}.` : ''}</p>}
                    <Hint>„Zapsat rovnou“ je pro kouzla, která jsi dostal s novým stupněm školy nebo na začátku.</Hint>
                </div>
            )}
        </Sheet>
    );
};

export default SpellSheet;
