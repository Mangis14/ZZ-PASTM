/* Čo sa dá v appke spraviť, slovami, ktorými to hráč hľadá.
   layer = vrstva, view = stránka, register = záložka denníka, roll = rovno hod.
   hold = dáva zmysel, len keď má postava tvrz; party = len v družine; along = len
   keď s družinou ide aj otvorená postava; free = aj bez postavy (Vypravěč). */
import {
    Arrow, BedDouble, Blood, Bookmark, Castle, Coins, Crown, Dices, FlaskConical, Flag, Ghost, HeartPulse, Hourglass, Meat, Moon, PawPrint, Scroll, Shield, Skull, Snowflake,
    Sparkles, Star, Swords, Users, Wand2, Backpack, Wind, Gift, Lock, Package, Share2, Upload
} from '../ui/icons.jsx';

export const COMMANDS = [
    { id: 'hit', title: 'Zásah do těla', words: 'zranění poškození zbroj helma odečíst damage dostal ránu', icon: Shield, layer: ['hit'] },
    { id: 'critical', title: 'Kritické zranění', words: 'k66 vyřazený smrt tabulka crit', icon: Skull, layer: ['critical'] },
    { id: 'fear', title: 'Útok strachem', words: 'hrůza děs bystrost panika', icon: Ghost, layer: ['hit', { attribute: 'wits', damageType: 'fear' }] },
    { id: 'fight', title: 'Boj a kolo', words: 'iniciativa karta akce souboj', icon: Swords, view: 'fight' },
    { id: 'use', title: 'Použít věc z batohu', words: 'lektvar elixír mast vypít jed natřít lucerna svíčka pochodeň rozsvítit světlo jídlo baňka', icon: FlaskConical, layer: ['use'] },
    { id: 'effect', title: 'Dočasný účinek', words: 'bonus postih válečný pokřik inspirace trvání kolo směna čtvrtden pomoc', icon: Sparkles, layer: ['effect'] },
    { id: 'dice', title: 'Volný hod kostkami', words: 'k6 k8 k10 k12 k66 hod kostka', icon: Dices, layer: ['quick', { tab: 'free' }], free: true },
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
    { id: 'party', title: 'Družina', words: 'korunní svědci skupina parta spoluhráči ostatní společná karta online synchronizace vypravěč dm', icon: Users, view: 'party', free: true },
    { id: 'join', title: 'Přidat se k družině', words: 'pozvánka kód odkaz připojit online', icon: Users, layer: ['join'], free: true },
    { id: 'bring', title: 'Přivést postavu', words: 'přidat existující hotová stará appka záloha import načíst vložit družina', icon: Upload, layer: ['bring', { mine: true }], party: true, free: true },
    { id: 'give', title: 'Podat věc nebo mince', words: 'dát předat spoluhráč truhla poslat výměna', icon: Gift, layer: ['give'], along: true },
    { id: 'hand', title: 'Dát kořist družině', words: 'nález poklad odměna loot přidat předmět hráčům truhla', icon: Gift, layer: ['loot'], party: true, free: true },
    { id: 'carried', title: 'Kdo co nese', words: 'inventář batoh hledat ostatní družina truhla', icon: Package, layer: ['carried'], party: true, free: true },
    { id: 'privacy', title: 'Co o mně vidí ostatní', words: 'skrýt tajné soukromé viditelnost schovat věc inventář', icon: Lock, layer: ['privacy'], along: true },
    { id: 'invite', title: 'Pozvat do družiny', words: 'pozvánka qr kód odkaz další zařízení telefon počítač', icon: Share2, layer: ['invite'], party: true, free: true },
    { id: 'stronghold', title: 'Tvrz', words: 'hrad pevnost sídlo domov stavba stavět najatý žoldnéř strážný mzda pokladna sklad', icon: Castle, view: 'stronghold', free: true },
    { id: 'battle', title: 'Bitva o tvrz', words: 'obléhání obrana hradby útočníci vojsko výpad', icon: Castle, layer: ['battle'], hold: true },
    { id: 'week', title: 'Týden v tvrzi', words: 'výplata mzdy údržba výroba suroviny', icon: Hourglass, layer: ['week'], hold: true },
    { id: 'session', title: 'Konec sezení', words: 'zkušenosti otázky xp', icon: Flag, layer: ['session'] },
    { id: 'chronicle', title: 'Kronika', words: 'historie zápis log co se stalo příběh časová osa měsíc datum', icon: Scroll, view: 'chronicle', free: true },
    { id: 'arrows', title: 'Šípy a další zásoby', words: 'jídlo voda pochodně kostka zdroj', icon: Arrow, register: 'supplies' },
    { id: 'reputation', title: 'Reputace a bůh', words: 'pověst sláva hrdost tajemství', icon: Crown, register: 'about' },
    { id: 'arrange', title: 'Uspořádat záložky', words: 'pořadí skrýt deník', icon: Bookmark, layer: ['arrange'] }
];
