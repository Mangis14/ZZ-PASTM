# Changelog

All notable changes to this project will be documented in this file.

## [2.1.0] - 2026-12-24

The party plays together: a shared party card synced live between phones, browsers and the Vypravěč, on a server that runs for free on Cloudflare. Playing alone works as before and sends nothing anywhere.

### Added
- **Party card** (Družina): camp scene with the coats of arms of everybody, who is at the table right now, attributes, conditions and the activity of the current quarter of the day. Who joins without a character makes one right there or brings one they already have.
- **Bringing a character** (Přivést postavu) while founding or joining a party, from the party card and from Lidé: one saved in this device, or one from the old app or another device as copied text or a file. From a backup with more characters the player picks who goes along; what the others may see is offered right after.
- **Shared world**: day, quarter, season, weather and terrain for everybody. Moving the time plays the quarter out on every device (rest, hunger, light, healing), also for those who come back online later, and can be taken back. The party can leave time and weather to the Vypravěč only.
- **Shared progress**: tasks with counters, a common chest with things and coins, a stronghold run by the whole party and a chronicle that writes itself and takes notes from anybody.
- **Korunní svědci**: the group's own party can be founded ready-made. It brings the date, the season and the story so far, eight months in 107 entries retold from the group's diary. Characters, tasks and things are left to the players.
- **Story by months** (Kronika → Družina): the story the party came with and everything it writes down since, a chapter for every month. Entries can be corrected or crossed out; what a single character lived through stays covered until tapped, except for that player and the Vypravěč.
- **Calendar**: such a party counts days by the eight months of the Ravenlands (365 days, 1. Jarazrodu to 46. Zimyskonu), shown everywhere instead of the day number. A new month changes the season for everybody.
- **Giving**: hand over things and coins to another character or the chest, split loot equally among everybody at once; the server does both sides in one step.
- **Vypravěč**: works without a character, sees whole characters including inventories, hands out loot (secretly too), keeps private notes, moves time and invites or removes people. There can be more than one.
- **Privacy**: every item can be seen by the party, only by the Vypravěč or only by its owner. The same goes for the whole backpack, coins, dark secret, relationships and notes. The server never sends hidden things to other players. "Ukázat, jak mě vidí" shows the character through the eyes of the others.
- **Kdo co nese**: one search through all backpacks and the chest.
- **Invitations** by link, QR code or a 16-character code, without accounts and passwords; another device of the same player, and a return code for a lost phone (issuing one is written to the common chronicle).
- **Playing without signal**: changes wait in the device and are merged field by field and item by item later; contributions to tasks, store room and treasury add up.
- **Server** (`server/`, Cloudflare Workers + Durable Objects with SQLite) that also serves the web version from the same address; `npm run deploy`, steps in the README.
- Invitations open the installed Android app (`com.zz.denik2://pozvanka`). Opened inside Messenger or a similar app they warn that the journal would stay in that window and copy the link for the browser; on iPhone they explain the home screen.

