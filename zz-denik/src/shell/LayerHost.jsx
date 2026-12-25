/* Všetky listy nad stránkou. Každý má vlastný súbor, ktorý sa stiahne, až keď
   je appka v pokoji – prvé otvorenie je preto hneď. */
import React, { Suspense, lazy, useEffect } from 'react';
import { closeLayer, toast, useUi } from '../state/ui.js';
import ErrorBoundary from './ErrorBoundary.jsx';

const LOADERS = {
    roll: () => import('../layers/RollSheet.jsx'),
    quick: () => import('../layers/QuickSheet.jsx'),
    attribute: () => import('../layers/AttributeSheet.jsx'),
    broken: () => import('../layers/BrokenSheet.jsx'),
    hit: () => import('../layers/HitSheet.jsx'),
    critical: () => import('../layers/CriticalSheet.jsx'),
    rest: () => import('../layers/RestSheet.jsx'),
    cook: () => import('../layers/CookSheet.jsx'),
    cast: () => import('../layers/CastSheet.jsx'),
    spell: () => import('../layers/SpellSheet.jsx'),
    talent: () => import('../layers/TalentSheet.jsx'),
    advance: () => import('../layers/AdvanceSheet.jsx'),
    session: () => import('../layers/SessionSheet.jsx'),
    money: () => import('../layers/MoneySheet.jsx'),
    item: () => import('../layers/ItemSheet.jsx'),
    picker: () => import('../layers/PickerSheet.jsx'),
    load: () => import('../layers/LoadSheet.jsx'),
    arrange: () => import('../layers/ArrangeSheet.jsx'),
    characters: () => import('../layers/CharactersSheet.jsx'),
    search: () => import('../layers/SearchSheet.jsx'),
    mishap: () => import('../layers/MishapSheet.jsx'),
    hazard: () => import('../layers/HazardSheet.jsx'),
    forage: () => import('../layers/ForageSheet.jsx'),
    initiative: () => import('../layers/InitiativeSheet.jsx'),
    good: () => import('../layers/GoodSheet.jsx'),
    craft: () => import('../layers/CraftSheet.jsx'),
    cart: () => import('../layers/CartSheet.jsx'),
    goodsFilter: () => import('../layers/GoodsFilterSheet.jsx'),
    hunt: () => import('../layers/HuntSheet.jsx'),
    use: () => import('../layers/UseSheet.jsx'),
    effect: () => import('../layers/EffectSheet.jsx'),
    hold: () => import('../layers/HoldSheet.jsx'),
    found: () => import('../layers/FoundSheet.jsx'),
    build: () => import('../layers/BuildSheet.jsx'),
    building: () => import('../layers/BuildingSheet.jsx'),
    custom: () => import('../layers/CustomSheet.jsx'),
    hire: () => import('../layers/HireSheet.jsx'),
    stores: () => import('../layers/StoresSheet.jsx'),
    store: () => import('../layers/StoreSheet.jsx'),
    week: () => import('../layers/WeekSheet.jsx'),
    leave: () => import('../layers/LeaveSheet.jsx'),
    battle: () => import('../layers/BattleSheet.jsx'),
    foundParty: () => import('../layers/party/FoundPartySheet.jsx'),
    join: () => import('../layers/party/JoinSheet.jsx'),
    invite: () => import('../layers/party/InviteSheet.jsx'),
    bring: () => import('../layers/party/BringSheet.jsx'),
    people: () => import('../layers/party/PeopleSheet.jsx'),
    member: () => import('../layers/party/MemberSheet.jsx'),
    give: () => import('../layers/party/GiveSheet.jsx'),
    loot: () => import('../layers/party/LootSheet.jsx'),
    goal: () => import('../layers/party/GoalSheet.jsx'),
    world: () => import('../layers/party/WorldSheet.jsx'),
    privacy: () => import('../layers/party/PrivacySheet.jsx'),
    carried: () => import('../layers/party/CarriedSheet.jsx'),
    wizard: () => import('../layers/WizardLayer.jsx')
};
const LAYERS = Object.fromEntries(Object.entries(LOADERS).map(([type, load]) => [type, lazy(load)]));

const preload = () => Object.entries(LOADERS).forEach(([type, load]) => { if (type !== 'wizard') load().catch(() => {}); });

const LayerHost = () => {
    const layers = useUi(state => state.layers);
    useEffect(() => {
        if (window.requestIdleCallback) {
            const handle = window.requestIdleCallback(preload, { timeout: 2500 });
            return () => window.cancelIdleCallback(handle);
        }
        const timer = setTimeout(preload, 900);
        return () => clearTimeout(timer);
    }, []);
    return layers.map(({ id, type, props }) => {
        const Layer = LAYERS[type];
        if (!Layer) return null;
        const failed = () => {
            closeLayer(id);
            toast('Tenhle list se nepodařilo otevřít.', 'error');
        };
        return (
            <ErrorBoundary key={id} silent onError={failed}>
                <Suspense fallback={null}><Layer {...props} onClose={() => closeLayer(id)} /></Suspense>
            </ErrorBoundary>
        );
    });
};

export default LayerHost;
