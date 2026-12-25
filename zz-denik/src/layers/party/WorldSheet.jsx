/* Spoločné hodiny a krajina. Oprava dňa nič neodohrá, len ho prestaví. */
import React from 'react';
import { TERRAINS } from '../../rules/journey.js';
import { QUARTERS } from '../../rules/rest.js';
import { followWorld, setPartyClock, turnPartyBack } from '../../state/actions/time.js';
import { changeWorld, editCard } from '../../state/actions/party.js';
import { useDraft } from '../../hooks/useDraft.js';
import { mayMoveTime, useParty } from '../../state/party.js';
import { navigate } from '../../state/ui.js';
import { tap } from '../../native/haptics.js';
import DayStepper from '../../parts/DayStepper.jsx';
import { QUARTER_ICON } from '../../parts/quarters.js';
import Sheet from '../../ui/Sheet.jsx';
import TerrainSign from '../../ui/TerrainSign.jsx';
import { Button, Field, Hint, RowButton, Segmented, cx } from '../../ui/kit.jsx';
import { CloudRain, Undo } from '../../ui/icons.jsx';

const NO_WORLD = {};

const WorldSheet = ({ onClose }) => {
    const { world, may, known } = useParty(state => ({ world: state.shared.world || NO_WORLD, may: mayMoveTime(state), known: state.shared.card?.place || '' }));
    const [place, setPlace, flushPlace] = useDraft(known, text => editCard({ place: text.trim().slice(0, 80) }));
    const quarter = Number(world.quarter) || 0;
    const travel = (terrain) => { tap(); if (changeWorld({ terrain })) followWorld({ silent: true }); };
    return (
        <Sheet title="Kde a kdy jsme" subtitle={may ? 'Platí pro celou družinu' : 'Mění to Vypravěč'} onClose={onClose} footer={(close) => <Button kind="ink" size="lg" className="w-full" onClick={() => close()}>Hotovo</Button>}>
            {(close) => (
                <>
                    <fieldset disabled={!may} className="space-y-3 disabled:opacity-60">
                        <Field label="Místo" value={place} maxLength={80} onChange={setPlace} onBlur={flushPlace} placeholder={may ? 'Hospoda U Tří vran' : 'Zatím nikde'} inputClass="!font-display !text-[23px] !font-semibold" />
                        <div className="flex items-center justify-between gap-3"><b className="text-[17px]">{world.calendar ? 'Datum' : 'Den'}</b><DayStepper day={world.day} calendar={world.calendar} onChange={day => setPartyClock({ day })} /></div>
                        <Segmented label="Čtvrtden" value={quarter} onChange={value => setPartyClock({ quarter: value })} options={QUARTERS.map(({ name }, index) => ({ id: index, label: name, icon: QUARTER_ICON[index] }))} />
                        {may && world.last && <Button kind="paper" size="sm" icon={Undo} className="w-full" onClick={() => turnPartyBack()}>Vrátit poslední posun času</Button>}
                        <div>
                            <p className="mb-1.5 text-[13px] font-bold leading-none text-fl-primary">Terén</p>
                            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5" role="radiogroup" aria-label="Terén">
                                {TERRAINS.map(({ id, name }) => {
                                    const on = id === (world.terrain || 'plains');
                                    return (
                                        <button key={id} type="button" role="radio" aria-checked={on} onClick={() => travel(id)} className={cx('press flex min-h-[78px] flex-col items-center justify-center gap-1 px-1 py-1.5', on ? 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'bg-fl-paper text-fl-surface cut-block-alt')}>
                                            <TerrainSign id={id} size={40} />
                                            <span className={cx('text-center text-[13px] font-bold leading-[1.05]', on && 'text-fl-nav-ink dark:text-[#17120a]')}>{name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </fieldset>
                    <RowButton icon={CloudRain} title="Počasí a roční doba" text="Hod na počasí a co znamená pro cestu" className="mt-2 border-t border-fl-border/45" onClick={() => close(() => navigate('weather'))} />
                    {may && <Hint>Oprava dne nikomu nic nepřičte. Když má čas opravdu uběhnout, posuň čtvrtden.</Hint>}
                </>
            )}
        </Sheet>
    );
};

export default WorldSheet;
