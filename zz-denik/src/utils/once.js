/* Dvojité ťuknutie nesmie posunúť hru o dva kroky. Tá istá akcia (podľa prvého
   argumentu) prejde najviac raz za `pause` milisekúnd. */
export const once = (action, pause = 600) => {
    let last = { key: null, at: -Infinity };
    return (key, ...rest) => {
        const now = Date.now();
        if (last.key === key && now - last.at < pause) return undefined;
        last = { key, at: now };
        return action(key, ...rest);
    };
};
