/* Čo si postava pripravila na najbližší útok, po boji a po čase neplatí. */
export const clearPreparedCombatEffects = (talentState = {}) => ({ ...talentState, extraAttackReady: false });
