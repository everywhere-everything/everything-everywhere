// The gamekeeper and storyteller are not good enough to use yet, so the director does not show them.
export type GamekeeperUi = 'shown' | 'hidden';

export const GAMEKEEPER_UI: GamekeeperUi = 'hidden';

// There is one game for now, so game plans are not shown either.
export type PlansUi = 'shown' | 'hidden';

export const PLANS_UI: PlansUi = 'hidden';
