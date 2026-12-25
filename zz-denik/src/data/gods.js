/* Bohovia Zapovězených zemí – mená a znaky z dokumentu Bohové.docx. */
import had from '../assets/gods/had.png';
import krkavec from '../assets/gods/krkavec.png';
import rez from '../assets/gods/rez-a-hema.png';
import kolos from '../assets/gods/kolos.png';
import jil from '../assets/gods/jil.png';
import kvile from '../assets/gods/kvile.png';
import vlna from '../assets/gods/vlna.png';
import chodec from '../assets/gods/chodec.png';
import roh from '../assets/gods/roh.png';

export const GODS = [
    { id: 'Had', sign: had },
    { id: 'Krkavec', sign: krkavec },
    { id: 'Rez a Héma', sign: rez },
    { id: 'Kolos', sign: kolos },
    { id: 'Jíl', sign: jil },
    { id: 'Kvíle', sign: kvile },
    { id: 'Vlna', sign: vlna },
    { id: 'Chodec v temnotách', sign: chodec },
    { id: 'Roh', sign: roh }
];
export const godByName = (name) => GODS.find(god => god.id === name) || null;
