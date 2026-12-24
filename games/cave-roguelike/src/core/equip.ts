import { BALANCE as B } from "../data/balance";
import { fitsSlot, GEAR_SLOTS, HANDS, LAMP_IDS, SLOTS, type Slot, type Worn } from "../data/equipment";
import { ALL_ITEM_IDS, type Bag, type ItemId } from "../data/items";
import { fits, wornCount } from "./bag";
import type { GameState } from "./types";

const holdsLamp = (worn: Worn) => HANDS.some((hand) => LAMP_IDS.includes(worn[hand]!));

/** 只留下写法合法、带着的东西里确实有的。 */
export function trimWorn(worn: Worn, bag: Bag): Worn {
  const next: Partial<Record<Slot, ItemId>> = {};
  for (const slot of SLOTS) {
    const item = worn[slot];
    if (item && fitsSlot(item, slot) && wornCount(next, item) < bag[item]) next[slot] = item;
  }
  return next;
}

/** 新到手的东西自动占哪个空位：灯进手里，工具进右手，免得占了灯的位置。 */
function autoSlots(item: ItemId): readonly Slot[] {
  const slots = GEAR_SLOTS[item] ?? [];
  return slots === HANDS && !LAMP_IDS.includes(item) ? ["right"] : slots;
}

/**
 * 带着的东西从 before 变成 after 以后，身上跟着怎么变：没了的摘掉；
 * 新到手、能穿的补进刚腾出来或本来空着的格子。
 */
export function settleWorn(worn: Worn, before: Bag, after: Bag): Worn {
  let next = trimWorn(worn, after);
  const freed = SLOTS.filter((slot) => worn[slot] && !next[slot]);
  for (const item of ALL_ITEM_IDS) {
    if (after[item] <= before[item] || !GEAR_SLOTS[item] || wornCount(next, item) >= after[item]) continue;
    if (LAMP_IDS.includes(item) ? holdsLamp(next) : wornCount(next, item) > 0) continue;
    const slot = [...freed.filter((s) => fitsSlot(item, s)), ...autoSlots(item)].find((s) => !next[s]);
    if (slot) next = { ...next, [slot]: item };
  }
  return next;
}

/** 按能穿的都穿上。气温偏热时斗篷格优先穿隔热的那件。 */
export function dress(bag: Bag, temp?: number): Worn {
  const first = (...ids: ItemId[]) => ids.find((id) => bag[id] > 0);
  const hot = temp !== undefined && temp > B.hotAbove;
  const picks: Partial<Record<Slot, ItemId | undefined>> = {
    cloak: hot ? first("mantle", "cloak") : first("cloak", "mantle"),
    left: first("everLamp", "minerLamp", "lamp"),
    // 索具本身能过断崖，不必再拿钩绳。
    right: first("pick") ?? (bag.rig > 0 ? undefined : first("grapple")),
    back: first("rig", "strap"),
  };
  return Object.fromEntries(Object.entries(picks).filter(([, id]) => id)) as Worn;
}

/** 把某一格换成 item（null 是卸下），只改穿戴，不管装不装得下。 */
export function assign(bag: Bag, worn: Worn, slot: Slot, item: ItemId | null): Worn | "nothing" | "notUsable" | "noItem" {
  const old = worn[slot];
  if ((item ?? undefined) === old) return "nothing";
  const next: Partial<Record<Slot, ItemId>> = { ...worn };
  if (item === null) {
    delete next[slot];
    return next;
  }
  if (!fitsSlot(item, slot)) return "notUsable";
  if (bag[item] > wornCount(worn, item)) return { ...worn, [slot]: item };
  // 只有另一只手里那一件：两手对调。
  const from = HANDS.includes(slot) ? HANDS.find((hand) => hand !== slot && worn[hand] === item) : undefined;
  if (!from) return "noItem";
  next[slot] = item;
  if (old && fitsSlot(old, from)) next[from] = old;
  else delete next[from];
  return next;
}

/** 换装：换下来的回背包，装不下就不让换。 */
export function equip(bag: Bag, worn: Worn, slot: Slot, item: ItemId | null): Worn | "nothing" | "notUsable" | "noItem" | "tooHeavy" {
  const next = assign(bag, worn, slot, item);
  return typeof next === "string" || fits(bag, next) ? next : "tooHeavy";
}

/** 这一趟里换一份带着的东西；故事模式的穿戴跟着调整。 */
export function withBag(s: GameState, bag: Bag): GameState {
  return s.story ? { ...s, bag, story: { ...s.story, worn: settleWorn(s.story.worn, s.bag, bag) } } : { ...s, bag };
}

/** 换成这份东西以后装不装得下。 */
export const fitsIn = (s: GameState, bag: Bag): boolean => fits(bag, s.story && settleWorn(s.story.worn, s.bag, bag));
