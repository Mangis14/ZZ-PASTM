/* Vlastnosť klesla na nulu: talenty, kritické zranenie a cesta späť na nohy. */
import React, { useState } from 'react';
import { ATTRIBUTE_BY_ID, getAttribute } from '../rules/attributes.js';
import { criticalForBroken, reviveSkillFor } from '../rules/criticals.js';
import { SKILLS } from '../rules/attributes.js';
import { brokenDangers } from '../rules/rest.js';
import { useChar } from '../state/characters.js';
import { brokenOptions, igniteBerserker, resistPain, reviveAttribute, standUnbroken } from '../state/actions/vitals.js';
import { standUpAlone } from '../state/actions/time.js';
import { openLayer } from '../state/ui.js';
import { getTalentRank } from '../utils/talents.js';
import { effectiveWillpower, hasPsychicPower } from '../utils/kinModel.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, RowButton, Stepper, cx } from '../ui/kit.jsx';
import { ATTRIBUTE_ICON } from '../shell/Header.jsx';
import { ATTRIBUTE_BLOCK } from '../screens/diary/AttributeBoard.jsx';
import { Flame, HeartPulse, Hourglass, Shield, Skull, Zap } from '../ui/icons.jsx';

const EFFECT = {
    strength: 'Ležíš na zemi. Můžeš se jen plazit a mumlat bolestí. Žádné akce, žádné hody.',
    agility: 'Tělo tě neposlouchá. Můžeš se jen plazit a mluvit, nic víc.',
    wits: 'Zlomila tě hrůza. Smíš jen utíkat nebo se schovat, na nic jiného nemáš.',
    empathy: 'Zlomila tě slova. Buď vybuchneš vztekem, nebo se stáhneš do sebe a mlčíš.'
};

const BrokenSheet = ({ attribute, damageType = null, selfPushed = false, exact = true, gained = 0, note = '', onClose }) => {
    const char = useChar();
    const [help, setHelp] = useState(1);
    const [spent, setSpent] = useState(1);
    const info = ATTRIBUTE_BY_ID[attribute];
    const Icon = ATTRIBUTE_ICON[attribute];
    const { current } = getAttribute(char, attribute);
    const back = current > 0;
    const options = back ? [] : brokenOptions(char, attribute, { exact });
    const willpower = Number(char.willpower) || 0;
    const orc = getTalentRank(char, 'nesmiritelny') > 0 && willpower > 0;
    const table = criticalForBroken(attribute, { selfPushed, damageType: damageType || 'slash' });
    const psychic = hasPsychicPower(char);

    return (
        <Sheet onClose={onClose} label={`${info.name}: vyřazen`} header={
            <div className="flex items-center gap-3">
                <span className={cx('flex h-14 w-14 shrink-0 items-center justify-center text-[#fdf3dd] cut-block', ATTRIBUTE_BLOCK[attribute])}><Icon size={32} /></span>
                <div><h2 className="font-display text-[34px] font-bold leading-none text-fl-blood">{back ? 'Zpátky na nohou' : 'Vyřazen'}</h2><p className="text-[15px] font-bold leading-tight">{info.name} {back ? `je na ${current}` : 'klesla na nulu'}</p></div>
            </div>
        }>
            {(close) => (
                <div className="pt-1">
                    {!back && <p className="text-[16px] leading-snug">{EFFECT[attribute]}</p>}
                    {!back && brokenDangers(char, attribute).map(condition => <p key={condition.id} className="mt-2 text-[16px] font-bold leading-snug text-fl-blood">{condition.name}: {condition.broken[attribute].charAt(0).toLocaleLowerCase('cs')}{condition.broken[attribute].slice(1)}</p>)}
                    {back && <Button kind="ember" size="lg" className="w-full" onClick={() => close()}>Pokračovat</Button>}

                    {options.map(option => (option.id === 'berserker' ? (
                        <Button key={option.id} kind="blood" size="lg" icon={Flame} className="mt-3 w-full" feel="heavy" onClick={() => igniteBerserker(attribute)}>Běsnění: {info.name} +{option.rank}</Button>
                    ) : (
                        <Button key={option.id} kind="ink" size="lg" icon={Shield} className="mt-3 w-full" feel="heavy" onClick={() => resistPain({ gained })}>Vydržet bolest: Síla zůstane na 1</Button>
                    )))}
                    {options.some(option => option.id === 'berserker') && <p className="mt-1 text-[14px] leading-snug text-fl-text-muted">Musíš útočit zblízka, +1 zranění a nejde tě ukecat. Jednou za boj.{char.combat?.active && ' Na nohy se dostaneš v příštím kole.'}</p>}
                    {!back && orc && (
                        <div className="mt-3 flex items-center gap-2">
                            <Button kind="ink" size="lg" icon={Zap} className="min-w-0 flex-1" onClick={() => standUnbroken(attribute, Math.min(spent, willpower))}>Nezlomný: vstát s {effectiveWillpower(Math.min(spent, willpower), psychic)}</Button>
                            <div className="shrink-0 text-center"><Stepper compact label="Vůle za Nezlomného" value={Math.min(spent, willpower)} min={1} max={willpower} onChange={setSpent} /><span className="block text-[13px] font-bold leading-none text-fl-text-muted">Vůle</span></div>
                        </div>
                    )}

                    {!back && table && (
                        <Button kind="blood" size="lg" icon={Skull} className="mt-3 w-full" feel="heavy" onClick={() => close(() => openLayer('critical', { table }))}>Hodit kritické zranění</Button>
                    )}
                    {!back && !table && <p className="mt-3 text-[15px] font-bold leading-snug">{selfPushed ? 'Vyřadilo tě vlastní štěstí, takže bez kritického zranění.' : note || 'Bez kritického zranění.'}</p>}
                    {!back && table && note && <p className="mt-2 text-[15px] font-bold leading-snug">{note}</p>}

                    {!back && (
                        <div className="mt-4 border-t border-fl-border pt-3">
                            <p className="font-display text-[21px] font-semibold leading-tight">Jak se vrátíš</p>
                            <div className="mt-1 flex items-center gap-2">
                                <HeartPulse size={23} className="shrink-0 text-fl-good" />
                                <p className="min-w-0 flex-1 text-[14.5px] leading-snug"><b>Někdo ti pomohl.</b> Hodí na {SKILLS[reviveSkillFor(attribute)].name}, za každý úspěch 1 bod.</p>
                                <Stepper compact label="Úspěchy léčitele" value={help} min={1} max={9} onChange={setHelp} />
                                <Button size="sm" kind="ember" onClick={() => reviveAttribute(attribute, help)}>+{help}</Button>
                            </div>
                            <RowButton icon={Hourglass} title="Vstát sám po k6 hodinách" text="Nikdo nepřišel: vlastnost se vrátí na 1." onClick={() => standUpAlone()} />
                            {char.combat?.active && <p className="text-[13.5px] leading-snug text-fl-text-muted">V boji tě nikdo nezvedne, dokud má nepřítele na délku paže.</p>}
                        </div>
                    )}
                </div>
            )}
        </Sheet>
    );
};

export default BrokenSheet;
