/* Samotná tvrz: meno, čo je to za miesto, vada, poznámky a odchod nadobro. */
import React from 'react';
import { SITES } from '../data/stronghold.js';
import { sayDate } from '../rules/calendar.js';
import { flawOf, siteOf, strongholdOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { abandonStronghold, clearFlaw, updateHold } from '../state/actions/stronghold.js';
import { useCalendar } from '../state/home.js';
import useCentered from '../hooks/useCentered.js';
import { tap } from '../native/haptics.js';
import { confirmAction } from '../shell/Confirm.jsx';
import BuildingSign from '../ui/BuildingSign.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Field, cx } from '../ui/kit.jsx';
import { Trash2 } from '../ui/icons.jsx';

const HoldSheet = ({ onClose }) => {
    const hold = useChar(strongholdOf);
    const sites = useCentered(hold?.site);
    const calendar = useCalendar();
    if (!hold) return null;
    const flaw = flawOf(hold);
    const founded = Math.max(1, hold.founded);
    const set = (changes, merge) => updateHold(current => ({ ...current, ...changes }), { label: 'Tvrz', merge });
    const leave = async (close) => {
        if (await confirmAction({ title: `Opustit ${hold.name}?`, message: `Stavby, sklad i pokladna zmizí ${hold.shared ? 'celé družině' : 'z tohoto deníku'}. Jde to vrátit tlačítkem Zpět.`, confirmLabel: 'Opustit', danger: true })) close(abandonStronghold);
    };
    return (
        <Sheet title={siteOf(hold).name} subtitle={calendar ? `Od ${sayDate(founded)}` : `Od dne ${founded}`} onClose={onClose}>
            {(close) => (
                <div className="space-y-4">
                    <Field label="Jméno" value={hold.name} onChange={name => set({ name }, 'hold:name')} inputClass="!font-display !text-[25px] !font-semibold" />
                    <div>
                        <span className="mb-1 block text-[13px] font-bold leading-tight text-fl-primary">Co to je</span>
                        <div role="radiogroup" aria-label="Druh tvrze" ref={sites} className="scrollbar-hide -mx-4 flex gap-1.5 overflow-x-auto px-4" data-no-drag>
                            {SITES.map(site => (
                                <button key={site.id} type="button" role="radio" aria-checked={hold.site === site.id} onClick={() => { tap(); set({ site: site.id }); }} className={cx('press flex w-[104px] shrink-0 flex-col items-center justify-end gap-1 px-1 pb-2 pt-2', hold.site === site.id ? 'bg-fl-nav text-fl-nav-ink cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'bg-fl-paper cut-block-alt')}>
                                    <BuildingSign id={site.id} site size={88} cut={hold.site === site.id ? 'var(--fl-primary)' : 'var(--fl-paper)'} />
                                    <span className="text-center text-[13.5px] font-bold leading-[1.1]">{site.ruin ? 'Staré zdi' : site.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    {flaw && <div className="flex items-center gap-3"><p className="min-w-0 flex-1 text-[15.5px] leading-snug"><b>{flaw.name}.</b> {flaw.text}</p><Button size="sm" kind="paper" onClick={clearFlaw}>Vyřešeno</Button></div>}
                    <Field label="Poznámky" multiline rows={4} value={hold.notes} onChange={notes => set({ notes }, 'hold:notes')} placeholder="Kdo tu žije, kde je mapa, co slíbil soused…" />
                    <Button kind="ghost" icon={Trash2} className="-mx-3 !text-fl-blood" onClick={() => leave(close)}>Opustit tvrz</Button>
                </div>
            )}
        </Sheet>
    );
};

export default HoldSheet;
