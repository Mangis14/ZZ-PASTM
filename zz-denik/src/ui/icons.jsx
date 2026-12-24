/* Ikony denníka ako React komponenty. Rozhranie (size, className, aria-*) je
   rovnaké ako mala pôvodná sada, takže sa v obrazovkách dajú použiť priamo. */
import React, { forwardRef, memo } from 'react';
import { GLYPHS } from './glyphs.js';

const make = (name) => {
    const paths = [].concat(GLYPHS[name] || GLYPHS.Circle);
    const Glyph = forwardRef(({ size = 24, className, strokeWidth, absoluteStrokeWidth, color, fill, stroke, title, ...rest }, ref) => (
        <svg
            ref={ref}
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={color || 'currentColor'}
            fillRule="evenodd"
            className={className}
            aria-hidden={rest['aria-label'] || title ? undefined : true}
            focusable="false"
            {...rest}
        >
            {title && <title>{title}</title>}
            {paths.map((path, index) => <path key={index} d={path} />)}
        </svg>
    ));
    Glyph.displayName = name;
    return memo(Glyph);
};

export const Activity = /*#__PURE__*/ make('Activity');
export const AlertTriangle = /*#__PURE__*/ make('AlertTriangle');
export const Anchor = /*#__PURE__*/ make('Anchor');
export const Armor = /*#__PURE__*/ make('Armor');
export const Arrow = /*#__PURE__*/ make('Arrow');
export const ArrowLeft = /*#__PURE__*/ make('ArrowLeft');
export const ArrowRight = /*#__PURE__*/ make('ArrowRight');
export const ArrowRightLeft = /*#__PURE__*/ make('ArrowRightLeft');
export const ArrowUpDown = /*#__PURE__*/ make('ArrowUpDown');
export const ArrowUpRight = /*#__PURE__*/ make('ArrowUpRight');
export const Award = /*#__PURE__*/ make('Award');
export const Backpack = /*#__PURE__*/ make('Backpack');
export const BedDouble = /*#__PURE__*/ make('BedDouble');
export const Blood = /*#__PURE__*/ make('Blood');
export const Blunt = /*#__PURE__*/ make('Blunt');
export const BookOpen = /*#__PURE__*/ make('BookOpen');
export const Bookmark = /*#__PURE__*/ make('Bookmark');
export const BookmarkPlus = /*#__PURE__*/ make('BookmarkPlus');
export const Boot = /*#__PURE__*/ make('Boot');
export const Bow = /*#__PURE__*/ make('Bow');
export const Brain = /*#__PURE__*/ make('Brain');
export const Bread = /*#__PURE__*/ make('Bread');
export const Calendar = /*#__PURE__*/ make('Calendar');
export const Castle = /*#__PURE__*/ make('Castle');
export const Check = /*#__PURE__*/ make('Check');
export const CheckCircle = /*#__PURE__*/ make('CheckCircle');
export const CheckCircle2 = /*#__PURE__*/ make('CheckCircle2');
export const ChevronDown = /*#__PURE__*/ make('ChevronDown');
export const ChevronLeft = /*#__PURE__*/ make('ChevronLeft');
export const ChevronRight = /*#__PURE__*/ make('ChevronRight');
export const ChevronUp = /*#__PURE__*/ make('ChevronUp');
export const Cigarette = /*#__PURE__*/ make('Cigarette');
export const Circle = /*#__PURE__*/ make('Circle');
export const CircleDollarSign = /*#__PURE__*/ make('CircleDollarSign');
export const ClipboardCheck = /*#__PURE__*/ make('ClipboardCheck');
export const Clock = /*#__PURE__*/ make('Clock');
export const CloudRain = /*#__PURE__*/ make('CloudRain');
export const Coins = /*#__PURE__*/ make('Coins');
export const Compass = /*#__PURE__*/ make('Compass');
export const CookingPot = /*#__PURE__*/ make('CookingPot');
export const Copy = /*#__PURE__*/ make('Copy');
export const Crosshair = /*#__PURE__*/ make('Crosshair');
export const Crown = /*#__PURE__*/ make('Crown');
export const Database = /*#__PURE__*/ make('Database');
export const Dice5 = /*#__PURE__*/ make('Dice5');
export const Dices = /*#__PURE__*/ make('Dices');
export const Download = /*#__PURE__*/ make('Download');
export const Droplets = /*#__PURE__*/ make('Droplets');
export const Eye = /*#__PURE__*/ make('Eye');
export const Filter = /*#__PURE__*/ make('Filter');
export const Fish = /*#__PURE__*/ make('Fish');
export const Fist = /*#__PURE__*/ make('Fist');
export const Flag = /*#__PURE__*/ make('Flag');
export const Flame = /*#__PURE__*/ make('Flame');
export const FlaskConical = /*#__PURE__*/ make('FlaskConical');
export const Gamepad2 = /*#__PURE__*/ make('Gamepad2');
export const Ghost = /*#__PURE__*/ make('Ghost');
export const Gift = /*#__PURE__*/ make('Gift');
export const GripVertical = /*#__PURE__*/ make('GripVertical');
export const Hammer = /*#__PURE__*/ make('Hammer');
export const HandCoins = /*#__PURE__*/ make('HandCoins');
export const Heart = /*#__PURE__*/ make('Heart');
export const HeartPulse = /*#__PURE__*/ make('HeartPulse');
export const Helmet = /*#__PURE__*/ make('Helmet');
export const History = /*#__PURE__*/ make('History');
export const Horn = /*#__PURE__*/ make('Horn');
export const HornOff = /*#__PURE__*/ make('HornOff');
export const Horse = /*#__PURE__*/ make('Horse');
export const Hourglass = /*#__PURE__*/ make('Hourglass');
export const Info = /*#__PURE__*/ make('Info');
export const LayoutDashboard = /*#__PURE__*/ make('LayoutDashboard');
export const Leaf = /*#__PURE__*/ make('Leaf');
export const Lock = /*#__PURE__*/ make('Lock');
export const Map = /*#__PURE__*/ make('Map');
export const Maximize2 = /*#__PURE__*/ make('Maximize2');
export const Meat = /*#__PURE__*/ make('Meat');
export const Menu = /*#__PURE__*/ make('Menu');
export const Minimize2 = /*#__PURE__*/ make('Minimize2');
export const Minus = /*#__PURE__*/ make('Minus');
export const Moon = /*#__PURE__*/ make('Moon');
export const Package = /*#__PURE__*/ make('Package');
export const PackagePlus = /*#__PURE__*/ make('PackagePlus');
export const PackageSearch = /*#__PURE__*/ make('PackageSearch');
export const PawPrint = /*#__PURE__*/ make('PawPrint');
export const PenLine = /*#__PURE__*/ make('PenLine');
export const Pencil = /*#__PURE__*/ make('Pencil');
export const PencilLine = /*#__PURE__*/ make('PencilLine');
export const Plus = /*#__PURE__*/ make('Plus');
export const RefreshCcw = /*#__PURE__*/ make('RefreshCcw');
export const RefreshCw = /*#__PURE__*/ make('RefreshCw');
export const RotateCcw = /*#__PURE__*/ make('RotateCcw');
export const Save = /*#__PURE__*/ make('Save');
export const Scroll = /*#__PURE__*/ make('Scroll');
export const Search = /*#__PURE__*/ make('Search');
export const Server = /*#__PURE__*/ make('Server');
export const Settings2 = /*#__PURE__*/ make('Settings2');
export const Share2 = /*#__PURE__*/ make('Share2');
export const Shield = /*#__PURE__*/ make('Shield');
export const ShieldAlert = /*#__PURE__*/ make('ShieldAlert');
export const Shirt = /*#__PURE__*/ make('Shirt');
export const ShoppingBag = /*#__PURE__*/ make('ShoppingBag');
export const ShoppingCart = /*#__PURE__*/ make('ShoppingCart');
export const Skull = /*#__PURE__*/ make('Skull');
export const Slash = /*#__PURE__*/ make('Slash');
export const Smile = /*#__PURE__*/ make('Smile');
export const Snowflake = /*#__PURE__*/ make('Snowflake');
export const Sparkles = /*#__PURE__*/ make('Sparkles');
export const Stab = /*#__PURE__*/ make('Stab');
export const Star = /*#__PURE__*/ make('Star');
export const Sun = /*#__PURE__*/ make('Sun');
export const Sunrise = /*#__PURE__*/ make('Sunrise');
export const Sunset = /*#__PURE__*/ make('Sunset');
export const Sword = /*#__PURE__*/ make('Sword');
export const Swords = /*#__PURE__*/ make('Swords');
export const Target = /*#__PURE__*/ make('Target');
export const Tent = /*#__PURE__*/ make('Tent');
export const Thermometer = /*#__PURE__*/ make('Thermometer');
export const Torch = /*#__PURE__*/ make('Torch');
export const Tower = /*#__PURE__*/ make('Tower');
export const Trash2 = /*#__PURE__*/ make('Trash2');
export const Undo = /*#__PURE__*/ make('Undo');
export const Unlock = /*#__PURE__*/ make('Unlock');
export const Upload = /*#__PURE__*/ make('Upload');
export const User = /*#__PURE__*/ make('User');
export const UserRound = /*#__PURE__*/ make('UserRound');
export const Users = /*#__PURE__*/ make('Users');
export const Utensils = /*#__PURE__*/ make('Utensils');
export const Wand2 = /*#__PURE__*/ make('Wand2');
export const Wind = /*#__PURE__*/ make('Wind');
export const Wine = /*#__PURE__*/ make('Wine');
export const Wing = /*#__PURE__*/ make('Wing');
export const Wrench = /*#__PURE__*/ make('Wrench');
export const X = /*#__PURE__*/ make('X');
export const Zap = /*#__PURE__*/ make('Zap');
