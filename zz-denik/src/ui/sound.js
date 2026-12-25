/* Zvuky sa skladajú za behu (WebAudio) – žiadne nahrávky, žiadne súbory. */
import { getSettings } from '../state/settings.js';

let context = null;
let noise = null;

const audio = () => {
    if (!getSettings().sound) return null;
    try {
        if (!context) {
            const Context = window.AudioContext || window.webkitAudioContext;
            if (!Context) return null;
            context = new Context();
            noise = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate);
            const data = noise.getChannelData(0);
            for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
        }
        if (context.state === 'suspended') context.resume();
        return context;
    } catch {
        return null;
    }
};

const burst = (ctx, { at, gain, frequency, q = 1.2, decay = 0.05, pan = 0, type = 'bandpass' }) => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const level = ctx.createGain();
    level.gain.setValueAtTime(gain, at);
    level.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    let tail = level;
    if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
        level.connect(panner);
        tail = panner;
    }
    source.connect(filter).connect(level);
    tail.connect(ctx.destination);
    source.start(at, Math.random() * 0.2, decay + 0.05);
};

const tone = (ctx, { at, gain, from, to = from, decay = 0.2, type = 'sine' }) => {
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + decay);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(gain, at + 0.006);
    level.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    oscillator.connect(level).connect(ctx.destination);
    oscillator.start(at);
    oscillator.stop(at + decay + 0.05);
};

/* Prebudí zvuk pri dotyku – prehliadače ho inak nepustia. */
export const primeAudio = () => { audio(); };

/* Údery kociek o drevo podľa záznamu z fyziky. */
export const playDiceHits = (hits) => {
    const ctx = audio();
    if (!ctx) return;
    const start = ctx.currentTime + 0.01;
    hits.slice(0, 90).forEach(hit => {
        const at = start + hit.time;
        const force = Math.max(0.08, hit.force);
        burst(ctx, { at, gain: 0.34 * force, frequency: 1500 + 1500 * force + Math.random() * 500, q: 2.2, decay: 0.03 + 0.03 * force, pan: hit.x });
        if (force > 0.3) tone(ctx, { at, gain: 0.16 * force, from: 190, to: 85, decay: 0.07 });
    });
};

export const playSuccess = (count = 1) => {
    const ctx = audio();
    if (!ctx) return;
    const at = ctx.currentTime + 0.01;
    for (let index = 0; index < Math.min(4, count); index += 1) {
        const time = at + index * 0.085;
        burst(ctx, { at: time, gain: 0.12, frequency: 5200, q: 6, decay: 0.16 });
        [1180, 1772, 2630].forEach((frequency, step) => tone(ctx, { at: time, gain: 0.05 / (step + 1), from: frequency * (1 + index * 0.06), decay: 0.5, type: 'triangle' }));
    }
};

export const playFail = () => {
    const ctx = audio();
    if (!ctx) return;
    tone(ctx, { at: ctx.currentTime + 0.01, gain: 0.22, from: 130, to: 48, decay: 0.34 });
};

export const playHurt = () => {
    const ctx = audio();
    if (!ctx) return;
    const at = ctx.currentTime + 0.005;
    burst(ctx, { at, gain: 0.3, frequency: 420, q: 0.7, decay: 0.16, type: 'lowpass' });
    tone(ctx, { at, gain: 0.3, from: 160, to: 46, decay: 0.26 });
};

/* Pečiatka, zápis, otočenie strany. */
export const playStamp = () => {
    const ctx = audio();
    if (!ctx) return;
    const at = ctx.currentTime + 0.005;
    burst(ctx, { at, gain: 0.16, frequency: 900, q: 0.9, decay: 0.05 });
    tone(ctx, { at, gain: 0.16, from: 120, to: 60, decay: 0.09 });
};

export const playPage = () => {
    const ctx = audio();
    if (!ctx) return;
    burst(ctx, { at: ctx.currentTime + 0.005, gain: 0.035, frequency: 3800, q: 0.6, decay: 0.16, type: 'highpass' });
};

export const playCoins = () => {
    const ctx = audio();
    if (!ctx) return;
    const at = ctx.currentTime + 0.01;
    [0, 0.05, 0.12].forEach((offset, index) => {
        tone(ctx, { at: at + offset, gain: 0.05, from: 2600 + index * 420, decay: 0.16, type: 'triangle' });
        tone(ctx, { at: at + offset, gain: 0.03, from: 4100 + index * 300, decay: 0.12, type: 'triangle' });
    });
};

/* Zátka a pár hltov. */
export const playDrink = () => {
    const ctx = audio();
    if (!ctx) return;
    const at = ctx.currentTime + 0.01;
    burst(ctx, { at, gain: 0.22, frequency: 1100, q: 3, decay: 0.05 });
    tone(ctx, { at, gain: 0.12, from: 420, to: 900, decay: 0.05 });
    [0.42, 0.64, 0.88, 1.08].forEach((offset, index) => {
        tone(ctx, { at: at + offset, gain: 0.13 - index * 0.02, from: 210 + index * 34, to: 430 + index * 60, decay: 0.09 });
        burst(ctx, { at: at + offset, gain: 0.06, frequency: 700, q: 1.6, decay: 0.07, type: 'lowpass' });
    });
};
