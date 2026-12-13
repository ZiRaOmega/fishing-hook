// The lakeside market & tackle shop: sell the keepnet's catch for coins, buy and equip rods,
// lines, hooks and baits that change reach, tension safety, max fish size and what bites.
import { BAITS, HOOKS, LINES, RODS } from './config.js';
import { say } from './lake.js';
import { unsoldCatches, unsoldValue } from './catch.js';

export const SHOP_TABS = [
  { id: 'sell', label: 'Fish Market' },
  { id: 'rod', label: 'Rods', items: RODS },
  { id: 'line', label: 'Lines', items: LINES },
  { id: 'hook', label: 'Hooks', items: HOOKS },
  { id: 'bait', label: 'Baits', items: BAITS },
];

export function catalogFor(tabId) {
  const tab = SHOP_TABS.find((t) => t.id === tabId);
  return tab?.items ?? [];
}

/** Open or close the market from idle mode. */
export function toggleShop(g) {
  if (g.mode === 'shop') {
    g.mode = 'idle';
    return true;
  }
  if (g.mode === 'idle' || g.mode === 'wait') {
    g.cast = null;
    g.bite = null;
    g.mode = 'shop';
    g.shopTab = unsoldCatches(g).length > 0 ? 'sell' : 'rod';
    g.shopIndex = 0;
    return true;
  }
  return false;
}

/** Sell every unsold fish in the keepnet and add the coins to the purse. */
export function sellAllCatch(g) {
  const batch = unsoldCatches(g);
  if (batch.length === 0) return 0;
  let earned = 0;
  for (const item of batch) {
    item.sold = true;
    earned += item.value;
  }
  g.coins += earned;
  g.dayEarned += earned;
  say(g, `Sold ${batch.length} fish for ${earned} coins.`, 'good', 2.6);
  g.events.push('coin');
  return earned;
}

/** Buy (if unowned and affordable) or equip an already-owned item in `category` at `index`. */
export function buyOrEquip(g, category, index) {
  const list = catalogFor(category);
  const item = list[index];
  if (!item) return { ok: false, reason: 'missing' };
  const owned = g.owned[category];
  if (owned.includes(index)) {
    g.gear[category] = index;
    say(g, `Equipped ${item.name}.`, 'info', 2.0);
    return { ok: true, action: 'equip', item };
  }
  if (g.coins < item.price) {
    say(g, `Need ${item.price}c for ${item.name} (have ${g.coins}c).`, 'bad', 2.2);
    return { ok: false, reason: 'funds', item };
  }
  g.coins -= item.price;
  owned.push(index);
  g.gear[category] = index;
  say(g, `Bought and equipped ${item.name} (-${item.price}c).`, 'good', 2.4);
  g.events.push('coin');
  return { ok: true, action: 'buy', item };
}

/** Keyboard and pointer navigation inside the shop overlay. */
export function updateShop(g, input) {
  if (input.pressed('cancel') || input.pressed('shop')) {
    g.mode = 'idle';
    return;
  }
  const tabIdx = SHOP_TABS.findIndex((t) => t.id === g.shopTab);
  if (input.pressed('left')) {
    g.shopTab = SHOP_TABS[(tabIdx + SHOP_TABS.length - 1) % SHOP_TABS.length].id;
    g.shopIndex = 0;
  } else if (input.pressed('right')) {
    g.shopTab = SHOP_TABS[(tabIdx + 1) % SHOP_TABS.length].id;
    g.shopIndex = 0;
  }

  const list = catalogFor(g.shopTab);
  if (list.length > 0) {
    if (input.pressed('depthUp')) g.shopIndex = (g.shopIndex + list.length - 1) % list.length;
    if (input.pressed('depthDown')) g.shopIndex = (g.shopIndex + 1) % list.length;
  }

  if (input.pressed('action')) {
    if (g.shopTab === 'sell') {
      if (unsoldValue(g) > 0) sellAllCatch(g);
    } else {
      buyOrEquip(g, g.shopTab, g.shopIndex);
    }
  }
}
