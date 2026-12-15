
import React, { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { X } from 'lucide-react';

import Toaster from './components/common/Toast';
import { ConfirmHost, confirmAction } from './components/common/ConfirmDialog';

import Header from './components/layout/Header';
import BottomNav from './components/layout/BottomNav';
import MenuDrawer from './components/layout/MenuDrawer';
import CharacterSheet from './components/CharacterSheet';
import useDialog from './hooks/useDialog';
import { registerBackHandler, syncSystemBars, exitApp, isNativePlatform } from './native/platform';
import { TALENTS_DATA } from './data/talents_data';
import { calculateAttackDamage, clearPreparedCombatEffects, parseCombatValue } from './utils/combat';
import { createPoisonInventoryItem } from './utils/poisons';
import { getTalentRank } from './utils/talents';
import { advanceStoredWeatherQuarterDay } from './utils/time';
import { KIN_TALENTS } from './data/kin_talents';
import { hasPsychicPower, syncKinTalents } from './utils/kin';
import { stackWeight } from './utils/items';
import { applyCraftResult, planCraft } from './utils/crafting';
import { formatQty } from './utils/format';
import { clampCharacterResources, clampExperience, clampWillpower, gainWillpower, WILLPOWER_MAX } from './utils/resources';
import {
  defaultEquipTarget, emptyItem, equipItem, gearSkillModifiers, getSlotItem, isEmptyItem,
  itemFromCatalog, migrateCharacter, putInInventory, wearGear, SCHEMA_VERSION
} from './utils/gear';

const countGearBanes = (results) => (results?.gear || []).filter(die => die.val === 1).length;
import { formatCoins, payFromPurse, priceToCopper } from './utils/money';

const LEGACY_BACKUP_KEY = 'fl_characters_backup_v1';

/* Denník je domovská obrazovka a načítava sa hneď; ostatné sekcie
   a veľké modály sa doťahujú až pri prvom použití — skracuje to
   štart aplikácie na slabších zariadeniach. Chunk-y sú lokálne
   v APK, takže prvé otvorenie je prakticky okamžité. */
const ZboziSection = lazy(() => import('./ZboziSection'));
const TalentsSection = lazy(() => import('./TalentsSection'));
const SpellsSection = lazy(() => import('./SpellsSection'));
const WeatherSection = lazy(() => import('./WeatherSection'));
const DiceRollerModal = lazy(() => import('./DiceRollerModal'));
const CriticalInjuryModal = lazy(() => import('./CriticalInjuryModal'));
const CharacterCreationWizard = lazy(() => import('./components/CharacterCreationWizard'));
const DataManagementModal = lazy(() => import('./components/DataManagementModal'));
const RulesReferenceModal = lazy(() => import('./components/RulesReferenceModal'));

const SectionFallback = () => (
  <div className="flex justify-center py-16" role="status" aria-label="Načítám sekci">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-fl-paper border-t-fl-primary" aria-hidden="true" />
  </div>
);

// --- DEFINÍCIE A DÁTA (MUSIA BYŤ NA ZAČIATKU) ---

const defaultCharacter = {
  id: null,
  lastSaved: null,
  name: '',
  kin: '',
  profession: '',
  attributes: {
    strength: { current: 0, max: 0 },
    agility: { current: 0, max: 0 },
    wits: { current: 0, max: 0 },
    empathy: { current: 0, max: 0 }
  },
  conditions: {
    hungry: false, thirsty: false, sleepy: false, cold: false
  },
  skills: {
    might: 0, endurance: 0, melee: 0, crafting: 0,
    stealth: 0, sleightOfHand: 0, move: 0, marksmanship: 0,
    scouting: 0, lore: 0, survival: 0, insight: 0,
    manipulation: 0, performance: 0, healing: 0, animalHandling: 0
  },
  talents: [], // Array of objects { id, name, rank, description }
  spells: [],  // Array of objects { id, name, rank, range, duration, ingredient, description, school }
  // Zbrane, zbroj aj batoh držia rovnaký tvar predmetu (utils/gear.js).
  weapons: Array.from({ length: 3 }, () => emptyItem('weapon')),
  armor: emptyItem('armor'),
  helmet: emptyItem('helmet'),
  shield: emptyItem('shield'),
  inventory: [], // batoh je zoznam predmetov bez prázdnych riadkov
  consumables: { food: 0, water: 0, arrows: 0, torches: 0, alcohol: 0, tobacco: 0, rawFood: 0 },
  money: { gold: 0, silver: 0, copper: 0 },
  experience: 0,
  willpower: 0,
  talentState: {
    isBerserking: false,
    berserkerUsedThisFight: false,
    painResistUsesThisFight: 0,
    fearWillpowerUsedThisFight: false,
    cookMealUsedThisQuarterDay: false,
    bonusCombatActions: 0,
    bonusCombatActionTalentId: '',
    extraAttackReady: false,
    ignoreArmorNextMelee: false,
    pendingAttackBonus: 0,
    pendingAttackBonusLabel: '',
    pendingAttackTalentId: '',
    lastAttackSummary: ''
  },
  luckUsedThisQuarterDay: false,
  timeOfDay: 0, // 0=Ráno, 1=Den, 2=Večer, 3=Noc
  criticalInjuries: [], // Array of { description, lethal, healingTime }
  mounts: [], // Array of { name, encumbranceLimit, inventory: [] }
  notes: ''
};

const ALL_TALENTS = [...(TALENTS_DATA.profession || []), ...(TALENTS_DATA.general || []), ...KIN_TALENTS];

/* Nová postava: hlboká kópia predvolenej postavy s vlastnými ID predmetov. */
const createDefaultCharacter = () => ({
  ...JSON.parse(JSON.stringify(defaultCharacter)),
  schemaVersion: SCHEMA_VERSION,
  weapons: Array.from({ length: 3 }, () => emptyItem('weapon')),
  armor: emptyItem('armor'),
  helmet: emptyItem('helmet'),
  shield: emptyItem('shield'),
  inventory: []
});

/* Zlúči uloženú alebo importovanú postavu s predvolenou schémou, opraví
   staré talenty a prevedie výbavu na jednotný tvar predmetu. */
const normalizeCharacter = (oldChar) => {
  const merged = createDefaultCharacter();
  if (!oldChar) return merged;

  Object.keys(oldChar).forEach(k => {
    if (oldChar[k] && typeof oldChar[k] === 'object' && !Array.isArray(oldChar[k])) {
      merged[k] = { ...merged[k], ...oldChar[k] };
    } else if (oldChar[k] !== undefined) {
      merged[k] = oldChar[k];
    }
  });
  // Rodové talenty dřív nesly vymyšlené názvy a popisy – srovnáme je s Průvodcem hráče.
  // Cesta zlata byla z pravidel odstraněna; postavy ji mají jako Cestu pokladu.
  if (Array.isArray(merged.talents)) {
    merged.talents = merged.talents.map(talent => {
      if (talent?.id === 'path_of_gold') {
        const treasure = ALL_TALENTS.find(item => item.id === 'kupec-cesta-pokladu');
        const rank = Math.max(1, Math.min(3, Number(talent.rank) || 1));
        return {
          ...talent,
          id: 'kupec-cesta-pokladu',
          name: 'Cesta pokladu',
          description: treasure?.ranks?.[rank - 1]?.description || talent.description
        };
      }
      const kinTalent = KIN_TALENTS.find(item => item.id === talent?.id);
      return kinTalent
        ? { ...talent, name: kinTalent.name, description: kinTalent.ranks[0].description }
        : talent;
    });
  }
  // Verzia schémy sa berie z uloženej postavy, nie z predvolenej.
  const migrated = migrateCharacter({ ...merged, schemaVersion: oldChar.schemaVersion });
  // Batoh je zoznam predmetov – prázdne riadky zo starších verzií sa vynechajú.
  // Vůle a Zkušenosti majú pevný strop (utils/resources.js) – orežú sa aj staré/importované hodnoty.
  return clampCharacterResources({
    ...migrated,
    inventory: (migrated.inventory || []).filter(item => !isEmptyItem(item))
  });
};

const THEME_META_COLORS = { light: '#fdfaf3', dark: '#1a2030' };

const getInitialDarkMode = () => {
  const stored = localStorage.getItem('fl_theme');
  if (stored) return stored === 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
};

// --- VÝBER SPÔSOBU VYTVORENIA POSTAVY ---

const NewCharacterChoiceDialog = ({ onClose, onWizard, onBlank }) => {
  const panelRef = useDialog(onClose);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4"
      style={{ paddingTop: 'calc(var(--safe-top) + 1rem)' }}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fl-new-char-title"
        className="relative w-full max-w-md max-h-full overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-fl-primary/60 bg-fl-card p-6 shadow-2xl outline-none animate-in fade-in slide-in-from-bottom-8 duration-300 sm:rounded-2xl sm:border-b sm:slide-in-from-bottom-0 sm:zoom-in-95 sm:duration-200"
        style={{ paddingBottom: 'max(1.5rem, var(--safe-bottom))' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-fl-border sm:hidden" aria-hidden="true" />
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 id="fl-new-char-title" className="font-serif text-2xl font-bold text-fl-primary">Nová postava</h2>
            <p className="mt-1 text-sm text-fl-text-muted">Vyberte způsob vytvoření postavy.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 -mt-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-fl-text-muted transition-colors hover:bg-fl-paper hover:text-fl-primary active:bg-fl-paper"
            aria-label="Zavřít"
          >
            <X size={22} />
          </button>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onWizard}
            className="w-full rounded-xl border border-fl-primary bg-fl-primary p-4 text-left font-bold text-fl-bg shadow-sm transition-all hover:bg-fl-primary-hover active:scale-[0.98]"
          >
            Tvorba postavy krok za krokem
            <span className="mt-1 block text-xs font-normal opacity-80">
              Průvodce vlastnostmi, dovednostmi, talenty a výstrojí.
            </span>
          </button>
          <button
            type="button"
            onClick={onBlank}
            className="w-full rounded-xl border border-fl-border bg-fl-paper p-4 text-left font-bold text-fl-surface transition-all hover:border-fl-primary active:scale-[0.98]"
          >
            Prázdná postava
            <span className="mt-1 block text-xs font-normal text-fl-text-muted">
              Všechny hodnoty doplníte ručně v deníku.
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

// --- HLAVNÝ KOMPONENT APP ---

const App = () => {
  const [char, setChar] = useState(defaultCharacter);
  const [savedChars, setSavedChars] = useState({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [toast, setToast] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showDiceModal, setShowDiceModal] = useState(false);
  const [initialDice, setInitialDice] = useState(null);
  const [showCritModal, setShowCritModal] = useState(false);
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);
  const [showCreationWizard, setShowCreationWizard] = useState(false);
  const [showNewCharChoice, setShowNewCharChoice] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [currentView, setCurrentViewRaw] = useState('sheet');
  const toastTimer = useRef(null);
  const exitConfirmOpen = useRef(false);
  const strengthTriggerOpen = useRef(false);
  // Vždy aktuálna postava – výsledok hodu (napr. výroba) sa vyhodnocuje až neskôr.
  const charRef = useRef(char);
  charRef.current = char;

  const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDarkMode ? THEME_META_COLORS.dark : THEME_META_COLORS.light);
    syncSystemBars(isDarkMode);
  }, [isDarkMode]);

  // Voľba sa ukladá len pri ručnom prepnutí; bez nej aplikácia
  // živo sleduje systémový svetlý/tmavý režim.
  const toggleTheme = () => {
    const next = !isDarkMode;
    localStorage.setItem('fl_theme', next ? 'dark' : 'light');
    setIsDarkMode(next);
  };

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const followSystem = (event) => {
      if (!localStorage.getItem('fl_theme')) setIsDarkMode(event.matches);
    };
    media.addEventListener('change', followSystem);
    return () => media.removeEventListener('change', followSystem);
  }, []);

  const refs = {
    profile: useRef(null),
    money: useRef(null),
    attributes: useRef(null),
    skills: useRef(null),
    combat: useRef(null),
    inventory: useRef(null),
    consumables: useRef(null),
    talents: useRef(null),
    notes: useRef(null)
  };

  const setCurrentView = (newView) => {
    if (newView === currentView) return;
    setCurrentViewRaw(newView);
  };

  // Systémové Späť na koreni aplikácie (keď nie je otvorený žiadny dialóg):
  // 1. odskrolovaná stránka → najprv návrat úplne hore,
  // 2. iná sekcia → návrat na denník,
  // 3. denník hore → potvrdenie a úplné ukončenie aplikácie.
  const viewRef = useRef(currentView);
  viewRef.current = currentView;
  useEffect(() => registerBackHandler(() => {
    if (window.scrollY > 10) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    }
    if (viewRef.current !== 'sheet') {
      setCurrentViewRaw('sheet');
      return true;
    }
    if (!isNativePlatform) return false;
    if (exitConfirmOpen.current) return true;
    exitConfirmOpen.current = true;
    (async () => {
      try {
        const confirmed = await confirmAction({
          title: 'Ukončit aplikaci?',
          message: 'Všechny postavy jsou uložené v zařízení.',
          confirmLabel: 'Ukončit',
          cancelLabel: 'Zůstat'
        });
        if (confirmed) exitApp();
      } finally {
        exitConfirmOpen.current = false;
      }
    })();
    return true;
  }), []);

  useEffect(() => {
    const saved = localStorage.getItem('fl_characters');

    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Pred prvou migráciou na jednotný tvar predmetu odložíme pôvodné dáta
        // (dajú sa stiahnuť v Správe dát).
        const needsMigration = Object.values(parsed).some(entry => Number(entry?.schemaVersion) < SCHEMA_VERSION || entry?.schemaVersion === undefined);
        if (needsMigration && !localStorage.getItem(LEGACY_BACKUP_KEY)) {
          localStorage.setItem(LEGACY_BACKUP_KEY, saved);
        }
        const migratedChars = {};
        Object.keys(parsed).forEach(id => {
          migratedChars[id] = normalizeCharacter(parsed[id]);
        });
        setSavedChars(migratedChars);

        const lastId = localStorage.getItem('fl_last_char_id');
        if (lastId && migratedChars[lastId]) {
          setChar(migratedChars[lastId]);
        } else {
          setChar(normalizeCharacter({}));
        }
      } catch(e) {
        console.error("Local storage corruption", e);
        showToast("Chyba při načítání postavy z paměti!", 'error');
      }
    }
    setIsLoaded(true);
  }, []);

  // Rodový talent se postavě přiřazuje automaticky podle vyplněného rodu.
  useEffect(() => {
    if (!isLoaded) return;
    setChar(prev => {
      const talents = syncKinTalents(prev);
      return talents === prev.talents ? prev : { ...prev, talents };
    });
  }, [isLoaded, char.kin, char.talents]);

  const savedCharacterCount = Object.keys(savedChars).length;

  useEffect(() => {
    if (isLoaded && savedCharacterCount === 0 && !char.id) {
      setShowNewCharChoice(true);
    }
  }, [isLoaded, savedCharacterCount, char.id]);

  useEffect(() => {
    if (isLoaded && char.id) {
      setIsSaving(true);
      const timer = setTimeout(() => {
        const updated = { ...savedChars, [char.id]: { ...char, lastSaved: Date.now() } };
        setSavedChars(updated);
        localStorage.setItem('fl_characters', JSON.stringify(updated));
        localStorage.setItem('fl_last_char_id', char.id);
        setIsSaving(false);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [char, isLoaded]);

  const showToast = (msg, type = 'success', action = null) => {
    clearTimeout(toastTimer.current);
    setToast({ message: msg, type, action });
    // S akciou (napr. Vrátit) necháme viac času na reakciu
    toastTimer.current = setTimeout(() => setToast(null), action ? 5000 : 3000);
  };

  const dismissToast = () => {
    clearTimeout(toastTimer.current);
    setToast(null);
  };

  const createNewDirect = () => {
    const newChar = {
      ...createDefaultCharacter(),
      id: Date.now().toString(),
      lastSaved: Date.now()
    };
    setChar(newChar);
    setSavedChars(prev => ({ ...prev, [newChar.id]: newChar }));
    setShowNewCharChoice(false);
    setShowMenu(false);
    showToast("Nová prázdná postava vytvořena");
  };

  const createNew = () => {
    setShowMenu(false);
    setShowNewCharChoice(true);
  };

  const createFromWizard = (newChar) => {
    const completedChar = {
      ...normalizeCharacter(newChar),
      id: newChar.id || Date.now().toString(),
      lastSaved: Date.now()
    };

    setChar(completedChar);
    setSavedChars(prev => {
      const updated = { ...prev, [completedChar.id]: completedChar };
      localStorage.setItem('fl_characters', JSON.stringify(updated));
      return updated;
    });
    localStorage.setItem('fl_last_char_id', completedChar.id);
    setCurrentView('sheet');
    setShowCreationWizard(false);
    showToast(`Postava ${completedChar.name || 'Bezejmenný'} vytvořena!`);
  };

  const loadChar = (id) => {
    setChar(savedChars[id]);
    setShowMenu(false);
    showToast("Postava načtena");
  };

  const deleteChar = async (id, e) => {
    e.stopPropagation();
    const target = savedChars[id];
    const confirmed = await confirmAction({
      title: `Smazat postavu ${target?.name || 'Bezejmenný'}?`,
      message: 'Postava bude trvale odstraněna z tohoto zařízení.',
      confirmLabel: 'Smazat',
      danger: true
    });
    if (!confirmed) return;

    const newSaved = { ...savedChars };
    delete newSaved[id];
    setSavedChars(newSaved);
    localStorage.setItem('fl_characters', JSON.stringify(newSaved));
    showToast('Postava smazána');
    if (char.id === id) createNew();
  };

  const importAllCharacters = (rawData) => {
    // Zálohy z 1.8.x sa pri importe prevedú na jednotný tvar predmetu.
    const data = Object.fromEntries(
      Object.entries(rawData || {}).map(([id, entry]) => [id, normalizeCharacter(entry)])
    );
    setSavedChars(data);
    localStorage.setItem('fl_characters', JSON.stringify(data));

    // Switch to first character in imported database if any
    const firstId = Object.keys(data)[0];
    if (firstId && data[firstId]) {
      setChar(data[firstId]);
      localStorage.setItem('fl_last_char_id', firstId);
    }

    setShowDataModal(false);
    showToast("Záloha všech postav obnovena!");
  };

  const importSingleCharacter = (newChar) => {
    let finalId = newChar.id || Date.now().toString();

    // Check if ID collision exists
    if (savedChars[finalId]) {
      finalId = Date.now().toString();
    }

    const mergedChar = {
      ...normalizeCharacter(newChar),
      id: finalId,
      lastSaved: Date.now()
    };

    setSavedChars(prev => {
      const updated = { ...prev, [finalId]: mergedChar };
      localStorage.setItem('fl_characters', JSON.stringify(updated));
      return updated;
    });

    setChar(mergedChar);
    localStorage.setItem('fl_last_char_id', finalId);

    setShowDataModal(false);
    showToast(`Postava ${mergedChar.name || 'Bezejmenný'} importována!`);
  };

  const setFieldValue = (path, value) => {
    setChar(prev => {
      const parts = path.split('.');
      const newChar = { ...prev };
      let current = newChar;
      let source = prev;
      for (let i = 0; i < parts.length - 1; i++) {
        const key = parts[i];
        const nextSource = source?.[key];
        current[key] = Array.isArray(nextSource) ? [...nextSource] : { ...(nextSource || {}) };
        current = current[key];
        source = nextSource;
      }
      // Vůle a Zkušenosti nikdy neprekročia strop ani neklesnú pod 0.
      current[parts[parts.length - 1]] = path === 'willpower'
        ? clampWillpower(value)
        : path === 'experience'
          ? clampExperience(value)
          : value;
      return newChar;
    });
  };

  const updateField = async (path, value) => {
    const changesStrength = path === 'attributes.strength' || path === 'attributes.strength.current';
    const previousStrength = Number(char.attributes?.strength?.current) || 0;
    const nextStrength = path === 'attributes.strength'
      ? Number(value?.current) || 0
      : path === 'attributes.strength.current'
        ? Number(value) || 0
        : previousStrength;

    if (!changesStrength || previousStrength <= 0 || nextStrength !== 0 || strengthTriggerOpen.current) {
      setFieldValue(path, value);
      return;
    }

    strengthTriggerOpen.current = true;
    try {
      const berserkerRank = getTalentRank(char, 'berserker');
      const painResistantRank = getTalentRank(char, 'odolny_proti_bolesti');
      const talentState = char.talentState || {};

      if (berserkerRank > 0 && !talentState.berserkerUsedThisFight) {
        const activateBerserker = await confirmAction({
          title: 'Aktivovat běsnění Berserkra?',
          message: `Síla klesla na 0. Obnovíš si ${berserkerRank} bod${berserkerRank === 1 ? '' : 'y'} Síly, získáš +1 ke zranění zblízka a nebudeš moci používat Manipulaci.`,
          confirmLabel: 'Aktivovat',
          cancelLabel: painResistantRank > 0 ? 'Jiná možnost' : 'Zůstat vyřazen'
        });

        if (activateBerserker) {
          setChar(prev => {
            const max = Number(prev.attributes?.strength?.max) || berserkerRank;
            return {
              ...prev,
              attributes: {
                ...prev.attributes,
                strength: {
                  ...(path === 'attributes.strength' ? value : prev.attributes.strength),
                  current: Math.min(max, berserkerRank)
                }
              },
              talentState: {
                ...prev.talentState,
                isBerserking: true,
                berserkerUsedThisFight: true
              }
            };
          });
          showToast(`Berserker aktivován: Síla obnovena na ${berserkerRank}.`, 'info');
          return;
        }
      }

      const painUses = Math.max(0, Number(talentState.painResistUsesThisFight) || 0);
      const canUsePainResistance = painResistantRank > 0 && (painResistantRank >= 2 || painUses < 1);
      if (canUsePainResistance) {
        const activatePainResistance = await confirmAction({
          title: 'Použít Odolnost proti bolesti?',
          message: 'Síla zůstane na 1 místo vyřazení.',
          confirmLabel: 'Zůstat na 1 Síle',
          cancelLabel: 'Zůstat vyřazen'
        });

        if (activatePainResistance) {
          setChar(prev => ({
            ...prev,
            attributes: {
              ...prev.attributes,
              strength: {
                ...(path === 'attributes.strength' ? value : prev.attributes.strength),
                current: 1
              }
            },
            talentState: {
              ...prev.talentState,
              painResistUsesThisFight: (Number(prev.talentState?.painResistUsesThisFight) || 0) + 1
            }
          }));
          showToast('Odolnost proti bolesti tě udržela na 1 Síle.', 'info');
          return;
        }
      }

      setFieldValue(path, value);
    } finally {
      strengthTriggerOpen.current = false;
    }
  };

  /* Pridá predmet do batohu. Prijme úplný predmet (utils/gear) aj starý zápis
     { name, weight } – chýbajúce polia doplní. */
  const addItemToInventory = (item, { silent = false } = {}) => {
    if (!item?.name?.trim()) return;
    setChar(prev => putInInventory(prev, item).char);
    if (!silent) showToast(`Přidáno: ${item.name}`);
  };

  /* Úprava postavy čistou funkciou (presuny výbavy medzi batohom a slotmi). */
  const updateChar = (updater) => setChar(prev => updater(prev));

  /* Zboží → Koupit & Vybavit: zaplatí katalógovú cenu z mešca a nasadí predmet.
     Pôvodný kus zo slotu ide celý do batohu; pri plných slotoch zbraní ide
     nová zbraň do batohu. */
  const buyAndEquip = (catalogItem) => {
    const cost = priceToCopper(catalogItem?.price);
    const payment = payFromPurse(char.money, cost);
    if (!payment.ok) {
      showToast(`Nedostatek peněz – chybí ${formatCoins(payment.missing)}.`, 'error');
      return false;
    }

    const item = itemFromCatalog(catalogItem);
    const target = defaultEquipTarget(char, item);
    const displaced = target ? getSlotItem(char, target) : null;

    setChar(prev => {
      const paid = { ...prev, money: payment.money };
      const nextTarget = defaultEquipTarget(paid, item);
      if (!nextTarget) return putInInventory(paid, item).char;
      return equipItem(paid, item, nextTarget).char;
    });

    const paidText = cost > 0 ? ` Zaplaceno ${formatCoins(cost)}.` : '';
    if (!target) {
      showToast(`Sloty zbraní jsou plné – ${item.name} je v batohu.${paidText}`, 'info');
    } else if (displaced && !isEmptyItem(displaced)) {
      showToast(`${item.name} nasazeno, ${displaced.name} přesunuto do batohu.${paidText}`);
    } else {
      showToast(`${item.name} nasazeno.${paidText}`);
    }
    return true;
  };

  /* Výber výbavy (slot alebo batoh): predmet z katalógu kúpený alebo zdarma.
     target = slot, kam sa nasadí (pôvodný kus ide do batohu); bez target do batohu. */
  const acquireCatalogItem = (catalogItem, { pay = false, target = null } = {}) => {
    const cost = pay ? priceToCopper(catalogItem?.price) : 0;
    const payment = payFromPurse(char.money, cost);
    if (!payment.ok) {
      showToast(`Nedostatek peněz – chybí ${formatCoins(payment.missing)}.`, 'error');
      return false;
    }
    const item = itemFromCatalog(catalogItem);
    setChar(prev => {
      const paid = cost > 0 ? { ...prev, money: payment.money } : prev;
      return target ? equipItem(paid, item, target).char : putInInventory(paid, item).char;
    });
    const paidText = cost > 0 ? ` Zaplaceno ${formatCoins(cost)}.` : '';
    showToast(`${item.name} ${target ? 'nasazeno' : 'v batohu'}.${paidText}`);
    return true;
  };

  /* Košík v Zboží: zaplatí dohodnutú (alebo katalógovú) cenu a pridá predmety do batohu. */
  const buyToInventory = (catalogItems, cost) => {
    const payment = payFromPurse(char.money, cost);
    if (!payment.ok) {
      showToast(`Nedostatek peněz – chybí ${formatCoins(payment.missing)}.`, 'error');
      return false;
    }
    setChar(prev => catalogItems.reduce(
      (acc, catalogItem) => putInInventory(acc, itemFromCatalog(catalogItem)).char,
      { ...prev, money: payment.money }
    ));
    showToast(`Nakoupeno ${catalogItems.length} ks${cost > 0 ? ` za ${formatCoins(cost)}` : ''}.`);
    return true;
  };

  const learnTalent = (talentDefinition) => {
    setChar(prev => {
      const talents = Array.isArray(prev.talents) ? prev.talents : [];
      const existingTalent = talents.find(talent => talent.id === talentDefinition.id);
      const fullTalent = ALL_TALENTS.find(talent => talent.id === talentDefinition.id) || talentDefinition;
      const maxRank = fullTalent?.ranks?.length || existingTalent?.rank || 1;

      if (!existingTalent) {
        const firstRank = fullTalent?.ranks?.[0];
        showToast('Pridané do denníka!');
        return {
          ...prev,
          talents: [
            ...talents,
            {
              id: fullTalent.id,
              name: fullTalent.name,
              rank: 1,
              description: firstRank?.description || fullTalent.description || '',
              profession: fullTalent.profession
            }
          ]
        };
      }

      if (existingTalent.rank >= maxRank) {
        showToast('Tento talent už ovládaš naplno.', 'info');
        return prev;
      }

      const nextRank = existingTalent.rank + 1;
      const nextRankData = fullTalent?.ranks?.[nextRank - 1];

      showToast('Úroveň talentu zvýšená!');
      return {
        ...prev,
        talents: talents.map(talent =>
          talent.id === existingTalent.id
            ? {
                ...talent,
                rank: nextRank,
                description: nextRankData?.description || talent.description,
                profession: fullTalent.profession || talent.profession
              }
            : talent
        )
      };
    });
  };

  const learnSpell = (spellDefinition) => {
    setChar(prev => {
      const spells = Array.isArray(prev.spells) ? prev.spells : [];

      if (spells.some(spell => spell.id === spellDefinition.id)) {
        showToast('Toto kúzlo už máš v denníku.', 'info');
        return prev;
      }

      showToast('Pridané do denníka!');
      return {
        ...prev,
        spells: [
          ...spells,
          {
            id: spellDefinition.id,
            name: spellDefinition.name,
            rank: spellDefinition.rank,
            range: spellDefinition.range,
            duration: spellDefinition.duration,
            ingredient: spellDefinition.ingredient,
            description: spellDefinition.description,
            school: spellDefinition.school || spellDefinition._school
          }
        ]
      };
    });
  };

  // Odstránenie slotu inventára s možnosťou vrátenia cez toast
  // (rýchlejšie než potvrdzovací dialóg, bez rizika straty dát).
  const removeInventorySlot = (index) => {
    const removed = char.inventory[index];
    const newInv = [...char.inventory];
    newInv.splice(index, 1);
    updateField('inventory', newInv);

    if (removed?.name?.trim()) {
      showToast(`Odstraněno: ${removed.name}`, 'info', {
        label: 'Vrátit',
        onAction: () => setChar(prev => {
          const restored = [...prev.inventory];
          restored.splice(Math.min(index, restored.length), 0, removed);
          return { ...prev, inventory: restored };
        })
      });
    }
  };

  // Zápis hodeného kritického zranenia priamo do denníka postavy
  const saveCriticalInjury = (injury) => {
    setChar(prev => ({
      ...prev,
      criticalInjuries: [...(prev.criticalInjuries || []), injury]
    }));
    showToast('Zranění zapsáno do deníku');
  };

  const markLuckUsed = () => {
    setChar(prev => ({ ...prev, luckUsedThisQuarterDay: true }));
  };

  const advanceQuarterDay = () => {
    const nextTimeOfDay = ((Number(char.timeOfDay) || 0) + 1) % 4;
    setChar(prev => ({
      ...prev,
      timeOfDay: nextTimeOfDay,
      luckUsedThisQuarterDay: false,
      talentState: {
        ...clearPreparedCombatEffects(prev.talentState),
        cookMealUsedThisQuarterDay: false
      }
    }));
    advanceStoredWeatherQuarterDay(nextTimeOfDay);
    showToast('Začal nový čtvrtden. Čtvrtdenní použití a připravené efekty byly obnoveny.', 'info');
  };

  const resetFight = () => {
    setChar(prev => ({
      ...prev,
      talentState: {
        ...clearPreparedCombatEffects(prev.talentState),
        isBerserking: false,
        berserkerUsedThisFight: false,
        painResistUsesThisFight: 0,
        fearWillpowerUsedThisFight: false
      }
    }));
    showToast('Začal nový boj. Bojové talenty jsou znovu připravené.', 'info');
  };

  const endBerserking = () => {
    setChar(prev => ({
      ...prev,
      talentState: { ...prev.talentState, isBerserking: false }
    }));
    showToast('Běsnění ukončeno.', 'info');
  };

  const receiveFearAttack = () => {
    setChar(prev => {
      const fearlessRank = getTalentRank(prev, 'nebojacny');
      const alreadyGainedWillpower = Boolean(prev.talentState?.fearWillpowerUsedThisFight);

      if (fearlessRank >= 4 && !alreadyGainedWillpower) {
        const gain = gainWillpower(prev.willpower, 1);
        showToast(
          gain.capped
            ? `Nebojácný: Vůle je na maximu (${WILLPOWER_MAX}), bod vůle navíc propadá.`
            : 'Nebojácný: za první útok strachem získáváš 1 bod vůle.',
          'info'
        );
        return {
          ...prev,
          willpower: gain.value,
          talentState: { ...prev.talentState, fearWillpowerUsedThisFight: true }
        };
      }

      showToast(
        fearlessRank >= 1
          ? 'Útok strachem zaznamenán. Můžeš hodit obranu pomocí Osobnosti.'
          : 'Útok strachem zaznamenán.',
        'info'
      );
      return prev;
    });
  };

  const performCoupDeGrace = async () => {
    const coldBloodedRank = getTalentRank(char, 'chladnokrevny');

    const finishCoupDeGrace = (requiresCost) => {
      setChar(prev => {
        if (requiresCost && (Number(prev.willpower) || 0) < 1) {
          showToast('Rána z milosti vyžaduje 1 bod vůle.', 'error');
          return prev;
        }

        const empathy = prev.attributes?.empathy || { current: 0, max: 0 };
        const currentEmpathy = Number(empathy.current) || 0;
        const maxEmpathy = Number(empathy.max) || 0;
        const nextEmpathy = coldBloodedRank >= 3
          ? Math.min(maxEmpathy, currentEmpathy + 1)
          : requiresCost
            ? Math.max(0, currentEmpathy - 1)
            : currentEmpathy;

        showToast(
          coldBloodedRank >= 3
            ? 'Chladnokrevný: rána z milosti obnovila 1 bod Osobnosti.'
            : 'Rána z milosti provedena.',
          'info'
        );

        return {
          ...prev,
          willpower: requiresCost ? clampWillpower((Number(prev.willpower) || 0) - 1) : prev.willpower,
          attributes: {
            ...prev.attributes,
            empathy: { ...empathy, current: nextEmpathy }
          }
        };
      });
    };

    if (coldBloodedRank < 1) {
      if ((Number(char.willpower) || 0) < 1) {
        showToast('Rána z milosti vyžaduje 1 bod vůle.', 'error');
        return;
      }
      startRoll(Number(char.attributes?.empathy?.current) || 0, 0, 0, {
        title: 'Rána z milosti',
        description: 'Potřebuješ alespoň jeden úspěch. Při úspěchu utratíš 1 vůli a utrpíš 1 zranění Osobnosti.',
        resolveLabel: 'Vyhodnotit ránu z milosti',
        onResolve: (successes) => {
          if (successes < 1) {
            showToast('Rána z milosti se nezdařila.', 'error');
            return;
          }
          finishCoupDeGrace(true);
        }
      });
      return;
    }

    const requiresCost = coldBloodedRank === 1;
    const confirmed = await confirmAction({
      title: 'Provést ránu z milosti?',
      message: requiresCost
        ? 'Chladnokrevný umožní automatický úspěch. Akce utratí 1 vůli a způsobí 1 zranění Osobnosti.'
        : coldBloodedRank >= 3
          ? 'Akce je automatická, bez ceny, a obnoví 1 bod Osobnosti.'
          : 'Akce je automatická, bez ceny a bez zranění Osobnosti.',
      confirmLabel: 'Provést',
      cancelLabel: 'Zrušit',
      danger: true
    });
    if (confirmed) finishCoupDeGrace(requiresCost);
  };

  const clearForgottenTalentEffects = (talentId, nextRank = 0) => {
    setChar(prev => {
      const talentState = prev.talentState || {};
      const clearsPendingAttack = talentState.pendingAttackTalentId === talentId;
      const clearsBonusActions = talentState.bonusCombatActionTalentId === talentId;
      const clearsBladeRankOne = talentId === 'path_of_the_blade' && nextRank < 1;
      const clearsBladeRankTwo = talentId === 'path_of_the_blade' && nextRank < 2;

      if (!clearsPendingAttack && !clearsBonusActions && !clearsBladeRankOne && !clearsBladeRankTwo) {
        return prev;
      }

      return {
        ...prev,
        talentState: {
          ...talentState,
          ...(clearsPendingAttack
            ? { pendingAttackBonus: 0, pendingAttackBonusLabel: '', pendingAttackTalentId: '' }
            : {}),
          ...(clearsBonusActions
            ? { bonusCombatActions: 0, bonusCombatActionTalentId: '' }
            : {}),
          ...(clearsBladeRankOne ? { ignoreArmorNextMelee: false } : {}),
          ...(clearsBladeRankTwo ? { extraAttackReady: false } : {})
        }
      };
    });
  };

  const activateBladeCombatOption = (option) => {
    const bladeRank = getTalentRank(char, 'path_of_the_blade');
    const requiredRank = option === 'ignore-armor' ? 1 : 2;
    if (bladeRank < requiredRank) return;
    if ((Number(char.willpower) || 0) < 1) {
      showToast('Na použití Cesty ostří potřebuješ 1 bod vůle.', 'error');
      return;
    }

    setChar(prev => ({
      ...prev,
      willpower: clampWillpower((Number(prev.willpower) || 0) - 1),
      talentState: {
        ...prev.talentState,
        ...(option === 'ignore-armor'
          ? { ignoreArmorNextMelee: true }
          : { extraAttackReady: true })
      }
    }));
    showToast(
      option === 'ignore-armor'
        ? 'Cesta ostří: příští útok zblízka ignoruje zbroj.'
        : 'Cesta ostří: útok navíc je připraven.',
      'info'
    );
  };

  /* Kostky dovednosti po modifikátorech nasazené zbroje (např. MRŠTNOST −1). */
  const skillDiceFor = (skillKey) => Math.max(
    0,
    (Number(char.skills?.[skillKey]) || 0) + (gearSkillModifiers(char)[skillKey] || 0)
  );

  const performCombatAttack = ({ weaponIndex, type }) => {
    const weapon = char.weapons?.[weaponIndex];
    if (!weapon?.name?.trim()) {
      showToast('Nejdřív vyber vybavenou zbraň.', 'error');
      return;
    }

    const melee = type !== 'ranged';
    const talentState = char.talentState || {};
    const ignoreArmor = melee && Boolean(talentState.ignoreArmorNextMelee);
    const pendingBonus = Math.max(0, Number(talentState.pendingAttackBonus) || 0);
    const pendingLabel = talentState.pendingAttackBonusLabel || '';
    const berserkerBonus = melee && talentState.isBerserking ? 1 : 0;
    const usesExtraAttack = Boolean(talentState.extraAttackReady);
    const usesBonusAction = !usesExtraAttack && (Number(talentState.bonusCombatActions) || 0) > 0;
    const attributeKey = melee ? 'strength' : 'agility';
    const skillKey = melee ? 'melee' : 'marksmanship';

    setChar(prev => ({
      ...prev,
      talentState: {
        ...prev.talentState,
        ignoreArmorNextMelee: ignoreArmor ? false : prev.talentState?.ignoreArmorNextMelee,
        pendingAttackBonus: 0,
        pendingAttackBonusLabel: '',
        pendingAttackTalentId: '',
        extraAttackReady: usesExtraAttack ? false : prev.talentState?.extraAttackReady,
        bonusCombatActions: usesBonusAction
          ? Math.max(0, (Number(prev.talentState?.bonusCombatActions) || 0) - 1)
          : Number(prev.talentState?.bonusCombatActions) || 0
      }
    }));

    startRoll(
      Number(char.attributes?.[attributeKey]?.current) || 0,
      skillDiceFor(skillKey),
      Math.max(0, parseCombatValue(weapon.bonus)),
      {
        title: `${melee ? 'Útok zblízka' : 'Střelecký útok'}: ${weapon.name}`,
        description: [
          ignoreArmor ? 'Útok ignoruje zbroj.' : '',
          pendingBonus ? `${pendingLabel || 'Talent'}: +${pendingBonus} ke zranění.` : '',
          berserkerBonus ? 'Běsnění: +1 ke zranění.' : '',
          usesExtraAttack ? 'Spotřebovává připravený útok navíc.' : usesBonusAction ? 'Spotřebovává bonusovou bojovou akci.' : ''
        ].filter(Boolean).join(' '),
        resolveLabel: 'Vyhodnotit útok',
        onResolve: (successes, results, pushed) => {
          const damage = calculateAttackDamage({
            successes,
            weaponDamage: weapon.damage,
            pendingBonus,
            berserkerBonus
          });
          const wear = pushed ? countGearBanes(results) : 0;
          const summary = [
            successes < 1
              ? `${weapon.name}: útok minul.`
              : `${weapon.name}: ${successes} úspěchů, zranění ${damage}${ignoreArmor ? ', ignoruje zbroj' : ''}.`,
            wear > 0 ? `Zbraň poškozena o ${wear}.` : ''
          ].filter(Boolean).join(' ');
          setChar(prev => {
            const worn = wearGear(prev, { slot: 'weapons', index: weaponIndex }, wear);
            return { ...worn, talentState: { ...worn.talentState, lastAttackSummary: summary } };
          });
          showToast(summary, successes < 1 ? 'error' : 'info');
        }
      }
    );
  };

  /* Krytí (odrážení) štítem nebo zbraní: Síla + Boj zblízka + bonus výbavy.
     Při tlačení snižuje každá jednička na kostce vybavení bonus použité výbavy. */
  const performParry = ({ source, weaponIndex = 0 }) => {
    const target = source === 'shield' ? { slot: 'shield' } : { slot: 'weapons', index: weaponIndex };
    const item = getSlotItem(char, target);
    if (!item || isEmptyItem(item)) {
      showToast(source === 'shield' ? 'Nemáš nasazený štít.' : 'Nejdřív vyber vybavenou zbraň.', 'error');
      return;
    }
    const gearValue = source === 'shield' ? item.rating : item.bonus;

    startRoll(
      Number(char.attributes?.strength?.current) || 0,
      skillDiceFor('melee'),
      Math.max(0, parseCombatValue(gearValue)),
      {
        title: `Krytí: ${item.name}`,
        description: 'Každý úspěch navíc odrazí část útoku podle pravidel krytí. Při tlačení jedničky na kostkách vybavení poškodí použitou výbavu.',
        resolveLabel: 'Vyhodnotit krytí',
        onResolve: (successes, results, pushed) => {
          const wear = pushed ? countGearBanes(results) : 0;
          setChar(prev => wearGear(prev, target, wear));
          showToast(
            `${item.name}: ${successes < 1 ? 'krytí se nezdařilo' : `krytí s ${successes} úspěchy`}${wear > 0 ? `, výbava poškozena o ${wear}` : ''}.`,
            successes < 1 ? 'error' : 'info'
          );
        }
      }
    );
  };

  /* Výroba z katalógu (okno výroby v Zboží): Síla + Řemesla + kocka talentu.
     Po hode sa plán prepočíta s najnovšou postavou a výsledok sa zapíše do batohu. */
  const craftItem = (recipe, options = {}) => {
    const { catalog, quantity, choices, substitutes, quality, fuel, manualOk } = options;
    const planOptions = { recipe, catalog, quantity, choices, substitutes, quality, fuel, manualOk };
    const plan = planCraft({ ...planOptions, char: charRef.current });
    if (!plan.canCraft) {
      showToast(plan.reasons[0] || 'Na výrobu nemáš vše potřebné.', 'error');
      return;
    }
    const name = recipe?.Předmět || recipe?.name || 'předmět';
    const perItem = plan.components
      .map(component => `${formatQty(component.needPerItem)} ${component.manual ? component.label : (component.usedMaterial || '').toLocaleLowerCase('cs')}`)
      .join(', ');
    const description = [
      perItem ? `Na kus: ${perItem}.` : '',
      `Nejvýš ${plan.maxCraftable} ks – každý úspěch navíc = další kus.`,
      plan.fuel ? `Palivo: ${plan.fuel.material.toLocaleLowerCase('cs')} (spálí se vždy).` : '',
      plan.timeText ? `Čas na kus: ${plan.timeText}.` : '',
      'Při neúspěchu suroviny zůstanou.'
    ].filter(Boolean).join(' ');

    startRoll(plan.dice.base, plan.dice.skill, plan.dice.gear, {
      d8: plan.dice.d8,
      d10: plan.dice.d10,
      d12: plan.dice.d12,
      title: `Výroba: ${name}`,
      description,
      resolveLabel: 'Dokončit výrobu',
      onResolve: (successes) => {
        const latest = charRef.current;
        const latestPlan = planCraft({ ...planOptions, char: latest });
        const result = applyCraftResult({ char: latest, plan: latestPlan, recipe, successes });
        setChar(result.char);
        showToast(result.message, result.crafted > 0 ? 'success' : 'error');
      }
    });
  };

  const applyTalentAction = (action) => {
    if (action?.type === 'poison-roll') {
      const rank = Math.max(1, Math.min(3, Number(action.rank) || 1));
      const usesHealing = action.skill === 'healing';
      const skillKey = usesHealing ? 'healing' : 'crafting';
      const attributeKey = usesHealing ? 'empathy' : 'strength';
      const skillBonus = rank === 2 ? 1 : 0;

      startRoll(
        Number(char.attributes?.[attributeKey]?.current) || 0,
        (Number(char.skills?.[skillKey]) || 0) + skillBonus,
        0,
        {
          d8: rank >= 3 ? 1 : 0,
          title: 'Výroba jedu',
          description: `Hod na ${usesHealing ? 'Léčení' : 'Řemesla'}. První úspěch vytvoří jed o účinnosti 3, každý další ji zvýší o 1.`,
          resolveLabel: 'Dokončit výrobu',
          onResolve: (successes) => {
            if (successes < 1) {
              showToast('Výroba jedu se nezdařila.', 'error');
              return;
            }
            const potency = 3 + Math.max(0, successes - 1);
            addItemToInventory(createPoisonInventoryItem({ type: action.poisonType, potency }));
          }
        }
      );
      return;
    }

    setChar(prev => {
      const spent = Math.max(0, Number(action?.spent) || 0);
      if (spent < 1 || spent > (Number(prev.willpower) || 0)) {
        showToast('Na použití talentu nemáš dost vůle.', 'error');
        return prev;
      }

      if (action.type === 'money') {
        const currency = action.currency === 'gold' ? 'gold' : 'silver';
        const amount = Math.max(0, Number(action.amount) || 0);
        showToast(`${action.actionLabel || 'Talent'} přidal ${amount} ${currency === 'gold' ? 'zlatých' : 'stříbrných'}.`);
        return {
          ...prev,
          willpower: clampWillpower((Number(prev.willpower) || 0) - spent),
          money: { ...prev.money, [currency]: (Number(prev.money?.[currency]) || 0) + amount }
        };
      }

      if (action.type === 'item' && action.item?.name) {
        const entry = { name: action.item.name, weight: Number(action.item.weight) || 0 };
        showToast(`${action.actionLabel || 'Talent'} našel: ${entry.name}`);
        return putInInventory({ ...prev, willpower: clampWillpower((Number(prev.willpower) || 0) - spent) }, entry).char;
      }

      if (action.type === 'poison') {
        const entry = createPoisonInventoryItem({
          type: action.poisonType,
          potency: action.amount,
          quickApply: Boolean(action.quickApply)
        });
        showToast(`${action.actionLabel || 'Talent'} vytvořil: ${entry.name}`);
        return putInInventory({ ...prev, willpower: clampWillpower((Number(prev.willpower) || 0) - spent) }, entry).char;
      }

      if (action.type === 'heal') {
        let remaining = Math.max(0, Number(action.amount) || 0);
        const attributes = { ...prev.attributes };
        let healed = 0;

        Object.entries(action.healing || {}).forEach(([key, requested]) => {
          if (!attributes[key] || remaining <= 0) return;
          const current = Number(attributes[key].current) || 0;
          const max = Number(attributes[key].max) || 0;
          const amount = Math.min(
            remaining,
            Math.max(0, Number(requested) || 0),
            Math.max(0, max - current)
          );
          if (amount <= 0) return;
          attributes[key] = { ...attributes[key], current: current + amount };
          remaining -= amount;
          healed += amount;
        });

        if (healed < 1) {
          showToast('Nebyl vybrán žádný bod vlastnosti k obnovení.', 'error');
          return prev;
        }

        showToast(`${action.actionLabel || 'Talent'} obnovil ${healed} bodů vlastnosti.`);
        return { ...prev, willpower: clampWillpower((Number(prev.willpower) || 0) - spent), attributes };
      }

      if (action.type === 'effect') {
        const amount = Math.max(0, Number(action.amount) || 0);
        const attackBonusActions = new Set([
          'blade-damage',
          'knight-damage',
          'arrow-damage',
          'dexterity-damage',
          'shadows-damage',
          'hound-damage',
          'killer-damage'
        ]);

        if (attackBonusActions.has(action.actionId)) {
          showToast(`${action.actionLabel || 'Talent'} připravil +${amount} ke zranění příštího útoku.`, 'info');
          return {
            ...prev,
            willpower: clampWillpower((Number(prev.willpower) || 0) - spent),
            talentState: {
              ...prev.talentState,
              pendingAttackBonus: (Number(prev.talentState?.pendingAttackBonus) || 0) + amount,
              pendingAttackBonusLabel: action.actionLabel || 'Talent',
              pendingAttackTalentId: action.talentId || ''
            }
          };
        }

        if (action.actionId === 'fate-actions') {
          showToast(`Zpomalení času přidalo ${amount} bojových akcí.`, 'info');
          return {
            ...prev,
            willpower: clampWillpower((Number(prev.willpower) || 0) - spent),
            talentState: {
              ...prev.talentState,
              bonusCombatActions: (Number(prev.talentState?.bonusCombatActions) || 0) + amount,
              bonusCombatActionTalentId: action.talentId || ''
            }
          };
        }

        const result = action.resultLabel ? `: ${amount} ${action.resultLabel}` : '';
        showToast(`${action.actionLabel || 'Talent'}${result}.`, 'info');
        return { ...prev, willpower: clampWillpower((Number(prev.willpower) || 0) - spent) };
      }

      return prev;
    });
  };

  const spendWillpowerForBargain = (spent, discountPercent, talentName = 'Cesta pokladu') => {
    const safeSpent = Math.max(1, Math.min(4, Number(spent) || 0));
    if (safeSpent > (Number(char.willpower) || 0)) {
      showToast('Na smlouvání nemáš dost vůle.', 'error');
      return false;
    }

    setChar(prev => ({ ...prev, willpower: clampWillpower((Number(prev.willpower) || 0) - safeSpent) }));
    showToast(`${talentName}: cena snížena o ${discountPercent} %.`, 'info');
    return true;
  };

  const updateDeep = (section, index, field, value) => {
    setChar(prev => {
      if (index === null) { // For armor, helmet, shield which are objects, not arrays
        return { ...prev, [section]: { ...prev[section], [field]: value } };
      }
      const newArr = [...prev[section]];
      newArr[index] = { ...newArr[index], [field]: value };
      return { ...prev, [section]: newArr };
    });
  };

  const scrollToSection = (key) => {
    setCurrentView('sheet');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('fl:navigate-sheet-section', { detail: { section: key } }));
      window.setTimeout(() => {
        const target = refs[key]?.current;
        if (!target) return;

        const headerHeight = document.querySelector('[data-mobile-header]')?.getBoundingClientRect().height || 0;
        const offset = headerHeight + 12;
        const absoluteTop = target.getBoundingClientRect().top + window.scrollY - offset;

        window.scrollTo({
          top: Math.max(0, absoluteTop),
          behavior: 'smooth'
        });
      }, 100);
    }, currentView === 'sheet' ? 0 : 180);
  };

  const totalWeight = useMemo(() => {
    let w = 0;
    (char.weapons || []).forEach(i => { w += stackWeight(i); });
    (char.inventory || []).forEach(i => { w += stackWeight(i); });
    ['armor', 'helmet', 'shield'].forEach(k => { w += stackWeight(char[k]); });
    return w;
  }, [char]);

  const soumarTalent = (Array.isArray(char.talents) ? char.talents : []).find(talent =>
    talent.id === 'soumar' || talent.name?.toLocaleLowerCase('cs-CZ') === 'soumar'
  );
  const soumarRank = Number(soumarTalent?.rank || 0);
  const soumarEncumbranceBonus = soumarRank >= 3 ? 10 : soumarRank === 2 ? 5 : soumarRank === 1 ? 2 : 0;
  const manyThingsTalent = (Array.isArray(char.talents) ? char.talents : []).find(talent =>
    talent.id === 'path_of_many_things' || talent.name?.toLocaleLowerCase('cs-CZ') === 'cesta mnoha věcí'
  );
  const manyThingsRank = Number(manyThingsTalent?.rank || 0);
  const encumbranceLimit = (char.attributes.strength.max * 2) + soumarEncumbranceBonus;
  const isOverencumbered = totalWeight > encumbranceLimit;

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-fl-paper-bright text-fl-primary">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-fl-paper border-t-fl-primary" aria-hidden="true" />
        <p className="font-serif text-lg font-bold" role="status">Načítám deník…</p>
      </div>
    );
  }

  const startRoll = (base = 0, skill = 0, gear = 0, options = {}) => {
    setInitialDice({ base, skill, gear, ...options });
    setShowDiceModal(true);
  };

  return (
    <div className="min-h-screen bg-fl-bg text-fl-surface font-sans selection:bg-fl-primary selection:text-white">
      <ConfirmHost />
      {toast && (
        <Toaster
          message={toast.message}
          type={toast.type}
          action={toast.action ? {
            label: toast.action.label,
            onAction: () => {
              dismissToast();
              toast.action.onAction();
            }
          } : null}
        />
      )}
      <Suspense fallback={null}>
        {showDiceModal && <DiceRollerModal initialRoll={initialDice} onClose={() => setShowDiceModal(false)} />}
        {showCritModal && (
          <CriticalInjuryModal
            char={char}
            onClose={() => setShowCritModal(false)}
            onSaveInjury={char.id ? saveCriticalInjury : null}
            onUseLuck={markLuckUsed}
          />
        )}
        {showDataModal && (
          <DataManagementModal
            char={char}
            savedChars={savedChars}
            onClose={() => setShowDataModal(false)}
            onImportAll={importAllCharacters}
            onImportSingle={importSingleCharacter}
            showToast={showToast}
          />
        )}
        {showRulesModal && (
          <RulesReferenceModal onClose={() => setShowRulesModal(false)} />
        )}
        {showCreationWizard && (
          <CharacterCreationWizard
            onComplete={createFromWizard}
            onClose={() => setShowCreationWizard(false)}
            showToast={showToast}
          />
        )}
      </Suspense>
      {showNewCharChoice && (
        <NewCharacterChoiceDialog
          onClose={() => setShowNewCharChoice(false)}
          onWizard={() => {
            setShowNewCharChoice(false);
            setShowCreationWizard(true);
          }}
          onBlank={createNewDirect}
        />
      )}

      <Header
        char={char}
        updateField={updateField}
        toggleMenu={() => setShowMenu(!showMenu)}
        isSaving={isSaving}
        totalWeight={totalWeight}
        encumbranceLimit={encumbranceLimit}
        isOverencumbered={isOverencumbered}
        onNavigate={scrollToSection}
      />

      {showMenu && (
        <MenuDrawer
          onClose={() => setShowMenu(false)}
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
          savedChars={savedChars}
          currentCharId={char.id}
          onCreateNew={createNew}
          onLoadChar={loadChar}
          onDeleteChar={deleteChar}
          onOpenCrit={() => { setShowCritModal(true); setShowMenu(false); }}
          onOpenDice={() => { setInitialDice(null); setShowDiceModal(true); setShowMenu(false); }}
          onOpenWeather={() => { setCurrentView('weather'); setShowMenu(false); }}
          onOpenRules={() => { setShowRulesModal(true); setShowMenu(false); }}
          onOpenData={() => { setShowDataModal(true); setShowMenu(false); }}
        />
      )}

      {/* MAIN CONTENT */}
      <main className="max-w-3xl mx-auto space-y-6 min-h-[80vh] main-content-layout">
        <div key={currentView} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
        <Suspense fallback={<SectionFallback />}>
        {currentView === 'sheet' ? (
            <CharacterSheet
            char={char}
            updateField={updateField}
            updateDeep={updateDeep}
            addItemToInventory={addItemToInventory}
            updateChar={updateChar}
            onAcquireCatalogItem={acquireCatalogItem}
            removeInventorySlot={removeInventorySlot}
            onRoll={startRoll}
            onParry={performParry}
            onApplyStrengthDamage={(amount) => {
              const current = Number(char.attributes?.strength?.current) || 0;
              updateField('attributes.strength.current', Math.max(0, current - Math.max(0, Number(amount) || 0)));
            }}
            skillModifiers={gearSkillModifiers(char)}
            refs={refs}
            scrollToSection={scrollToSection}
            setCurrentView={setCurrentView}
            onModalStateChange={setIsSheetModalOpen}
            onApplyTalentAction={applyTalentAction}
            onResetFight={resetFight}
            onAdvanceQuarterDay={advanceQuarterDay}
            onTalentRankChanged={clearForgottenTalentEffects}
            onEndBerserking={endBerserking}
            onReceiveFearAttack={receiveFearAttack}
            onCoupDeGrace={performCoupDeGrace}
            onOpenCriticalTable={() => setShowCritModal(true)}
            onActivateBladeOption={activateBladeCombatOption}
            onCombatAttack={performCombatAttack}
            totalWeight={totalWeight}
            encumbranceLimit={encumbranceLimit}
            isOverencumbered={isOverencumbered}
          />
        ) : currentView === 'zbozi' ? (
          <ZboziSection
            addItemToInventory={addItemToInventory}
            equipItem={buyAndEquip}
            onBuyToInventory={buyToInventory}
            char={char}
            onBargain={spendWillpowerForBargain}
            manyThingsCharacterRank={manyThingsRank}
            willpower={Number(char.willpower) || 0}
            psychicPower={hasPsychicPower(char)}
            onCraft={craftItem}
          />
        ) : currentView === 'talents' ? (
          <TalentsSection char={char} onLearnTalent={learnTalent} />
        ) : currentView === 'spells' ? (
          <SpellsSection char={char} onLearnSpell={learnSpell} />
        ) : (
          <WeatherSection />
        )}
        </Suspense>
        </div>
      </main>

      <BottomNav activeSection={currentView} onSectionChange={setCurrentView} hidden={showMenu} />
    </div>
  );
};

export default App;
