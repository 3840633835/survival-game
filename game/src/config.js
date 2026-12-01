// Embervale tuning: every number the game balances on, in one place.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const STEP = 1 / 60;

// A full day is 150 s: 90 s of daylight, then 60 s of night.
export const DAY_LENGTH = 150;
export const DAY_FRACTION = 0.6;
export const NIGHTS_TO_WIN = 3;

export const PLAYER_SPEED = 195;
export const PLAYER_RADIUS = 16;

export const WOLF_SPEED = 168;
export const WOLF_BITE_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN = 0.9;
export const WOLF_HP = 3;
export const AXE_DAMAGE = 1;
export const AXE_RANGE = 64;
export const AXE_SWING_TIME = 0.34;

export const GATHER_RANGE = 74;
export const GATHER_TIME = { tree: 1.15, rock: 1.5, bush: 0.8, grass: 0.6 };
export const GATHER_YIELD = { tree: 2, rock: 2, bush: 3, grass: 2 };
export const RESOURCE_HITS = { tree: 3, rock: 3, bush: 2, grass: 1 };

export const HUNGER_DRAIN = 0.42; // per second; 100 hunger lasts ~4 minutes
export const HUNGER_STARVE_DAMAGE = 2.5; // health per second at 0 hunger
export const BERRY_HUNGER = 34;
export const BERRY_HEAL = 6;
export const FIRE_HEAL = 2.2; // health per second near a lit campfire

export const CAMPFIRE_LIGHT = 240;
export const TORCH_LIGHT = 170;
export const PLAYER_LIGHT = 90;