### Changed
- Books, goods, rules and dice can be used without a character, for the Vypravěč or before the first character is made.
- Loading characters says where the old app and another device keep the backup, takes a copied one straight from the clipboard when the browser allows it and explains a damaged one next to the field.
- The web version asks search engines not to index it.
- The offline copy of the web version is downloaded in the background after the page has opened, a few files at a time, so an invitation opens at once.
- The build on GitHub also tries the party server, and the Android emulators join a party and play with a Vypravěč live.
- Native shell updated to Capacitor 8.4.3, which fixes a security issue of its local server ([GHSA-rvm3-566m-v7fv](https://github.com/advisories/GHSA-rvm3-566m-v7fv)).

### Fixed
- App-icon shortcuts are looked up in a fixed list instead of by any name from the address (CodeQL).
- The offline copy also opens on hosts that redirect `index.html` to `/`, such as Cloudflare, and never keeps an error page under the name of another file.

## [2.0.0] - 2026-12-24

The app was rebuilt from the ground up: new look, new rules core, new state layer. Characters, chronicle, settings, prices and backups from older versions carry over; the original data is kept and can be saved under Postavy → "Data ze staré verze".

### Added
- **Rules core** (`src/rules/`, pure functions with tests) with a fixed order of precedence: the group's homebrew rules → the group's talents, spells and goods → the Player's Handbook. Every modifier, table and rule card names its source (Domácí, Talent, Příručka, Výbava) and automatic bonuses can be switched off in the roll.
- **Rolls**: tapping a skill, weapon or activity prepares the whole pool (attribute, skill, gear, artifact and talent dice, injuries, darkness, temporary effects), shows the chance of success before the roll and after pushing, and applies the outcome: damage from pushing, gear wear, willpower, spent supplies. Free pool, single dice, k66, recent rolls, roll without setup ("Házet hned"), shake to roll.
- **3D dice** in plain WebGL without a library, with a flat variant for older phones and for reduced motion.
- **Fight page**: initiative cards, slow and fast actions per round, attacks for the weapons in hand, off-hand, shield and ambush attacks, charge on foot and mounted, parry, dodge, fear attacks, incoming hit with armor and helmet (the player splits the damage), broken state, critical injuries with the group's tables, healing time and lethal countdown. Disarming and shoving use the weapon's dice, a war bow asks for enough Síla, and a weapon marked X in the goods table says so.
- **Journey page**: day dial with quarters, weather and season, terrain and hexes, light sources that burn down, food, water and sleep of the day, marching, watch, camp, foraging, hunting (tracks, prey, traps), fishing, exploring and their mishaps; cold, falling, drowning, darkness, poison (round by round, also outside a fight) and disease. Being broken by hunger, thirst, cold or disease gives no critical injury, but says what it threatens with.
- **Stronghold** (Knihy → Tvrz): founding by rolls or buying, the 33 functions and 18 kinds of hirelings of the handbook plus own buildings, materials, tools and building time, store room, treasury, herds, weekly wages, upkeep, production and events, sieges and battles round by round, reputation from buildings and willpower for a day at home. The diary remembers when the party was away, so each closed week knows whether the stronghold stood unguarded. The picture grows with what stands and follows the time of day, season and weather.
- **Crafting** from any recipe of the goods table, a talent or the backpack: checks materials, tools and talent, processes raw materials, brews potions and poisons, dyes, spends extra time (×2/×4 = +1/+2), uses materials from the stronghold and lets hired craftsmen work. A failed roll spends the materials of one piece and the next try waits a week or for a better Řemesla (handbook, pp. 52–53). Special materials follow the group's goods table in full: what they replace and what they can't be used for, bonuses, artifact dice, Manipulace, damage, weight, half or double amounts and traits copied to the finished item; glass included.
- **Artifact dice of items**: a weapon, shield, armor or helmet with k8, k10 or k12 in its properties rolls that die in attacks, parries and armor rolls.
- **Repairs**: harder by every die above the common piece unless a unit of the item's own material is spent; a whetstone covers one missing point of a metal weapon.
- **Mounts**: six kinds with load, rest and injuries, riding rolls with the animal's attribute, mounted marching and charge.
- **Arrowheads** in a shot: wooden (armor counts double) and flint (+1 damage).
- **Magic**: casting with power level, ingredients and grimoire, safe casting, overcharge, drawn symbols as the aid of Symbolismus, mishap tables with the homebrew shifts, learning spells by roll, spell limit by school ranks.
- **Rest**: short rest once per quarter through a supply die, full quarter, sleep, conditions that block recovery, cooking (more with a kettle or a field kitchen) and raw food.
- **Learning**: what the character can afford, teacher and magic talent costs, end-of-session questions that add up experience.
- **Using things**: potions, poisons, ointments, lamps and torches from the backpack, plus temporary effects with a duration that end by themselves.
- **Rules book**: searchable rule cards written for the table, each with its source and a button to the matching tool.
- **Chronicle**: what happened, by day and quarter, per character; own notes; included in backups.
- **Undo** for every change, from the header or a toast.
- **Search everything** in one field: skills, tools, rules, goods, spells, talents and own items, tolerant to missing diacritics, typos and Slovak words.
- **Character wizard**: age table of the homebrew rules, spells and gear steps, suggestions for names, pride and dark secret; a half-written character survives closing the app.
- **Splitting money** between party members and paying in mixed coins.
- **Settings**: 3D dice, sounds, vibration, quick roll, shake, keep the screen on in a fight and on a journey, automatic hunger/thirst/sleep, weight of supplies and coins, one bonus die per talent, spell limit variant.
- **Native app**: haptics, screen kept on, app-icon shortcuts (Kostky, Boj, Výprava, Hledat) on Android, iOS and web, sharing and saving backups through the system, own icon, themed icon and splash screen; iOS project updated (iOS 15+). The app has its own id `com.zz.denik2`, so it installs next to 1.8.x, which was signed with another key; characters move over through a backup (README).
- **Installable and offline web app**: service worker generated at build time, own manifest and icons.
- Tablet, desktop and landscape layouts, keyboard shortcuts (`1`–`4`, `K`, `/`, `Ctrl+Z`), support for larger system text.
- Developer catalog tools (Obnovit, Import, Google Sync) at the bottom of Settings with `npm run dev:api`.

### Changed
- New look "Kniha a dřevoryt": own woodcut icons, hand-cut edges, paper grain, blackletter headings and a wax seal for dice; light theme Pergamen and dark theme Noc u ohně. Fonts are bundled. No icon library or stock graphics.
- Four pages (Deník, Boj, Výprava, Knihy) and sheets that can be pulled down replace the tile dashboard, side menu and full-screen windows. Diary registers can be reordered and hidden per character; the old tile layout is converted.
- Page turns, dice, stamps, wax seal, broken attribute, spell circle, coins and initiative cards are animated; everything respects reduced motion.
- State moved from one React tree to small stores with selectors, so a tap redraws only what it changed. The main chunk no longer contains pages, sheets or the catalog; they load while the app is idle.
- The number beside a skill in the diary is the count of dice the roll really prepares, with talents, gear, kin and injuries.
- Spells and goods read in one wording (ranges, durations, crafting time); spells can be filtered by rank IV.
- Crafting talents open the goods they can make.
- Android Back closes a sheet, then returns to the diary, then sends the app to the background (no exit dialog).
- Android builds for SDK 36 (Android 7 and newer); version numbers in `package.json`, Android and iOS are checked by a test.

### Fixed
- The diary open in two windows no longer overwrites newer changes with an older state; both windows follow each other.
- Attribute and skill names no longer get cut off on narrow phones or with larger system text.
- Pushing, armor wear, critical injury modifiers, encumbrance, recovery and experience costs follow the homebrew rules where they differ from the handbook.
- Handbook wording left in catalog texts ("rychlá/pomalá akce", page references) is unified with the group's terms when displayed; the source documents stay untouched.
- Six spells whose description was glued to the ingredient (Kosení nemrtvých, Vláda nad počasím, Záhrobní chlad, Tíha věků, Jelení trysk, Medvědí tlapa) show both parts, and typos of the source tables are corrected on display.
- Arrows and bolts are supplies: buying them raises the arrows die and they are no longer offered as a weapon to equip.
- Kovář also repairs renamed and own melee weapons and shields.
- A talent saved twice in an old or edited backup is merged into its higher rank, and one saved under another id or typed by hand is recognised by its name, so it counts in rolls and can be raised.

### Removed
- Old tile diary, side menu, data window and their components; packages `lucide-react`, `react-router-dom` and `tailwindcss-animate` (`cheerio` and `mammoth`, used only by the importer, moved to dev dependencies).

## [1.9.0] - 2026-12-15

### Added
- Goods redesign (`src/components/zbozi/`): sticky search with a Filtry button and sort, category chips instead of the category grid, quick chips Můžu vyrobit · Na co mám · Mám v batohu · Homebrew (and Cesta mnoha věcí for characters with the talent), all other filters in a bottom sheet, list rows with the key values per category (weapon bonus/damage/range/hands, armor rating and penalties, first sentence of an effect), a price chip that turns red when you can't afford it, "v batohu N×" badges, a detail bottom sheet with value tiles, crafting check and one primary action (Koupit a nasadit / Koupit), sorting by name, price or value, the purse balance in the header and cart ("Po nákupu zůstane …"), and a list that renders 40 rows at a time.
- Goods talent filter (`src/components/zbozi/talentFilter.js`): single talents instead of the raw catalog text (an item for "Kovář, Lukař" is listed under both), grouped into Tvoje talenty (with the character's rank) · Obecné · Povolání, with a "Jen moje talenty" shortcut; tools and workshops from the Talent and Nářadí columns (Kovárna, Nůž, Jehla a nit, Krumpáč …) moved to a separate "Nástroje, dílny a místa" filter, grouped into Nástroje · Dílny · Místa. Saved filters in the old format are dropped.
- Crafting (`src/utils/crafting.js`, `src/components/crafting/CraftingModal.jsx`): "Vyrobit" in Goods opens a crafting window with the recipe (time, required talent with the character's rank and talent die, resulting item), materials from the backpack (need / have, alternatives, better materials such as kované železo or ocel with their penalty and item bonus), quality from Kovář/Koželuh/Lukař/Tesař (+1/+2) or Krejčí (price ×2/×4), fuel (uhlí, koks), tools confirmation and quantity. The roll is Síla + Řemesla + talent die (Vylepšená výroba: rank 2 k6 … rank 5 k12); every extra success crafts one more piece while materials last; fractions add up and round up; materials stay on failure, fuel burns. Crafted items go to the backpack with the material/quality bonus in value and maximum and a "Vyrobeno: …" note. Goods has a "Můžu vyrobit" filter (talent and all materials in the backpack).
- Gear picker: tapping an empty armor, helmet, shield or weapon slot opens a panel with fitting items from the backpack first, then the matching goods catalog (search, weight and weapon-type filters, sorting) with Koupit (pays from the purse) and Zdarma, and finally "Vlastní … od nuly" to create an item from scratch in the item editor. The backpack's "Přidat předmět" opens the same panel for all categories.
- Search without diacritics and with typo tolerance (`src/utils/search.js`) everywhere: Goods, gear picker, item autocomplete, spells (section, learning picker, learned spells), talents (section and picker) and the character creation wizard. "mec" finds Meč, "pltova" finds Plátová, one letter matches word starts, several words must all match, results are ranked by match (whole words in the name first; in Goods then by price).
- Small dictionary of Slovak and colloquial words (prilba → přilbice, fakľa → pochodeň, kôň → kůň, kuša → kuše…) in `SEARCH_SYNONYMS`.
- Matching text is highlighted in result names; an empty result offers "Myslel jsi …?", in Goods also the match count in all categories, and in the gear picker "Vytvořit vlastní …" with the typed name.
- Item autocomplete suggests from the first letter, up to 8 items with category and price, and supports arrow keys and Enter.
- The talent picker searches all tabs (profession, general, kin) while a search is typed, like the Talents section.
- Unified item model (`src/utils/gear.js`): weapons, armor, helmet, shield and backpack items share one shape, so moving an item between the backpack and a slot keeps its damage, maximum, properties, notes, weight and price. Saved characters and imported 1.8.x backups are converted on load; the original data is kept and can be downloaded in Data management ("Záloha před převodem výbavy").
- Item editor (pencil button) in the backpack and on equipped gear: kind, weight, weapon/armor values with maximum, properties and notes; "Načíst hodnoty z katalogu" fills values from the goods catalog. Upgraded materials are entered as a higher maximum.
- Combat → "Obdržet zásah": armor roll with body armor + helmet, attack type (sečný, bodný, tupý, šíp), catalog protections (Kroužková košile max 3 vs. arrows and stabs, Šupinová half vs. stabs), doubled armor and ignore-armor options. Each 6 absorbs 1 damage, each 1 damages armor and the player splits that damage between armor and helmet; the remaining damage can be taken from Strength.
- Combat → "Krýt zbraní" / "Krýt štítem": parry roll with Strength + Melee + weapon or shield bonus.
- Armor properties such as `MRŠTNOST -1` or `OSTRAŽITOST -2` lower the matching skill dice and are shown next to the skill.
- Unit tests for the item model and payments (`npm test`).
- The app version (from `package.json`) is shown at the bottom of the menu.
- `npm run dev:api` (`.env.api`, `VITE_CATALOG_API=1`) runs the app against the optional catalog backend (`npm run backend:dev`).

### Changed
- Vůle is capped at 10 and Zkušenosti at 25 (`src/utils/resources.js`), never below 0: the + button, the Nebojácný fear-attack gain (the toast says when Vůle is already at maximum) and loaded or imported characters are clamped. The counters show `5 /10` with a 10-pip row for Vůle and a progress bar for Zkušenosti, sit side by side from 360 px and stack on narrower phones; the header chip shows Vůle as `5/10`.
- Pushed attack and parry rolls lower the used weapon or shield bonus by the number of 1s on gear dice.
- Goods: "Koupit & Vybavit" pays the catalog price from the purse (or shows how much is missing), moves the replaced item to the backpack and puts a weapon into the backpack when all weapon slots are full. The cart pays the agreed price (or the catalog price when none is entered). "Do batohu" adds the item for free with all its catalog values.
- Backpack rows use two lines on phones: the name gets the full width, weight, values and price move below it.
- The backpack is a plain list of items without empty rows; tapping an item name opens the item editor. Empty rows from older saves are dropped on load.
- The bundled catalog `backend/data/catalog.json` is versioned again; `npm run dev` and `npm run build` generate it from `import_files` when it is missing.
- Combat: armor, helmet, shield and weapon slots are phone-friendly cards with readable inputs; armor rating, shield bonus and weapon bonus are shown as current/MAX with a −/+ stepper (damage lowers the current value, the maximum stays for repairs).
- Equipping from the inventory or goods stores the maximum value and a proper weapon range (Paže, Krátká, Střední, Dlouhá) instead of "Blízká" or the full property text.
- Item load is a compact four-dot indicator (small green 0 → large red 2) everywhere; tapping it opens a minimal menu with the full names (0 · Drobná … 2 · Těžká). It stays visible, read-only, in Game mode.
- Inventory shows each item's catalog price with a coin dot, a load bar with pack and equipped-gear totals and the total value of the pack.
- Resources use round −/+ buttons around the supply die with a small four-step level bar.
- Inventory slots hold stacks: a quantity counter (1×, 2×…) with a small −/+ menu; a stack carries at most load 2 (e.g. 4× light, 2× normal, 1× heavy, up to 20 tiny items). Load, pack value and item counts scale with quantity, changing the weight trims an oversized stack, items bought in Goods join an existing stack and equipping takes one piece from it.
- The critical injuries "+" asks whether to roll on the critical injury tables or add a custom entry.
- Smaller, round attribute and resource steppers that keep clear of the values; two-digit attributes use a smaller numeral.
- Faster start: the goods/spells catalog is no longer part of the main bundle. It is a separate chunk (shipped in the APK, works offline) loaded right after the diary renders; the main chunk dropped from 786 kB to 294 kB (213 → 86 kB gzip), React and icons are split into their own cached chunks, and the bundle-size warning is gone. Goods, spells, the gear picker, crafting, the spell picker, the character wizard and item suggestions show "Načítám katalog…" if opened before it is ready.
- The bundled catalog is slimmed at build time (`scripts/runtimeCatalog.js`): fields the app never reads (ids, source metadata, raw columns duplicated by parsed values, import source lists) are left out, 291 kB → 189 kB. `backend/data/catalog.json` stays the full source for the importer, backend and `scripts/compare_zbozi`; a test checks the app sees identical items.
- The catalog backend is called only when `VITE_CATALOG_API` is set and never in the Android app; plain `npm run dev` and the APK make no `/api/catalog/bootstrap` request. The catalog status window shows "Vestavěný katalog" and hides Refresh/Import/Google Sync without a backend.
- Saving: character changes are written 400 ms after the last tap or keystroke (one write per burst of +/− taps or typing; previously 1 s with no flush), and pending changes are written immediately when the app goes to the background or is closed (visibilitychange, pagehide, Capacitor `pause`), before switching, creating, deleting or importing characters, before the data/export window opens and before exiting. The "Ukládám změny" dot shows exactly while a change is not yet written.

### Fixed
- Goods: Back/Escape closes the open sheet (filters, detail, crafting) instead of leaving the section, and items without a numeric price keep their name and sort last.
- Goods catalog checked field by field against `Zboží.docx` (`scripts/compare_zbozi/`): Hostina costs 1 gold (prices in "zlaťák"/"zl"/"stříbrňák"/"měďák" are recognised regardless of diacritics), Kniha costs 10 silver again as in the document, per-unit prices keep their unit ("1 st / denně", "za hex"), Stříbro and Zlato carry their effect from the special materials table (usable in crafting) and Železo its crafting time, and effect texts are no longer shown twice on 129 item cards.
- Gear values: the MAX field can be cleared and retyped (it no longer snaps back to the current value and turns 10 into 410), the current value can be typed directly, and items without a maximum are no longer stuck at 1/1.
- A fresh clone failed to build because the bundled catalog was ignored by git.
- Opacity variants of theme colors (e.g. `bg-fl-primary/10`, `bg-fl-nav/95`) were never generated, leaving tints, borders and the bottom navigation background transparent; theme colors now expose RGB channels.
- Dark mode text on gold buttons uses dark ink for WCAG AA contrast; inactive talent tabs and the gold coin label are readable; no text is smaller than 10 px.
- Edits made less than a second before switching to another character were lost, and a delayed save could bring back a just-deleted character or overwrite a freshly imported backup.
- A failed save (full device storage) shows an error instead of failing silently.
- Deleting the open character switches to the most recently saved one (or shows the Nová postava choice when none is left) instead of keeping the deleted character on screen, where any edit saved it again.
- `src/main.jsx` imported `./App.jsx` while the file is `app.jsx`, which breaks builds on case-sensitive file systems.

### Removed
- Unused `tmp_analyze.js`, `tmp_analyze.mjs` and `tmp_clean.mjs` scripts that read goods files which no longer exist.

## [1.8.6] - 2026-10-05

### Added
- Goods browser has a dedicated Cesta mnoha věcí (Path of Many Things) filter for ranks I–III with a willpower selector; it hides heavy items, limits categories by rank (weapons from rank II), caps the price per willpower point (silver, gold from rank III) and shows the willpower cost on every item.
- Half-elf Duševní síla (Psychic Power) is applied automatically: the first spent willpower point counts as two, so Cesta mnoha věcí reaches e.g. 2 gold for 1 willpower.
- Kin talents are assigned automatically from the character's kin (including feminine, Slovak and English spellings) and swapped when the kin changes.
- New Rodové (Kin) tab in the Talents section and the talent picker; adding another kin's talent asks for confirmation.
- Homebrew goods (marked * in the source table) show a Homebrew badge instead of an asterisk in the name.

### Fixed
- Goods catalog revision against the Czech Player's Guide (Průvodce hráče): Šavle and Trojzubec damage 2, Lehká kuše bonus +1, Velký dřevěný kyj "těžká, tupá", Hůl reaches Krátká range, missing ranges for the long bow and crossbows, wooden arrows need only a Bowyer.
- Goods internal consistency: Kniha price above its material cost, shifted columns (Med, Palivové dřevo, Černé uhlí, Odrážecí dýka), missing weight and crafting data for Páčidlo, typos and duplicated values; corrections are skipped automatically once the Google Drive table is fixed.
- Raw materials listed in both material tables (Železná ruda, Železo, Stříbro, Zlato) appear only once; multi-paragraph table cells no longer glue words together.
- Kin talent names and descriptions now follow the Czech Player's Guide (Hlava žulová, Nepolapitelný, Instinkt lovce, Nezlomný, Duševní síla…); existing characters are updated on load.
- Availability filter orders Epická after Vzácná.
- Cesta zlata was removed from the rules and replaced by Cesta pokladu (synced from the Google Drive talents document); characters with Cesta zlata are migrated to Cesta pokladu on load, keeping their rank.

### Changed
- Attribute cards are ordered Síla, Obratnost, Bystrost, Osobnost, including the tile summary.

## [1.8.5] - 2026-06-13

### Added
- Added a confirmed action for clearing every item from the character inventory while preserving its slots.
- Added an exit confirmation when pressing Android Back from the top of the main Character Sheet.

### Fixed
- Android Back now scrolls the current page fully to the top before navigating away or offering to exit.
- Custom Character Sheet tile reordering now starts immediately from the drag handle, avoids repeated target swaps, and no longer selects text during dragging.
- Bottom navigation and the tablet navigation rail now hide automatically whenever any dialog or modal module is open, keeping bottom actions accessible.
- Soumar rank 3 now grants the correct +10 encumbrance capacity instead of repeating rank 2's +5 bonus.
- Changing an attribute maximum now requires confirmation, including a warning when lowering it would also reduce the current value.
- Restored the missing new-character choice dialog and Character Creation Wizard integration.
- Talent and spell pickers now stay open after learning an entry, allowing multiple additions in one session.
- Inventory rows can now be removed completely, including empty rows.
- Character encumbrance limit is now calculated from maximum Strength instead of current Strength.

### Changed
- Added responsive multi-select spell school categories, rank filters, and known/unknown filtering to the spellbook.
- Added spell school and rank filters to the learned-spell picker, plus search for learned spells directly in the Character Sheet.
- Removed swipe navigation and horizontal slide transitions between the main app sections for smoother mobile navigation.
- Replaced the time-of-day header control with an always-visible colored coin purse showing gold, silver, and copper counts.
- Header status indicators and the coin purse now open and scroll to their relevant Character Sheet tile.
- The new-character choice opens automatically when the app starts without any saved characters.
- Goods browsing now exposes every catalog category separately instead of grouping them into broad equipment categories.
- Added a mobile-friendly category grid with item counts, category-specific quick filters, additional filters, active filter chips, and visible result counts.
- Goods categories and the combined list now preserve additional categories produced by the Google Drive catalog import instead of limiting results to the bundled category order.
- Android and offline fallback now bundle the latest transformed import catalog, keeping phone builds aligned with the Google Drive source pipeline.
- Goods browsing supports selecting multiple categories at once and persists the last category, search, filter, sorting, and filter-panel state across navigation and app restarts.
- Character Sheet is now presented as a dashboard of collapsible tiles with compact summaries and per-character saved layout state.
- Added dashboard controls for restoring the recommended game overview, collapsing all sections, or expanding all sections.
- Character Sheet header now acts as a compact game status bar for damaged attributes, conditions, willpower, time of day, and encumbrance.
- Character Sheet tile summaries now expose all attribute values and inventory encumbrance, with warning and danger highlighting for important states.
- Character Sheet status bar now fits all four indicators responsively across narrow phone widths without horizontal scrolling.
- Redesigned Character Sheet attributes into responsive game cards with prominent current values, clear damage states, dedicated roll buttons, and compact maximum controls.
- Redesigned conditions, willpower, and experience into mobile-friendly one-tap controls with clear active-state feedback.
- Character attribute cards now use the consistent SIL, OBR, OSO, BYS order and clearly distinguish healthy, damaged, and incapacitated states.
- Added per-character Character Sheet personalization with saved tile order, saved open/collapsed state, custom preferred overview, reset controls, and long-press tile reordering.
- Added Game mode, which keeps gameplay actions available while hiding editing controls and preventing accidental field changes.

## [1.8.3] - 2026-06-02

### Fixed
- Removed the native Filesystem export path that could crash the Android app when pressing `Stáhnout soubor`.
- Mobile export now opens the native share sheet with the JSON backup text and falls back to copying the backup text if sharing fails.

## [1.8.2] - 2026-06-02

### Fixed
- Tlačítko Stáhnout soubor v mobilní Capacitor aplikaci nyní ukládá JSON zálohu přes nativní Filesystem plugin místo nefunkčního WebView blob downloadu.
- Sdílení záloh v mobilní aplikaci používá nativní Capacitor Share plugin.

## [1.8.1] - 2026-06-02

### Fixed
- Boční menu nyní překrývá spodní navigaci místo toho, aby navigace prosvítala přes otevřený drawer.
- Boční menu používá mobilní safe-area odsazení a `100dvh`, takže obsah neleze pod status bar ani spodní systémovou oblast.

## [1.8.0] - 2026-06-02

### Added
- Celková optimalizace záložky Zboží pro mobilní zařízení.
- **Harmonikové zobrazení (Accordion)**: Karty předmětů jsou nyní ve výchozím stavu zbalené a zobrazují pouze název, kategorii a cenu. Kliknutím se plynule rozbalí a ukáží kompletní detaily (suroviny, čas, talenty, bojové statistiky, efekty) a akční tlačítka. To ušetří až 70 % vertikálního prostoru na mobilu.
- **Sdružení kategorií (Grouped Tabs)**: 9 původních horizontálně rolovatelných tabů bylo zredukováno na **5 hlavních záložek**:
  - *Vše*: Kompletní katalog.
  - *Výzbroj*: Zbraně nablízko, střelné zbraně a zbroje.
  - *Výbava*: Zboží, oblečení a lektvary.
  - *Suroviny*: Craftovací suroviny.
  - *Služby*: Služby, hostince a doprava.
- **Chytré kontextové filtry (Smart Filters)**: Panel detailních filtrů se nyní dynamicky přizpůsobuje vybrané záložce (např. skrývá filtry jako bojové zranění a ruce, pokud si hráč prohlíží Suroviny nebo Služby).
- Přidán filtr **Typ předmětu** pro rychlé rozlišení subkategorií ve sdružených záložkách (např. filtrování pouze Zbroje uvnitř Výzbroje).
- **Prepojení nákupu a vybavení**: Přidáno akční tlačítko **Koupit & Vybavit** pro zbraně a zbroje, které předmět zakoupí a automaticky dosadí do aktivního slotu na listu postavy (zbraně, zbroj, helma, štít) a přepočítá statistiky.

### Fixed
- Obnoven výpočet bonusu záťaže pro talent Soumar: 1. úroveň +2, 2. a vyšší úroveň +5.
- Košík ve Zboží a toast notifikace nyní respektují spodní navigaci i safe-area odsazení na mobilu.
- Import/export modal je nyní nad spodní navigací a používá safe-area odsazení pro mobilní WebView.

### Changed
- README and Android version metadata are now aligned with release `1.8.0`.

## [1.7.0] - 2026-06-02

### Added
- Nový interaktivní herní tahák a přehled pravidel (`RulesReferenceModal.jsx`) dostupný přímo z bočního menu pod tlačítkem **Pravidla & Tahák**.
- Přehledně rozčleněné karty pravidel a tabulky optimalizované pro mobilní displeje:
  - **Boj**: Pomalé a rychlé akce (1 AP), dosahy a vzdálenostní zóny (Rvačka, Blízká, Krátká, Dlouhá, Extrémní).
  - **Stavy**: Detailní mechanické dopady a penalizace pro stavy Hladový, Žíznivý, Nevyspalý a Prochladlý.
  - **Cesta**: Aktivity během čtyř čtvrtin dne (Pochod, Stavba tábora, Hlídka, Lov/Sběr) a pravidla odpočinku a spánku.
  - **Dovednosti**: Přehledná tabulka mapování dovedností k mateřským vlastnostem (Síla, Obratnost, Rozum, Empatie).
- Integrace do `app.jsx` s automatickým blokováním swipe gest při otevřeném taháku pro bezproblémovou interakci a scrollování na mobilech.

## [1.6.0] - 2026-06-02

### Added
- Plně funkční import a export postav přizpůsobený pro mobilní (Capacitor/WebView) i desktopové prostředí.
- Nový komponent `DataManagementModal.jsx` poskytující dvě záložky:
  - **Aktuální postava**: Umožňuje sdílení (Web Share API), stahování JSON souboru nebo zkopírování do schránky pouze pro vybranou postavu. Import umožňuje přidání (import) nové postavy do databáze bez přepsání stávajících.
  - **Celá záloha**: Umožňuje sdílení, stažení nebo zkopírování kompletní databáze všech uložených postav a kompletní obnovu (přepsání) databáze.
- Integrace do `app.jsx` se stavem `showDataModal` a helper funkcemi `importAllCharacters` a `importSingleCharacter` (včetně prevence kolizí ID).

### Changed
- Tlačítka **Export** a **Import** v bočním menu nyní namísto přímého stahování/nahrávání otevírají nový modal pro správu dat.

## [1.5.0] - 2026-06-02

### Added
- Nový modul Tvorba postavy (Character Creation Wizard) s podporou standardních pravidel a homebrew změn.
- Průvodce krok za krokem: základní údaje, rozdělování vlastností, rozdělování dovedností, výběr talentů a startovních kouzel.
- Rozšíření schématu postavy o věk, pýchu, temné tajemství, vzhled, reputaci a vztahy.

### Fixed
- Oprava chyby `TypeError: Cannot read properties of undefined (reading 'hungry')` v `SheetAttributes.jsx` zavedením bezpečného přístupu (optional chaining) ke stavům postavy a správnou inicializací `conditions` v průvodci tvorbou postavy.
- Sjednocení navigace: horní lišta s taby z `Header.jsx` byla zcela odstraněna a spodní navigace `BottomNav` je nyní aktivní pro všechna rozlišení (včetně PC). Tím se předešlo duplicitám a chybějícímu menu na různých typech displejů.
- Oprava pozice vnitřního sticky menu postavy (`Navigation.jsx`) zavedením třídy `sticky-sheet-nav` s jednotným horním offsetem 80px.
- Oprava prázdné mezery v horní části deníku zavedením jednotného paddingu (`main-content-layout`).

## [1.4.0] - 2026-06-02


### Added
- Backend implementation plan for catalog imports, API, database, and Google/MCP automation.
- Initial backend catalog import pipeline for local `.docx` sources.
- Minimal local backend API with catalog endpoints and admin import trigger.
- Frontend catalog provider that loads `/api/catalog/bootstrap` and falls back to bundled static data.
- Catalog status modal with source, counts, import warnings/errors, refresh, and import actions.
- Google source manifest and sync pipeline for the supplied Google Docs/Drive links.
- Backend endpoint `POST /api/admin/sync-google` and npm script `catalog:sync-google`.
- Import run history with catalog snapshots and diff summaries for added, changed, and removed records.
- Backend endpoint `GET /api/catalog/history` for recent catalog import runs.
- npm scripts `catalog:import` and `backend:dev`.

### Changed
- Vite dev server now proxies `/api` requests to the local backend on port `8787`.
- Zboží, talents, spells, pickers, and inventory autocomplete now read catalog data through the shared provider.
- Catalog status modal can now trigger Google source sync from the app.
- Catalog status modal now shows the latest import diff summary and a short preview of changed records.
- Talent DOCX import now separates all `Cesta` talents into profession talents and preserves list subpoints under their three rank levels.
- Character sheet restored stepper controls for attributes, willpower, and experience.
- Inventory equipment flow restored for equipping weapons/armor and unequipping to backpack or dropping items.
- Encumbrance limit now includes the Soumar talent carrying bonus.

## [1.3.0] - 2025-11-28

### Added
- **Talents Section**: Dedicated view for browsing talents with tabs for "Profession" and "General".
- **Spells Section**: Dedicated view for browsing spells with tabs for "Druid" and "Sorcerer".
- **Data**: Added comprehensive list of profession talents (Bard, Fighter, Rider, Peddler, Hunter, Rogue, Craftsman, Champion, Swashbuckler) and placeholder spell data.
- **Components**: Created `TalentsSection.jsx` and `SpellsSection.jsx` for modularity.

### Changed
- **Navigation**: Restructured top navigation into 4 main tabs: Deník, Zboží, Talenty, Kouzla.
- **Header**: Moved Dice Roller to the main menu to declutter the header. Expanded the Weight (Zátěž) component. Increased top padding for better mobile status bar clearance.
- **UI**: Improved layout and responsiveness of the main character sheet.

### Fixed
- **Code Integrity**: Resolved persistent corruption and syntax errors in `app.jsx` by performing a full rewrite and verification.

## [1.2.0] - 2025-11-27

### Added
- **Logo**: Added application logo to the header and browser favicon.
- **Mobile UI**: Added safe-area padding support to prevent header overlap with mobile status bars.
- **Shared Components**: Created `src/components/common` for reusable UI elements (`Card`, `SectionHeader`, `Toast`, `WeightSelect`).

### Changed
- **Refactoring**: Major refactor of `App.jsx` to reduce code duplication and improve maintainability.
- **Zboží Section**: Moved `Zboží` logic to a dedicated `ZboziSection.jsx` component.
- **Currency**: Improved currency management UI for Gold, Silver, and Copper.

### Fixed
- **Header Layout**: Fixed header height and padding issues on mobile devices.
- **Syntax Errors**: Resolved syntax errors and component structure issues in `App.jsx`.

## [1.1.0] - 2025-11-26

### Added
- **Zboží Section**: A new section for browsing, searching, filtering, and sorting items.
    - Full-text search for items.
    - Filtering by Category and Talent.
    - Sorting by Price.
    - Data conversion scripts (`convert_docx_to_csv.js`, `csv_to_json.js`) to process `Zboží.docx`.
- **Navigation**: Added "Zboží" button to the main navigation bar.

### Fixed
- **App Corruption**: Fixed a critical issue where `src/app.jsx` was corrupted with duplicated code. Reconstructed the file to restore functionality.
- **Data Normalization**: Normalized item categories (e.g., mapping "Oděv", "Zbraň" to "Předmět") during CSV conversion.

## [1.0.0] - Initial Release
- Initial release of the Character Sheet application.
- Features: Attributes, Skills, Inventory, Money, Consumables, Dice Roller, Critical Injuries.
