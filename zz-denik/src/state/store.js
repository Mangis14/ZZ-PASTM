/* Malý úložný bod stavu mimo Reactu. Obrazovka si vyberie len to, čo kreslí,
   takže zmena Vôle neprekreslí celý denník. */
import { useRef, useSyncExternalStore } from 'react';

export const createStore = (initial) => {
    let state = initial;
    const listeners = new Set();
    return {
        get: () => state,
        set: (next) => {
            const value = typeof next === 'function' ? next(state) : next;
            if (Object.is(value, state)) return state;
            state = value;
            listeners.forEach(listener => listener());
            return state;
        },
        subscribe: (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        }
    };
};

export const shallowEqual = (a, b) => {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => Object.is(a[key], b[key]));
};

const identity = (value) => value;

export const useStore = (store, selector = identity, isEqual = shallowEqual) => {
    const last = useRef(null);
    const read = () => {
        const next = selector(store.get());
        if (last.current && isEqual(last.current.value, next)) return last.current.value;
        last.current = { value: next };
        return next;
    };
    return useSyncExternalStore(store.subscribe, read, read);
};
