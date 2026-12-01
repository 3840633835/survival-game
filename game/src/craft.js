// Embervale crafting: what the vale gives, and what Wren builds from it.
// Gathering feeds crafting, crafting answers the night: a campfire's light
// holds the gloomhounds back, a lean-to mends Wren through the dark, a
// spike fence buys room to swing the axe, a torch carries light with her.
export const ITEMS = {
  wood: { name: 'Emberwood', icon: 'wood', color: '#b07a3e' },
  stone: { name: 'Flintstone', icon: 'stone', color: '#9aa3ad' },
  berry: { name: 'Moonberry', icon: 'berry', color: '#c65b8e' },
  fiber: { name: 'Vale fiber', icon: 'fiber', color: '#c9b458' },
  pelt: { name: 'Hound pelt', icon: 'pelt', color: '#5a4a63' },
  torch: { name: 'Torch', icon: 'torch', color: '#e08a2e' },
};

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    key: '1',
    cost: { wood: 5, stone: 3 },
    blurb: 'Warm light. Heals nearby, and gloomhounds will not cross its glow.',
  },
  {
    id: 'leanto',
    name: 'Lean-to',
    key: '2',
    cost: { wood: 8, fiber: 4 },
    blurb: 'A roof of boughs. Resting beside it through the night mends wounds.',
  },
  {
    id: 'fence',
    name: 'Spike fence',
    key: '3',
    cost: { wood: 4 },
    blurb: 'Sharpened stakes. A hound that charges it takes a wound and turns.',
  },
  {
    id: 'torch',
    name: 'Torch',
    key: '4',
    cost: { wood: 2, fiber: 1 },
    blurb: 'Carry the light with you. Press 2 outside the build menu to light it.',
  },
];

export function emptyInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0, pelt: 0, torch: 0 };
}

export function canAfford(inv, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((inv[item] || 0) < n) return false;
  }
  return true;
}

export function payCost(inv, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) inv[item] -= n;
}

export function missingCost(inv, recipe) {
  return Object.entries(recipe.cost)
    .filter(([item, n]) => (inv[item] || 0) < n)
    .map(([item, n]) => `${ITEMS[item].name} ${n - (inv[item] || 0)}`);
}
