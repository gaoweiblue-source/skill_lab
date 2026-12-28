import { BALANCE as B } from "../data/balance";
import { EFFECTS, fitsSlot, GEAR_SLOTS, HANDS, HELD, HOOK_HELMET, LAMP_IDS, SLOTS, type Slot, type Worn } from "../data/equipment";
import { ALL_ITEM_IDS, type Bag, type ItemId } from "../data/items";
import { isKept, RECIPES, type Recipe } from "../data/recipes";
import { fits, wornCount } from "./bag";
import type { GameState } from "./types";

const holdsLamp = (worn: Worn) => HELD.some((slot) => LAMP_IDS.includes(worn[slot]!));
/** 灯钩只在戴着灯盔时能挂东西。 */
const usable = (worn: Worn, slot: Slot) => slot !== "hook" || worn.head === HOOK_HELMET;

/** 只留下写法合法、带着的东西里确实有的。 */
export function trimWorn(worn: Worn, bag: Bag): Worn {
  const next: Partial<Record<Slot, ItemId>> = {};
  for (const slot of SLOTS) {
    const item = worn[slot];
    if (item && fitsSlot(item, slot) && usable(next, slot) && wornCount(next, item) < bag[item]) next[slot] = item;
  }
  return next;
}

/** 灯盔摘了，挂着的灯挪到空着的手里；两手都满就收进背包。 */
export function unhook(worn: Worn): Worn {
  const lamp = worn.hook;
  if (!lamp || usable(worn, "hook")) return worn;
  const rest: Partial<Record<Slot, ItemId>> = { ...worn };
  delete rest.hook;
  const hand = !HANDS.some((h) => LAMP_IDS.includes(rest[h]!)) && HANDS.find((h) => !rest[h]);
  return hand ? { ...rest, [hand]: lamp } : rest;
}

/** 新到手的东西自动占哪个空位：灯进手里，工具进右手，免得占了灯的位置。 */
function autoSlots(item: ItemId, worn: Worn): readonly Slot[] {
  const slots = GEAR_SLOTS[item] ?? [];
  if (LAMP_IDS.includes(item)) return HANDS;
  if (slots !== HANDS) return slots;
  return holdsLamp(worn) ? ["right", "left"] : ["right"];
}

const brightness = (lamp: ItemId | undefined): number => (lamp ? LAMP_IDS.indexOf(lamp) : -1);

/** item 是一盏比手里（和灯钩上）都好的灯时，它该换下哪一格里的那盏。 */
export function dimmerSlot(worn: Worn, item: ItemId): Slot | undefined {
  const lamps = HELD.filter((slot) => brightness(worn[slot]) >= 0);
  if (brightness(item) < 0 || lamps.some((slot) => brightness(worn[slot]) >= brightness(item))) return undefined;
  return lamps.sort((a, b) => brightness(worn[a]) - brightness(worn[b]))[0];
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
    const dimmer = dimmerSlot(next, item);
    if (dimmer) {
      next = { ...next, [dimmer]: item };
      continue;
    }
    if (LAMP_IDS.includes(item) ? holdsLamp(next) : wornCount(next, item) > 0) continue;
    const slot = [...freed.filter((s) => fitsSlot(item, s)), ...autoSlots(item, next)].find((s) => !next[s] && usable(next, s));
    if (slot) next = { ...next, [slot]: item };
  }
  return next;
}

/** 按能穿的都穿上。气温偏热时斗篷和上衣优先挑隔热的。 */
export function dress(bag: Bag, temp?: number): Worn {
  const first = (...ids: ItemId[]) => ids.find((id) => bag[id] > 0);
  const hot = temp !== undefined && temp > B.hotAbove;
  const cold = temp !== undefined && temp < B.coldBelow;
  const lamp = first("undying", "everLamp", "minerLamp", "lamp");
  const head = first(HOOK_HELMET, "hat");
  // 挂灯照得近 1 格，只在冷处、手炉和手杖都要拿时才值得。
  const hook = head === HOOK_HELMET && cold && first("warmer") && first("ironStaff", "staff") ? lamp : undefined;
  const picks: Partial<Record<Slot, ItemId | undefined>> = {
    head,
    hook,
    top: hot ? first("iceShirt", "linen", "jadeCoat", "furCoat") : first("jadeCoat", "furCoat", "iceShirt", "linen"),
    legs: first("greaves", "wraps"),
    cloak: hot ? first("mantle", "cloak") : first("cloak", "mantle"),
    left: hook ? undefined : lamp,
    shoes: first("cramponBoots", "boots"),
    back: first("frame", "rig", "strap"),
  };
  // 索具本身能过断崖，不必再拿钩绳。
  const tools: ItemId[] = ["ironStaff", "staff", "pick", ...(bag.rig > 0 ? [] : (["grapple"] as const))];
  const [main, spare] = (cold ? ["warmer" as const, ...tools] : [...tools, "warmer" as const]).filter((id) => bag[id] > 0);
  picks.right = main;
  // 第二只手只拿有好处的东西。
  if (!picks.left && spare && EFFECTS[spare]) picks.left = spare;
  return Object.fromEntries(Object.entries(picks).filter(([, id]) => id)) as Worn;
}

/** 把某一格换成 item（null 是卸下），只改穿戴，不管装不装得下。 */
export function assign(bag: Bag, worn: Worn, slot: Slot, item: ItemId | null): Worn | "nothing" | "notUsable" | "noItem" {
  const old = worn[slot];
  if ((item ?? undefined) === old) return "nothing";
  const next: Partial<Record<Slot, ItemId>> = { ...worn };
  if (item === null) {
    delete next[slot];
    return unhook(next);
  }
  if (!fitsSlot(item, slot) || !usable(worn, slot)) return "notUsable";
  if (bag[item] > wornCount(worn, item)) return unhook({ ...worn, [slot]: item });
  // 只有手里或灯钩上那一件：挪过来，原来的换过去。
  const from = HELD.includes(slot) ? HELD.find((other) => other !== slot && worn[other] === item) : undefined;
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

/** 拼出它要用到的全部原料，连中间的也算。 */
function partsIn(item: ItemId): ItemId[] {
  const r = RECIPES.find((o) => o.id === item);
  return r ? [r.a, r.b, ...partsIn(r.a), ...partsIn(r.b)] : [];
}

/** 这一格还能拼出来的下一档：手里没有这件或比它更高的，而且要升级的那件已经有了。只有一件的剧情东西到手之前不提。 */
export function nextTiers(slot: Slot, owns: (item: ItemId) => boolean): Recipe[] {
  const owned = ALL_ITEM_IDS.filter((id) => fitsSlot(id, slot) && owns(id));
  return RECIPES.filter((r) => fitsSlot(r.id, slot) && !owns(r.id) && !owned.some((o) => partsIn(o).includes(r.id)) && [r.a, r.b].every((x) => (!fitsSlot(x, slot) && !isKept(x)) || owns(x)));
}
