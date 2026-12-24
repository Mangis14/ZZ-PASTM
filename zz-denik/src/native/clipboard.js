/* Kopírovanie textu. Nové rozhranie schránky staršie WebView v Androide odmietne a
   niektoré systémy naň ani neodpovedia; výber v skrytom poli funguje aj tam. Keď
   zlyhá oboje, volajúci dostane chybu. */
const PATIENCE = 1500;

const copyBySelection = (text) => {
    const before = document.activeElement;
    const field = document.createElement('textarea');
    field.value = text;
    field.readOnly = true; // bez klávesnice
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.append(field);
    field.select();
    field.setSelectionRange(0, text.length);
    try {
        return document.execCommand('copy');
    } finally {
        field.remove();
        before?.focus?.({ preventScroll: true });
    }
};

export const copyText = async (text) => {
    try {
        await Promise.race([
            navigator.clipboard.writeText(text),
            new Promise((_, reject) => { setTimeout(() => reject(new Error('Schránka neodpovedá.')), PATIENCE); })
        ]);
    } catch {
        if (!copyBySelection(text)) throw new Error('Schránka kopírovanie odmietla.');
    }
};
