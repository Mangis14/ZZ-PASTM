import test from 'node:test';
import assert from 'node:assert/strict';
import { KORUNNI_SVEDCI } from '../src/data/korunniSvedci.js';
import { SEASON_TYPES } from '../src/data/weather_data.js';
import { LIMITS } from '../src/party/protocol.js';
import { chaptersOf, dateOfTale, withNotes } from '../src/party/tale.js';
import { MONTHS, dateOf, dayOn, daySpan, dayTitle, dayWords, sayDate, seasonAfter, seasonOn } from '../src/rules/calendar.js';
import { YEAR } from '../src/rules/weather.js';

test('rok má 365 dní v ôsmich mesiacoch a každý deň vie svoj dátum', () => {
    assert.deepEqual([MONTHS.length, MONTHS.reduce((sum, { days }) => sum + days, 0)], [8, 365]);
    let day = 0;
    MONTHS.forEach(({ name, days }, turn) => {
        for (let inMonth = 1; inMonth <= days; inMonth += 1) {
            day += 1;
            const date = dateOf(day);
            assert.deepEqual([date.day, date.month.name, date.turn, dayOn(inMonth, name)], [inMonth, name, turn, day]);
        }
    });
    assert.deepEqual([sayDate(1), sayDate(344), sayDate(365)], ['1. Jarazrodu', '25. Zimyskonu', '46. Zimyskonu']);
    // Ďalší rok: mená mesiacov sa opakujú, poradie beží ďalej.
    assert.deepEqual([sayDate(366), dateOf(366).turn, sayDate(365 * 3 + 46), dateOf(365 * 3 + 46).turn], ['1. Jarazrodu', 8, '1. Jaraskonu', 25]);
});

test('deň bez čísla je prvý a bez kalendára ostáva „Den N“', () => {
    [undefined, null, '', 0, -4, 'x'].forEach(value => assert.equal(sayDate(value), '1. Jarazrodu'));
    assert.deepEqual([dayTitle('12', true), dayTitle(12), dayWords(12), dayWords(47, true), dayTitle()], ['12. Jarazrodu', 'Den 12', 'den 12', '2. Jaraskonu', 'Den 1']);
    assert.deepEqual([daySpan(3, 9), daySpan(3, 9, true), daySpan(44, 50, true)], ['Dny 3 až 9', '3. až 9. Jarazrodu', '44. Jarazrodu až 5. Jaraskonu']);
});

test('ročné obdobie sa mení s mesiacom, vnútri mesiaca platí to nastavené', () => {
    assert.deepEqual(MONTHS.map(({ name }) => YEAR.find(({ id }) => id === seasonOn(dayOn(1, name)).year).name), ['Časné jaro', 'Pozdní jaro', 'Léto', 'Léto', 'Časný podzim', 'Pozdní podzim', 'Zima', 'Zima']);
    MONTHS.forEach(({ name }) => assert.ok(SEASON_TYPES.some(({ id }) => id === seasonOn(dayOn(3, name)).season), name));
    const world = { calendar: true, day: dayOn(46, 'Zimyskon') };
    assert.deepEqual(seasonAfter(world, world.day + 1), { year: 'early_spring', season: seasonOn(1).season });
    assert.equal(seasonAfter(world, world.day - 1), null, 'v tom istom mesiaci sa nič nemení');
    assert.equal(seasonAfter({ day: world.day }, world.day + 1), null, 'družina bez kalendára si obdobie mení sama');
});

const { tale, day, known } = KORUNNI_SVEDCI;

test('Korunní svědci: príbeh je celý, v poradí a zmestí sa do spoločného listu', () => {
    assert.equal(new Set(tale.map(({ id }) => id)).size, tale.length);
    tale.forEach((entry, index) => {
        assert.ok(entry.text.trim() === entry.text && entry.text.length > 10 && entry.text.length <= LIMITS.text, entry.id);
        assert.ok(index === 0 || entry.day >= tale[index - 1].day, `${entry.id} je v poradí`);
        assert.doesNotMatch(entry.text, /[ľĺŕôä]/i, `${entry.id} je po česky`);
    });
    assert.ok(JSON.stringify({ list: tale }).length < LIMITS.doc / 10);
    assert.deepEqual([sayDate(known), sayDate(day)], ['25. Zimyskonu', '40. Zimyskonu']);
    assert.ok(tale.every(entry => entry.day <= known), 'dnešok je až za posledným zápisom');
    assert.deepEqual(chaptersOf(tale).map(({ month }) => month.name), MONTHS.map(({ name }) => name));
    assert.deepEqual(tale.filter(({ only }) => only).map(({ only }) => only), ['Wyrr']);
});

test('deň príbehu sa povie tak presne, ako ho denník pozná', () => {
    const on = dayOn(12, 'Zimyskon');
    assert.deepEqual([{}, { when: 'asi 12.' }, { when: '' }].map(more => dateOfTale({ day: on, ...more })), ['12. Zimyskonu', 'asi 12. Zimyskonu', 'Zimyskon']);
});

test('nové zápisy družiny idú na koniec svojho mesiaca, presuny vecí nie', () => {
    const log = [
        { id: 9, kind: 'note', day: 366, text: 'Nový rok', who: 'Jana' }, { id: 8, kind: 'move', day: 360, name: 'Lano' },
        { id: 7, kind: 'goal', day: 360, text: 'Najít brod', who: 'Petr' }, { id: 6, kind: 'note', day: 359, text: 'Stodola', who: 'Jana' }, { id: 5, kind: 'join', day: 359, who: 'Jana' }
    ];
    const told = [{ id: 'b', day: 344, text: 'Potom' }, { id: 'a', day: 320, text: 'Najprv' }];
    const read = (chapters) => chapters.map(({ month, turn, entries }) => [month.name, turn, ...entries.map(({ id, text }) => text || id)]);
    assert.deepEqual(read(chaptersOf(told, log)), [['Zimyskon', 7, 'Najprv', 'Potom', 'Stodola', 'Najít brod'], ['Jarazrod', 8, 'Nový rok']]);
    assert.deepEqual(chaptersOf(), []);
    // Znova založená družina: to isté čítanie, len už celé v príbehu.
    const whole = withNotes(told, log);
    assert.deepEqual(read(chaptersOf(whole)), read(chaptersOf(told, log)));
    assert.equal(new Set(whole.map(({ id }) => id)).size, 5);
});
