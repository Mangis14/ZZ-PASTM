/* Nastavenia appky – platia pre všetky postavy. */
import React from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { isActive, useParty } from '../state/party.js';
import { setSetting, useSettings } from '../state/settings.js';
import { setTheme, useTheme } from '../state/theme.js';
import { openLayer } from '../state/ui.js';
import { isNativePlatform } from '../native/platform.js';
import { playSuccess } from '../ui/sound.js';
import { buzz } from '../native/haptics.js';
import BookHead from '../parts/BookHead.jsx';
import CatalogAdmin from '../parts/CatalogAdmin.jsx';
import { Hint, RowButton, Section, Switch, cx } from '../ui/kit.jsx';
import { tap } from '../native/haptics.js';
import { Bookmark, Dices, Flame, Scroll, Sun, Gamepad2, BookOpen } from '../ui/icons.jsx';

const THEMES = [
    { id: 'system', label: 'Podle telefonu', paper: 'linear-gradient(115deg, #e8ddc4 50%, #15130f 50%)', ink: '#8a4513' },
    { id: 'light', label: 'Pergamen', paper: '#e8ddc4', ink: '#231c14' },
    { id: 'dark', label: 'Noc u ohně', paper: '#15130f', ink: '#de9440' }
];

const Toggle = ({ id, label, hint, after }) => {
    const value = useSettings(state => state[id]);
    return <Switch checked={Boolean(value)} label={label} hint={hint} onChange={next => { setSetting(id, next); if (next) after?.(); }} />;
};

const Settings = () => {
    const { choice } = useTheme();
    const { apiEnabled } = useCatalog();
    const shared = useParty(isActive);
    const phone = isNativePlatform || window.matchMedia?.('(pointer: coarse)').matches;
    return (
        <div className="mx-auto max-w-2xl space-y-6">
            <BookHead title="Nastavení" />
            <Section title="Vzhled" icon={Sun} className="!mt-1">
                <div role="radiogroup" aria-label="Vzhled" className="grid grid-cols-3 gap-2">
                    {THEMES.map(theme => (
                        <button key={theme.id} type="button" role="radio" aria-checked={choice === theme.id} onClick={() => { tap(); setTheme(theme.id); }} className="press text-center">
                            <span className={cx('flex h-[84px] items-center justify-center cut-block', choice === theme.id && 'outline outline-[3px] -outline-offset-[7px] outline-fl-primary')} style={{ background: theme.paper, color: theme.ink }}>
                                {theme.id === 'light' ? <Scroll size={34} /> : theme.id === 'dark' ? <Flame size={34} /> : <BookOpen size={34} />}
                            </span>
                            <span className={cx('mt-1 block text-[15px] font-bold leading-tight', choice === theme.id && 'text-fl-primary')}>{theme.label}</span>
                        </button>
                    ))}
                </div>
            </Section>
            <Section title="Kostky" icon={Dices}>
                <Toggle id="dice3d" label="Kostky v prostoru" hint="Vypni na starším telefonu, hodí se pak ploché." />
                <Toggle id="quickRoll" label="Házet hned" hint="Ťuknutí na dovednost rovnou hodí, bez nastavování." />
                {phone && <Toggle id="shakeToRoll" label="Hodit zatřesením" hint="V otevřeném hodu stačí zatřást telefonem." />}
                <Toggle id="sound" label="Zvuky" hint="Dřevo, mince a převracení stránek." after={() => playSuccess(1)} />
                {phone && <Toggle id="haptics" label="Vibrace" after={() => buzz('success')} />}
            </Section>
            <Section title="Při hře" icon={Gamepad2}>
                <Toggle id="keepAwake" label="Nezhasínat displej" hint="V boji, na výpravě a u karty družiny obrazovka nezhasne." />
                <Toggle id="trackDays" label="Hlídat jídlo, pití a spánek" hint="Ráno sám přibude hlad, žízeň nebo nevyspání. Vypni, když si stavy píšete ručně." />
                <Toggle id="countSupplies" label="Zásoby a mince něco váží" hint="Každý druh zásob 1, sto mincí ½." />
                <Toggle id="oneTalentDie" label="Jedna kostka za talent" hint="Domácí pravidlo: k8 nahradí +1 téhož talentu. Vypni, když u vás bojové talenty dávají obojí." />
                <Toggle id="spellLimitByRank" label="Kouzla podle stupňů školy" hint="Kolik se vejde do hlavy: stupně magických talentů × Bystrost. Vypnuto počítá jen počet škol." />
            </Section>
            <Section title="Deník" icon={Bookmark}>
                <RowButton icon={Bookmark} title="Uspořádat záložky" text="Pořadí a co se ukazuje u téhle postavy" onClick={() => openLayer('arrange')} />
            </Section>
            {apiEnabled && <CatalogAdmin />}
            <Hint className="pb-2 text-center">ZZ Deník {__APP_VERSION__}. {shared ? 'Karta družiny a postavy, které v ní jdou, leží i na jejím serveru. Všechno ostatní zůstává jen tady.' : 'Všechno zůstává v tomhle zařízení, nic se nikam neposílá.'}</Hint>
        </div>
    );
};

export default Settings;
