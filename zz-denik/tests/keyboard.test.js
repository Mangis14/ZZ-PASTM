import test from 'node:test';
import assert from 'node:assert/strict';
import { watchKeyboard } from '../src/native/keyboard.js';

test('klávesnica: spodná lišta sa schová len pri písaní', async () => {
    const classes = new Set();
    const viewport = Object.assign(new EventTarget(), { width: 390, height: 800, scale: 1 });
    globalThis.window = { visualViewport: viewport, matchMedia: () => ({ matches: true }) };
    globalThis.document = Object.assign(new EventTarget(), {
        activeElement: null,
        documentElement: { classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) } }
    });
    const field = { matches: () => true };
    const size = (width, height, scale = 1) => {
        Object.assign(viewport, { width, height, scale });
        viewport.dispatchEvent(new Event('resize'));
        return classes.has('keyboard-open');
    };
    watchKeyboard();

    assert.equal(size(390, 470), false, 'nízke okno bez poľa nie je klávesnica');
    document.activeElement = field;
    assert.equal(size(390, 470), true);
    assert.equal(size(390, 800), false, 'klávesnica sa zavrela');
    assert.equal(size(390, 740), false, 'lišta prehliadača nie je klávesnica');
    assert.equal(size(195, 370, 2), false, 'priblíženie prstami nie je klávesnica');
    size(390, 800);
    assert.equal(size(800, 390), false, 'otočenie telefónu nie je klávesnica');
    assert.equal(size(800, 180), true);

    document.activeElement = null;
    document.dispatchEvent(new Event('focusout'));
    await new Promise(resolve => setTimeout(resolve, 80));
    assert.equal(classes.has('keyboard-open'), false, 'odchod z poľa lištu vráti');
});
