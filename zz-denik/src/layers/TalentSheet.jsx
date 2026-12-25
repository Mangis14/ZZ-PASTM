/* Talent: všetky stupne, použitie, kúpa ďalšieho stupňa a úpravy. */
import React, { useState } from 'react';
import { talentUpgrade } from '../rules/advancement.js';
import { toRoman } from '../rules/talentBonuses.js';
import { KIN_TALENTS } from '../data/kin_talents.js';
import { schoolForTalent } from '../data/magic_talents.js';
import { useChar, useHasChar } from '../state/characters.js';
import { definitionOf, forgetTalent, learnTalent, lowerTalent } from '../state/actions/learn.js';
import { browseRecipes } from '../state/goods.js';
import { navigate, toast } from '../state/ui.js';
import { paysAfterHit } from '../rules/combat.js';
import { recipesOf, talentUses } from '../rules/paths.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { confirmAction } from '../shell/Confirm.jsx';
import TalentUse from '../parts/TalentUse.jsx';
import Sheet from '../ui/Sheet.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Hint, Switch, cx } from '../ui/kit.jsx';
import { Hammer, Sparkles } from '../ui/icons.jsx';

const TalentSheet = ({ id, use = false, action = null, talent: given = null, onClose }) => {
    const char = useChar();
    const played = useHasChar();
    const { talents } = useCatalog();
    const owned = (char.talents || []).find(item => item.id === id);
    const definition = [...(talents?.profession || []), ...(talents?.general || [])].find(item => item.id === id) || definitionOf(given || owned || { id });
    const [using, setUsing] = useState(use);
    const [teacher, setTeacher] = useState(false);
    const ranks = definition.ranks?.length ? definition.ranks : [{ rank: 1, description: definition.description }];
    const rank = Number(owned?.rank) || 0;
    const actions = owned ? talentUses(owned) : [];
    const recipes = owned ? recipesOf(owned) : null;
    const upgrade = talentUpgrade(char, { ...definition, ranks }, { teacher });
    const kin = KIN_TALENTS.find(item => item.id === definition.id);
    const school = schoolForTalent(definition);
    const kind = kin ? `Rodový talent: ${kin.kin}` : definition.profession ? `Povolání: ${definition.profession}` : 'Obecný talent';

    const afterLearn = () => {
        if (!school) return;
        toast('K novému stupni školy patří kouzla: jedno toho stupně a jedno obecné nebo nižší.', 'info', { label: 'Vybrat', onAction: () => navigate('spells') });
    };

    return (
        <Sheet
            onClose={onClose}
            tall={!using}
            label={definition.name}
            header={
                <div className="flex items-center gap-3">
                    {played && <span className="flex h-[54px] w-[54px] shrink-0 items-center justify-center bg-fl-nav font-display text-[31px] font-bold leading-none text-[#e7b25c] cut-block dark:bg-fl-paper">{rank ? toRoman(rank) : '–'}</span>}
                    <div className="min-w-0"><h2 className="font-display text-[28px] font-semibold leading-none">{definition.name}</h2><p className="mt-1 text-[14.5px] font-bold leading-snug text-fl-primary">{kind}</p></div>
                </div>
            }
            footer={using || !played ? undefined : (close) => (
                <div className="flex flex-wrap gap-2">
                    {actions.length > 0 && <Button kind="ember" size="lg" icon={Sparkles} className="flex-1" onClick={() => setUsing(true)}>Použít</Button>}
                    {recipes && <Button kind="ember" size="lg" icon={Hammer} className="flex-1" onClick={() => close(() => { browseRecipes(recipes); navigate('zbozi'); })}>Co vyrobím</Button>}
                    {upgrade.available && !kin && <Button kind={actions.length || recipes ? 'paper' : 'ember'} size="lg" className="flex-1" disabled={!upgrade.affordable} onClick={() => { if (learnTalent(definition, { pay: true, teacher })) afterLearn(); }}>{rank ? `${toRoman(upgrade.next)} za ${upgrade.cost} zk.` : `Naučit se za ${upgrade.cost} zk.`}</Button>}
                    {(!upgrade.available || kin) && actions.length === 0 && !recipes && <Button kind="ink" size="lg" className="flex-1" onClick={() => close()}>Zavřít</Button>}
                </div>
            )}
        >
            {(close) => (using ? (
                <>
                    <TalentUse talent={owned} actions={actions} action={action} onDone={(after) => close(after)} />
                    <button type="button" onClick={() => setUsing(false)} className="press mt-3 min-h-[44px] text-[15px] font-bold text-fl-primary">Ukázat celý talent</button>
                </>
            ) : (
                <>
                    {definition.description && ranks[0]?.description !== definition.description && <p className="text-[16px] italic leading-snug text-fl-text-muted"><RuleText>{definition.description}</RuleText></p>}
                    <ol className="mt-2">
                        {ranks.map((item, index) => {
                            const level = index + 1;
                            const has = level <= rank;
                            return (
                                <li key={level} className={cx('flex gap-3 border-b border-fl-border/45 py-3', !has && 'text-fl-text-muted')}>
                                    <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center font-display text-[20px] font-bold leading-none', has ? 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-paper' : 'hair-frame')}>{toRoman(level)}</span>
                                    <span className={cx('min-w-0 flex-1 text-[16.5px] leading-snug', has && 'font-medium')}><RuleText>{item.description}</RuleText>{has && level === rank && <span className="sr-only"> Ovládáš.</span>}</span>
                                </li>
                            );
                        })}
                    </ol>
                    {owned && paysAfterHit(owned) && <Hint className="mt-2 font-bold">Účinek zásahu ti deník nabídne sám, hned jak se trefíš.</Hint>}
                    {upgrade.available && !kin && <Hint className="mt-2">Podmínka pro {toRoman(upgrade.next)}. stupeň: {upgrade.condition}</Hint>}
                    {played && upgrade.magic && upgrade.available && <Switch checked={teacher} onChange={setTeacher} label="Mám učitele nebo knihu" hint="Bez nich stojí magický talent trojnásobek." />}
                    {played && !kin && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {upgrade.available && <Button size="sm" kind="paper" onClick={() => { if (learnTalent(definition)) afterLearn(); }}>{rank ? 'Zvýšit zdarma' : 'Zapsat zdarma'}</Button>}
                            {rank > 1 && <Button size="sm" kind="paper" onClick={() => lowerTalent(definition.id)}>Snížit stupeň</Button>}
                            {rank > 0 && <Button size="sm" kind="paper" onClick={async () => { if (await confirmAction({ title: `Zapomenout ${definition.name}?`, message: 'Talent zmizí z deníku. Zkušenosti se nevrátí.', confirmLabel: 'Zapomenout', danger: true })) close(() => forgetTalent(definition.id)); }}>Zapomenout</Button>}
                        </div>
                    )}
                </>
            ))}
        </Sheet>
    );
};

export default TalentSheet;
