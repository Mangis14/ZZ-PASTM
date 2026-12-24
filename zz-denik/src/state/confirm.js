/* Otázka „opravdu?“: `await confirmAction(...)` vráti true alebo false. Dialóg
   kreslí shell/Confirm.jsx; tu je len spojka, aby sa vedeli opýtať aj akcie. */
let ask = null;

export const onConfirm = (listener) => {
    ask = listener;
    return () => { if (ask === listener) ask = null; };
};

export const confirmAction = ({ title, message, confirmLabel = 'Potvrdit', cancelLabel = 'Zrušit', danger = false }) => (
    ask
        ? new Promise(resolve => ask({ title, message, confirmLabel, cancelLabel, danger, resolve }))
        : Promise.resolve(window.confirm(message || title))
);
