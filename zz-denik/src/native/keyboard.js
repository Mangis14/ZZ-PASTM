/* Klávesnica zaberie pol obrazovky a spodná lišta by na nej len zavadzala.
   Trieda `keyboard-open` na <html> ju vtedy schová (src/index.css). */
const EDITABLE = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"]), textarea, [contenteditable="true"]';
const SMALLEST_KEYBOARD = 140;

export const watchKeyboard = () => {
    const viewport = window.visualViewport;
    if (!viewport || !window.matchMedia?.('(pointer: coarse)').matches) return;
    let width = 0;
    let tallest = 0;
    const check = () => {
        // Po otočení telefónu platí iná plná výška.
        if (viewport.width !== width) { width = viewport.width; tallest = 0; }
        const height = viewport.height * viewport.scale;
        tallest = Math.max(tallest, height);
        const open = tallest - height > SMALLEST_KEYBOARD && Boolean(document.activeElement?.matches?.(EDITABLE));
        document.documentElement.classList.toggle('keyboard-open', open);
    };
    check();
    viewport.addEventListener('resize', check);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', () => setTimeout(check, 60));
};
