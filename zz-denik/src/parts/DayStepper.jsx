/* Oprava dňa: s kalendárom ukazuje dátum, bez neho číslo. */
import React from 'react';
import { sayDate } from '../rules/calendar.js';
import { Stepper } from '../ui/kit.jsx';

/* Dátum má stálu šírku: pri držaní sa tlačidlo nesmie odsunúť spod prsta. */
const DayStepper = ({ day, calendar, onChange, min = 1, compact = false }) => (
    <Stepper label={calendar ? 'Datum' : 'Den'} value={Number(day) || 1} min={min} max={9999} compact={compact} onChange={onChange} display={calendar ? <span className={compact ? 'inline-block w-[7.4rem]' : 'inline-block w-[8.6rem] text-[24px]'}>{sayDate(day)}</span> : undefined} />
);

export default DayStepper;
