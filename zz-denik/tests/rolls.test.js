/* Čo si rýchly hod pamätá, keď sa na jednom telefóne striedajú postavy. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { char, play } from './play.js';
import { openRoll, recentRolls } from '../src/state/actions/rolls.js';
import { openCharacter } from '../src/state/characters.js';

const skills = () => recentRolls().map(({ request }) => request.skill);

test('každá postava má svoje posledné štyri hody', () => {
    play();
    const first = char().id;
    ['lore', 'move', 'stealth', 'scouting', 'healing', 'move'].forEach(skill => openRoll({ kind: 'skill', skill }));
    assert.deepEqual(skills(), ['move', 'healing', 'scouting', 'stealth']);
    play();
    assert.deepEqual(skills(), []);
    openRoll({ kind: 'skill', skill: 'insight' });
    // Hod s následkami sa neopakuje.
    openRoll({ kind: 'skill', skill: 'crafting' }, { onResolve: () => {} });
    assert.deepEqual(skills(), ['insight']);
    openCharacter(first);
    assert.deepEqual(skills(), ['move', 'healing', 'scouting', 'stealth']);
});
