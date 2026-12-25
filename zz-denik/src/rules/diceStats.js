/* Štatistika kociek z kroniky: ako často hod vyjde a či kockám šťastie praje. */
export const diceStats = (entries = []) => {
    const rolls = entries.filter(entry => entry.kind === 'roll' && Array.isArray(entry.dice) && entry.dice.length > 0);
    const faces = [0, 0, 0, 0, 0, 0];
    let hits = 0;
    let pushes = 0;
    let best = null;
    rolls.forEach(entry => {
        if (entry.successes > 0) hits += 1;
        if (entry.pushes > 0) pushes += 1;
        if (!best || (entry.successes || 0) > (best.successes || 0)) best = entry;
        entry.dice.forEach(([, sides, value]) => { if (sides === 6 && value >= 1 && value <= 6) faces[value - 1] += 1; });
    });
    const total = faces.reduce((sum, count) => sum + count, 0);
    return {
        rolls: rolls.length,
        hits,
        rate: rolls.length ? Math.round((hits / rolls.length) * 100) : 0,
        pushes,
        faces,
        total,
        best: best && best.successes > 0 ? best : null,
        // Podiel šestiek oproti spravodlivej šestine: 1 = presne podľa pravdepodobnosti.
        luck: total >= 60 ? (faces[5] / total) * 6 : null
    };
};
