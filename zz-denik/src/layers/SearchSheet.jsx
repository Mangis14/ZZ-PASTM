/* Hľadanie naprieč všetkým: čo spraviť, čo mám, pravidlá, zboží, talenty, kúzla.
   Nájdené sa dá rovno použiť – dovednosť hodí, pravidlo sa rozbalí. */
import React, { useDeferredValue, useMemo, useState } from 'react';
import { ATTRIBUTES, ATTRIBUTE_BY_ID, SKILLS, SKILL_IDS } from '../rules/attributes.js';
import { toRoman } from '../rules/talentBonuses.js';
import { activitiesFor } from '../rules/tools.js';
import { COMMANDS } from '../data/commands.js';
import { BUILDINGS } from '../data/stronghold.js';
import { countOf } from '../rules/stronghold.js';
import { RULES, ruleText } from '../data/rulebook.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useSpellText } from '../hooks/useSpellText.js';
import { useMyDoc } from '../hooks/useCompanions.js';
import { useChar } from '../state/characters.js';
import { isActive, useParty } from '../state/party.js';
import { openRoll } from '../state/actions/rolls.js';
import { setRegister } from '../state/layout.js';
import { navigate, openLayer } from '../state/ui.js';
import { isEmptyItem } from '../utils/gear.js';
import { searchItems, suggestClosest } from '../utils/search.js';
import { formatCoins, priceToCopper } from '../utils/money.js';
import { tap } from '../native/haptics.js';
import Highlight from '../ui/Highlight.jsx';
import RuleEntry from '../parts/RuleEntry.jsx';
import { diceFor } from '../parts/WeaponCard.jsx';
import { ATTRIBUTE_ICON, ATTRIBUTE_TONE } from '../shell/Header.jsx';
import Sheet from '../ui/Sheet.jsx';
import { SearchField, cx } from '../ui/kit.jsx';
import { Backpack, Castle, Dice5, ShoppingBag, Star, Wand2 } from '../ui/icons.jsx';

const FIRST = 5;
const run = (command) => {
    if (command.roll) { openRoll(command.roll); return; }
    if (command.layer) { openLayer(command.layer[0], command.layer[1] || {}); return; }
    if (command.register) { setRegister(command.register); navigate('sheet'); return; }
    navigate(command.view);
};

const Result = ({ icon: Icon, tone, title, text, value, query, onClick }) => (
    <li className="border-t border-fl-border/45 first:border-0">
        <button type="button" onClick={onClick} className="press flex min-h-[50px] w-full items-center gap-3 py-1.5 text-left">
            <Icon size={22} className={cx('shrink-0', tone || 'text-fl-primary')} />
            <span className="min-w-0 flex-1">
                <b className="block text-[17px] leading-tight"><Highlight text={title} query={query} /></b>
                {text && <span className="line-clamp-1 text-[14px] leading-snug text-fl-text-muted"><Highlight text={text} query={query} /></span>}
            </span>
            {value !== undefined && value !== '' && <b className="shrink-0 font-display text-[19px] font-semibold leading-none">{value}</b>}
        </button>
    </li>
);

const Group = ({ title, items, expanded, onExpand, children }) => (items.length === 0 ? null : (
    <section className="mt-3 first:mt-0">
        <h3 className="text-[14px] font-bold text-fl-primary">{title}</h3>
        <ul>{(expanded ? items.slice(0, 60) : items.slice(0, FIRST)).map(children)}</ul>
        {!expanded && items.length > FIRST && <button type="button" onClick={onExpand} className="press min-h-[42px] text-[15px] font-bold text-fl-primary">{items.length - FIRST < 5 ? 'Další' : 'Dalších'} {items.length - FIRST}</button>}
    </section>
));

