/* Záchranné siete. Keď spadne list, len sa zavrie; keď spadne stránka, ostane
   navigácia; a keď spadne všetko, postavy sa dajú rovno odtiaľto zálohovať. */
import React from 'react';

const rescue = async () => {
    const text = localStorage.getItem('fl_characters') || '{}';
    const { sendFile } = await import('../native/files.js');
    await sendFile('zz_zachrana_postav.json', text, 'Záchrana postav');
};

const Torn = ({ error, whole }) => (
    <div className={`flex flex-col justify-center gap-3 px-5 py-8 ${whole ? 'mx-auto min-h-[var(--screen)] max-w-md' : 'min-h-[60vh]'}`} role="alert">
        <h2 className="font-display text-[38px] font-bold leading-[0.95]">Tahle stránka se roztrhla</h2>
        <p className="text-[17px] leading-snug">Postavy jsou v bezpečí, uložené v tomhle zařízení. Otevři deník znovu, a kdyby se to opakovalo, ulož si zálohu.</p>
        <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => window.location.reload()} className="press min-h-[52px] bg-fl-primary px-5 text-[17px] font-bold text-white cut-block dark:text-[#17120a]">Otevřít znovu</button>
            <button type="button" onClick={() => rescue().catch(() => {})} className="press min-h-[52px] bg-fl-paper px-5 text-[17px] font-bold cut-block-alt">Uložit zálohu postav</button>
        </div>
        <details className="mt-3 text-[13px] text-fl-text-muted">
            <summary className="min-h-[44px] cursor-pointer py-3 font-bold">Co přesně se stalo</summary>
            <pre className="whitespace-pre-wrap break-words">{String(error?.stack || error)}</pre>
        </details>
    </div>
);

/* `resetKey`: po zmene (iná stránka) sa skúsi vykresliť znova.
   `silent`: nič neukáže, len zavolá onError. */
class ErrorBoundary extends React.Component {
    state = { error: null };

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, info) {
        console.error('[Deník]', error, info?.componentStack);
        this.props.onError?.(error);
    }

    componentDidUpdate(previous) {
        if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
    }

    render() {
        const { error } = this.state;
        if (!error) return this.props.children;
        return this.props.silent ? null : <Torn error={error} whole={this.props.whole} />;
    }
}

export default ErrorBoundary;
