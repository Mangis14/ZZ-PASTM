/* Rozpísaný text spoločného listu: píše sa hneď, ostatným odíde po krátkej pauze.
   Cudzia zmena ho prepíše, len keď v ňom práve nikto nepíše. */
import { useEffect, useRef, useState } from 'react';

export const useDraft = (value, commit, delay = 700) => {
    const [text, setText] = useState(value);
    const state = useRef({ dirty: false, timer: null });
    const latest = useRef(null);
    latest.current = { text, commit };
    const flush = () => {
        clearTimeout(state.current.timer);
        if (!state.current.dirty) return;
        state.current.dirty = false;
        latest.current.commit(latest.current.text);
    };
    // Uložené je bez medzier na kraji; medzera, po ktorej sa píše ďalej, má ostať.
    useEffect(() => { if (!state.current.dirty && value.trim() !== latest.current.text.trim()) setText(value); }, [value]);
    // Zatvorenie listu alebo appky uprostred slova.
    useEffect(() => flush, []);
    const change = (next) => {
        setText(next);
        latest.current.text = next;
        state.current.dirty = true;
        clearTimeout(state.current.timer);
        state.current.timer = setTimeout(flush, delay);
    };
    return [text, change, flush];
};
