import React from 'react';
import { dismissToast, useUi } from '../state/ui.js';
import { cx } from '../ui/kit.jsx';
import { AlertTriangle, Check, Info } from '../ui/icons.jsx';

const ICONS = { success: Check, info: Info, error: AlertTriangle };

/* Lístok pribitý k spodnému okraju. Ťuknutím zmizne. */
const ToastHost = () => {
    const toast = useUi(state => state.toast);
    if (!toast) return null;
    const Icon = ICONS[toast.type] || Info;
    return (
        <div className="toast-safe-bottom pointer-events-none fixed inset-x-0 z-[200] flex justify-center px-4 md:pl-[calc(var(--app-rail-width)+1rem)]">
            <div key={toast.id} role="status" aria-live={toast.type === 'error' ? 'assertive' : 'polite'} className="dark pointer-events-auto flex max-w-md animate-ink-in items-center gap-3 bg-[#1a150f] py-1.5 pl-4 pr-2 text-fl-surface cut-block" onClick={dismissToast}>
                <Icon size={19} className={cx('shrink-0', toast.type === 'error' ? 'text-fl-blood' : 'text-fl-primary')} />
                <span className="min-w-0 py-2 text-[15px] font-bold leading-snug">{toast.message}</span>
                {toast.action ? (
                    <button type="button" className="press min-h-[44px] shrink-0 px-3 text-[15px] font-extrabold text-fl-primary" onClick={(event) => { event.stopPropagation(); dismissToast(); toast.action.onAction(); }}>{toast.action.label}</button>
                ) : <span className="w-1" />}
            </div>
        </div>
    );
};

export default ToastHost;