const SearchSheet = ({ query: initial = '', onClose }) => {
    const char = useChar();
    const { allItems, talents, spells } = useCatalog();
    const [text, setText] = useState(initial);
    const [open, setOpen] = useState(null);
    const [expanded, setExpanded] = useState({});
    const query = useDeferredValue(text.trim());
    const hold = char.stronghold;
    const party = useParty(isActive);
    const mine = useMyDoc();
    const played = Boolean(char.id);
    const commands = useMemo(() => COMMANDS.filter(command => (played || command.free) && (!command.hold || hold) && (!command.party || party) && (!command.along || mine)), [played, hold, party, mine]);

    const actions = useMemo(() => [
        ...(played ? SKILL_IDS.map(id => ({ kind: 'skill', id, title: SKILLS[id].name, text: SKILLS[id].hint, attribute: SKILLS[id].attribute })) : []),
        ...(played ? ATTRIBUTES.map(attribute => ({ kind: 'attribute', id: attribute.id, title: attribute.name, text: 'Hod jen na vlastnost', attribute: attribute.id })) : []),
        ...commands.map(command => ({ kind: 'command', ...command, text: undefined })),
        ...(hold ? BUILDINGS.map(building => ({ kind: 'command', id: `building-${building.id}`, title: building.name, words: 'tvrz stavba', icon: Castle, layer: ['building', { id: building.id, plan: countOf(hold, building.id) === 0 }], text: undefined })) : []),
        ...(played ? activitiesFor({ talents: char.talents }) : []).map(({ id, label, skill, words }) => ({ kind: 'activity', id, title: label, words, text: SKILLS[skill].name, skill, attribute: SKILLS[skill].attribute }))
    ], [played, commands, hold, char.talents]);
    const current = useSpellText();
    const own = useMemo(() => [
        ...(char.weapons || []).map((item, index) => ({ kind: 'item', title: item.name, text: item.properties, target: { slot: 'weapons', index }, item })),
        ...['armor', 'helmet', 'shield'].map(slot => ({ kind: 'item', title: char[slot]?.name, text: char[slot]?.properties, target: { slot }, item: char[slot] })),
        ...(char.inventory || []).map((item, index) => ({ kind: 'item', title: item.name, text: item.notes || item.properties || 'v batohu', target: { slot: 'inventory', index, itemId: item.id }, item })),
        ...(char.talents || []).map(talent => ({ kind: 'talent', title: talent.name, text: talent.description, id: talent.id, value: toRoman(Number(talent.rank) || 1) })),
        ...(char.spells || []).map(current).map(spell => ({ kind: 'spell', title: spell.name, text: spell.school, spell }))
    ].filter(entry => entry.kind !== 'item' || !isEmptyItem(entry.item)), [char, current]);
    const knownTalents = useMemo(() => new Set((char.talents || []).map(talent => talent.id)), [char.talents]);
    const allTalents = useMemo(() => [...(talents?.general || []), ...(talents?.profession || [])], [talents]);
    const allSpells = useMemo(() => Object.entries(spells || {}).flatMap(([school, list]) => list.map(spell => ({ ...spell, school: spell.school || school }))), [spells]);

    const found = useMemo(() => {
        if (!query) return null;
        return {
            actions: searchItems(actions, query, item => [{ text: item.title, weight: 1 }, { text: item.words, weight: 0.6 }, { text: item.text, weight: 0.35 }]),
            own: searchItems(own, query, item => [{ text: item.title, weight: 1 }, { text: item.text, weight: 0.3 }]),
            rules: searchItems(RULES, query, rule => [{ text: rule.title, weight: 1 }, { text: ruleText(rule), weight: 0.3 }]),
            goods: searchItems(allItems, query, item => [{ text: item.Předmět, weight: 1 }, { text: item.Vlastnosti, weight: 0.4 }]),
            talents: searchItems(allTalents.filter(talent => !knownTalents.has(talent.id)), query, item => [{ text: item.name, weight: 1 }, { text: item.profession, weight: 0.4 }, { text: item.description, weight: 0.2 }]),
            spells: searchItems(allSpells, query, item => [{ text: item.name, weight: 1 }, { text: item.school, weight: 0.4 }])
        };
    }, [query, actions, own, allItems, allTalents, allSpells, knownTalents]);
    const nothing = found && Object.values(found).every(list => list.length === 0);
    const closest = useMemo(() => (nothing ? suggestClosest([...actions, ...RULES, ...allSpells.map(spell => ({ title: spell.name })), ...allTalents.map(talent => ({ title: talent.name }))].map(item => item.title).concat(allItems.map(item => item.Předmět)), query) : null), [nothing, query, actions, allItems, allSpells, allTalents]);

    const change = (value) => { setText(value); setOpen(null); setExpanded({}); };
    const expand = (key) => () => { tap(); setExpanded(current => ({ ...current, [key]: true })); };

    return (
        <Sheet tall title="Hledat" onClose={onClose}>
            {(close) => {
                const go = (action) => () => { tap(); close(action); };
                // Dovednosť, vlastnosť aj činnosť („Odemykání zámku“) sa rovno hodí.
                const rollOf = (item) => (item.kind === 'skill' ? { kind: 'skill', skill: item.id }
                    : item.kind === 'activity' ? { kind: 'skill', skill: item.skill, activity: item.id }
                        : { kind: 'skill', attribute: item.id, title: item.title });
                const actionRow = (item) => (item.kind === 'command'
                    ? <Result key={item.id} icon={item.icon} title={item.title} query={query} onClick={go(() => run(item))} />
                    : (
                        <Result
                            key={`${item.kind}${item.id}`} icon={ATTRIBUTE_ICON[item.attribute]} tone={ATTRIBUTE_TONE[item.attribute]} title={item.title}
                            text={item.kind === 'skill' ? `${ATTRIBUTE_BY_ID[item.attribute].name}: ${item.text}` : item.text} query={query}
                            value={diceFor(char, rollOf(item))} onClick={go(() => openRoll(rollOf(item)))}
                        />
                    ));
                return (
                    <>
                        <div className="sticky top-0 z-10 -mx-4 bg-fl-card px-4 pb-2.5"><SearchField value={text} onChange={change} autoFocus placeholder="Dovednost, pravidlo, věc, kouzlo…" /></div>
                        {!found && (
                            <>
                                <h3 className="text-[14px] font-bold text-fl-primary">Rovnou na věc</h3>
                                <ul className="grid grid-cols-2 gap-x-4">
                                    {commands.map(command => (
                                        <li key={command.id}>
                                            <button type="button" onClick={go(() => run(command))} className="press flex min-h-[48px] w-full items-center gap-2.5 text-left"><command.icon size={21} className="shrink-0 text-fl-primary" /><b className="min-w-0 text-[15.5px] leading-tight">{command.title}</b></button>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                        {found && (
                            <div key={query} className="animate-ink-in">
                                <Group title="Udělat" items={found.actions} expanded={expanded.actions} onExpand={expand('actions')}>{actionRow}</Group>
                                <Group title="V deníku" items={found.own} expanded={expanded.own} onExpand={expand('own')}>
                                    {(item, index) => (
                                        <Result
                                            key={`${item.kind}${item.title}${index}`} icon={item.kind === 'item' ? Backpack : item.kind === 'talent' ? Star : Wand2} tone={item.kind === 'spell' ? 'text-fl-will' : undefined}
                                            title={item.title} text={item.text} value={item.value} query={query}
                                            onClick={go(() => openLayer(item.kind, item.kind === 'item' ? { target: item.target } : item.kind === 'talent' ? { id: item.id } : { spell: item.spell }))}
                                        />
                                    )}
                                </Group>
                                <Group title="Pravidla" items={found.rules} expanded={expanded.rules} onExpand={expand('rules')}>
                                    {(rule) => <RuleEntry key={rule.id} rule={rule} query={query} open={open === rule.id} onToggle={() => setOpen(current => (current === rule.id ? null : rule.id))} onOpen={(action) => close(action)} />}
                                </Group>
                                <Group title="Zboží" items={found.goods} expanded={expanded.goods} onExpand={expand('goods')}>
                                    {(item) => <Result key={item.id || `${item.Category}${item.Předmět}`} icon={ShoppingBag} title={item.Předmět} text={[item.Category, item.Vlastnosti].filter(Boolean).join(' · ')} value={priceToCopper(item.price) ? formatCoins(priceToCopper(item.price)) : ''} query={query} onClick={go(() => openLayer('good', { item }))} />}
                                </Group>
                                <Group title={played ? 'Talenty, které ještě nemáš' : 'Talenty'} items={found.talents} expanded={expanded.talents} onExpand={expand('talents')}>
                                    {(talent) => <Result key={talent.id} icon={Star} title={talent.name} text={talent.profession || 'Obecný talent'} query={query} onClick={go(() => openLayer('talent', { id: talent.id, talent }))} />}
                                </Group>
                                <Group title="Kniha kouzel" items={found.spells} expanded={expanded.spells} onExpand={expand('spells')}>
                                    {(spell) => <Result key={spell.id} icon={Wand2} tone="text-fl-will" title={spell.name} text={`${spell.school} ${toRoman(Number(spell.rank) || 1)}`} query={query} onClick={go(() => openLayer('spell', { spell }))} />}
                                </Group>
                                {nothing && (
                                    <div className="py-10 text-center">
                                        <Dice5 size={40} className="mx-auto mb-2 text-fl-text-muted" />
                                        <p className="font-display text-[23px] font-semibold leading-tight">Tohle v knihách není</p>
                                        {closest && <button type="button" onClick={() => change(closest)} className="press mt-1 min-h-[44px] px-3 text-[16px] font-bold text-fl-primary">Hledat {closest}</button>}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                );
            }}
        </Sheet>
    );
};

export default SearchSheet;
