/* Čo sa dá v appke spraviť, slovami, ktorými to hráč hľadá.
   layer = vrstva, view = stránka, register = záložka denníka, roll = rovno hod.
   hold = dáva zmysel, len keď má postava tvrz. */
import {
    Arrow, BedDouble, Blood, Bookmark, Castle, Coins, Crown, Dices, FlaskConical, Flag, Ghost, HeartPulse, Hourglass, Meat, Moon, PawPrint, Scroll, Shield, Skull, Snowflake,
    Sparkles, Star, Swords, Users, Wand2, Backpack, Wind
} from '../ui/icons.jsx';

export const COMMANDS = [
    { id: 'hit', title: 'Zásah do těla', words: 'zranění poškození zbroj helma odečíst damage dostal ránu', icon: Shield, layer: ['hit'] },
    { id: 'critical', title: 'Kritické zranění', words: 'k66 vyřazený smrt tabulka crit', icon: Skull, layer: ['critical'] },
    { id: 'fear', title: 'Útok strachem', words: 'hrůza děs bystrost panika', icon: Ghost, layer: ['hit', { attribute: 'wits', damageType: 'fear' }] },
    { id: 'fight', title: 'Boj a kolo', words: 'iniciativa karta akce souboj', icon: Swords, view: 'fight' },
    { id: 'use', title: 'Použít věc z batohu', words: 'lektvar elixír mast vypít jed natřít lucerna svíčka pochodeň rozsvítit světlo jídlo baňka', icon: FlaskConical, layer: ['use'] },
    { id: 'effect', title: 'Dočasný účinek', words: 'bonus postih válečný pokřik inspirace trvání kolo směna čtvrtden pomoc', icon: Sparkles, layer: ['effect'] },
    { id: 'dice', title: 'Volný hod kostkami', words: 'k6 k8 k10 k12 k66 hod kostka', icon: Dices, layer: ['quick', { tab: 'free' }] },
    { id: 'rest', title: 'Odpočinek a spánek', words: 'krátký odpočinek čtvrtden vyspat obnovit', icon: BedDouble, layer: ['rest'] },
    { id: 'cook', title: 'Vaření a syrové jídlo', words: 'kuchař suroviny maso jíst', icon: Meat, layer: ['cook'] },
    { id: 'cast', title: 'Seslat kouzlo', words: 'magie vůle nehoda čarovat', icon: Wand2, layer: ['cast'] },
    { id: 'hunt', title: 'Lov', words: 'kořist zvěř past stopa kožky', icon: PawPrint, layer: ['hunt'] },
    {
        id: 'heal', title: 'Postavit vyřazeného', words: 'léčení první pomoc padlý kamarád druh zvednout síla obratnost', icon: HeartPulse,
        roll: { kind: 'skill', skill: 'healing', title: 'Postavit na nohy', resolveLabel: 'Hotovo', description: 'Kolik ⚔, tolik bodů se vyřazenému vrátí. Každý to smí zkusit jen jednou a v boji jen bez nepřítele na délku paže. Bystrost a Osobnost jde zvednout i Vystupováním.' }
    },
    { id: 'fall', title: 'Pád z výšky', words: 'spadl metry', icon: Wind, layer: ['hazard', { kind: 'fall' }] },
    { id: 'cold', title: 'Zima', words: 'prochladlý mráz výdrž', icon: Snowflake, layer: ['hazard', { kind: 'cold' }] },
    { id: 'poison', title: 'Otrava jedem', words: 'jed účinnost protijed', icon: Skull, layer: ['hazard', { kind: 'poison' }] },
    { id: 'disease', title: 'Nemoc', words: 'nákaza infekce nakažlivost', icon: Blood, layer: ['hazard', { kind: 'disease' }] },
    { id: 'dark', title: 'Ve tmě', words: 'tma noc běh cíl', icon: Moon, layer: ['hazard', { kind: 'dark' }] },
    { id: 'water', title: 'Ve vodě', words: 'topení plavat dech', icon: Hourglass, layer: ['hazard', { kind: 'water' }] },
    { id: 'pay', title: 'Zaplatit', words: 'peníze měšec stříbro zlato utratit', icon: Coins, layer: ['money', { mode: 'pay' }] },
    { id: 'loot', title: 'Rozdělit kořist', words: 'peníze družina podíl', icon: Users, layer: ['money', { mode: 'split' }] },
    { id: 'load', title: 'Nosnost', words: 'váha přetížení zátěž batoh', icon: Backpack, layer: ['load'] },
    { id: 'advance', title: 'Utratit zkušenosti', words: 'dovednost talent učení zlepšit xp', icon: Star, layer: ['advance'] },
    { id: 'stronghold', title: 'Tvrz', words: 'hrad pevnost sídlo domov stavba stavět najatý žoldnéř strážný mzda pokladna sklad', icon: Castle, view: 'stronghold' },
    { id: 'battle', title: 'Bitva o tvrz', words: 'obléhání obrana hradby útočníci vojsko výpad', icon: Castle, layer: ['battle'], hold: true },
    { id: 'week', title: 'Týden v tvrzi', words: 'výplata mzdy údržba výroba suroviny', icon: Hourglass, layer: ['week'], hold: true },
    { id: 'session', title: 'Konec sezení', words: 'zkušenosti otázky xp', icon: Flag, layer: ['session'] },
    { id: 'chronicle', title: 'Kronika', words: 'historie zápis log co se stalo', icon: Scroll, view: 'chronicle' },
    { id: 'arrows', title: 'Šípy a další zásoby', words: 'jídlo voda pochodně kostka zdroj', icon: Arrow, register: 'supplies' },
    { id: 'reputation', title: 'Reputace a bůh', words: 'pověst sláva hrdost tajemství', icon: Crown, register: 'about' },
    { id: 'arrange', title: 'Uspořádat záložky', words: 'pořadí skrýt deník', icon: Bookmark, layer: ['arrange'] }
];
