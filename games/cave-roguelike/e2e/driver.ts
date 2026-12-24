import { expect, type Locator, type Page } from "@playwright/test";
import type { Action, GameState, Stat } from "../src/core/types";
import type { CaveId } from "../src/data/caves";
import { CAVES } from "../src/data/caves";
import { SLOT_NAMES } from "../src/data/equipment";
import { ITEM_IDS, ITEMS, type Bag, type ItemId } from "../src/data/items";
import { SITES } from "../src/data/sites";
import { ENDINGS } from "../src/data/story";
import { play, type BotOptions } from "../tools/bot";

export interface Script {
  seed: number;
  cave: CaveId;
  bag: Bag;
  actions: Action[];
  end: GameState;
}

/** 让机器人在同一套核心代码上先跑一遍，挑出符合结局的种子和操作序列，再到浏览器里照着按键。 */
export function findScript(cave: CaveId, bag: Bag, ending: "relic" | Stat, opts?: BotOptions): Script {
  for (let seed = 1; seed < 200; seed++) {
    const { state, actions } = play(seed, cave, bag, opts);
    const match = ending === "relic" ? state.status === "escaped" && state.bag.relic === 1 : state.causes[0] === ending;
    if (match) return { seed, cave, bag, actions, end: state };
  }
  throw new Error(`没找到结局为 ${ending} 的种子`);
}

const OPTIONS = Object.values(SITES).flatMap((s) => s.options);

/** 直接给足余火，跳过解锁过程；已有进度时不改动。 */
export const unlockAll = (page: Page) =>
  page.addInitScript(() => {
    const key = "cave-roguelike/progress";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 1, value: { embers: 99, granted: [], seen: [], lastRunId: null } }));
  });

/** 键盘和触屏各有一套操作方式，走的是同一串动作。 */
export interface Hands {
  press: (target: Locator) => Promise<void>;
  move: (dx: number, dy: number) => Promise<void>;
  interact: () => Promise<void>;
  use: (item: ItemId) => Promise<void>;
  button: (name: "camp" | "bag" | "wait" | "flare") => Promise<void>;
  /** 在洞里打开拼合台。 */
  craft: () => Promise<void>;
  /** 在洞里打开装备页。 */
  gear: () => Promise<void>;
}

const ARROWS: Record<string, string> = { "0,-1": "ArrowUp", "0,1": "ArrowDown", "-1,0": "ArrowLeft", "1,0": "ArrowRight" };
const USE_KEYS: Partial<Record<ItemId, string>> = { ration: "1", water: "2", herb: "3", tea: "4", jerky: "5", salve: "6", soup: "7", stew: "8", coldWater: "9", clearTea: "0", smoke: "t", incense: "g" };
const KEYS = { camp: "c", bag: "b", wait: "q", flare: "f" };

export const keyboard = (page: Page): Hands => ({
  press: (target) => target.click(),
  move: (dx, dy) => page.keyboard.press(ARROWS[`${dx},${dy}`]),
  interact: () => page.keyboard.press("e"),
  use: (item) => page.keyboard.press(USE_KEYS[item]!),
  button: (name) => page.keyboard.press(KEYS[name]),
  craft: () => page.keyboard.press("r"),
  gear: () => page.keyboard.press("v"),
});

const PAD: Record<string, string> = { "0,-1": "向上走", "0,1": "向下走", "-1,0": "向左走", "1,0": "向右走" };
const TOUCH_USE: Partial<Record<ItemId, string>> = { ration: "吃口粮", water: "喝水", herb: "用草药" };
const TOUCH = { camp: "扎营", bag: "背包", wait: "等一下", flare: "举火" };

export const touch = (page: Page): Hands => {
  const acts = page.getByRole("navigation", { name: "操作" });
  const tap = (name: string) => acts.locator("button:not(.prompt)").and(page.getByRole("button", { name })).tap();
  return {
    press: (target) => target.tap(),
    move: (dx, dy) => page.getByRole("button", { name: PAD[`${dx},${dy}`] }).tap(),
    interact: () => page.locator(".acts .prompt").tap(),
    use: async (item) => {
      if (TOUCH_USE[item]) return tap(TOUCH_USE[item]);
      await tap("背包");
      await pick(page, item, (t) => t.tap());
      await page.getByRole("button", { name: "使用" }).tap();
      await page.getByRole("button", { name: "关闭" }).tap();
    },
    button: (name) => tap(TOUCH[name]),
    craft: async () => {
      await tap("背包");
      await page.getByRole("button", { name: "打开拼合台" }).tap();
    },
    gear: async () => {
      await tap("背包");
      await page.getByRole("button", { name: /^身上：/ }).tap();
    },
  };
};

/** 在背包里选中一样东西。与别的东西同格时，再点一下才会选中它。 */
async function pick(page: Page, item: ItemId, press: Hands["press"]): Promise<void> {
  for (let n = 0; n < 2; n++) {
    await press(page.locator(".cell", { has: page.locator("img") }).and(page.getByRole("button", { name: `${ITEMS[item].name} ×` })).first());
    if ((await page.locator(".detail b").first().textContent())!.startsWith(ITEMS[item].name)) break;
  }
}

export async function pack(page: Page, script: Script, hands = keyboard(page)): Promise<void> {
  const { press } = hands;
  if (script.cave !== "limestone" || script.bag.tea + script.bag.jerky + script.bag.mantle + script.bag.bedroll > 0) await unlockAll(page);
  await page.goto(`/?seed=${script.seed}`);
  await press(page.getByRole("button", { name: "新的探险" }));
  await press(page.getByRole("button", { name: CAVES[script.cave].name }));
  await press(page.getByRole("button", { name: "清空" }));
  for (const id of ITEM_IDS) {
    for (let n = 0; n < script.bag[id]; n++) await press(page.getByRole("button", { name: `多带${ITEMS[id].name}` }));
  }
}

export const enter = (page: Page, hands = keyboard(page)) => hands.press(page.getByRole("button", { name: "进洞" }));

export async function perform(page: Page, actions: Action[], { pause = 0, hands = keyboard(page) } = {}): Promise<void> {
  const { press } = hands;
  for (const action of actions) {
    switch (action.type) {
      case "move":
        await hands.move(action.dx, action.dy);
        break;
      case "interact": {
        await hands.interact();
        // 故事里没拿到主线物品就出洞，会先问一句。
        const leave = page.getByRole("dialog", { name: "回火塘" });
        if (await leave.count()) await press(leave.getByRole("button", { name: "回火塘" }));
        break;
      }
      case "use":
        await hands.use(action.item);
        break;
      case "camp":
        await hands.button("camp");
        await press(page.getByRole("button", { name: "休息", exact: true }));
        break;
      case "drop":
        await hands.button("bag");
        await pick(page, action.item, press);
        await press(page.getByRole("button", { name: "丢下" }));
        await press(page.getByRole("button", { name: "关闭" }));
        break;
      case "choose":
        await hands.interact();
        await press(page.locator(".option", { hasText: OPTIONS.find((o) => o.id === action.option)!.label }));
        break;
      case "wait":
        await hands.button("wait");
        break;
      case "flare":
        await hands.button("flare");
        break;
      case "combine": {
        const table = page.getByRole("dialog", { name: "拼合台" });
        await hands.craft();
        await press(table.getByRole("button", { name: `放上${ITEMS[action.a].name}` }));
        await press(table.getByRole("button", { name: `放上${ITEMS[action.b].name}` }));
        await press(table.getByRole("button", { name: /^(拼合|试着拼)$/ }));
        await press(table.getByRole("button", { name: "关闭" }));
        break;
      }
      case "equip": {
        const dialog = page.getByRole("dialog", { name: "装备" });
        await hands.gear();
        await press(dialog.getByRole("button", { name: `${SLOT_NAMES[action.slot]}：` }));
        if (!action.item) throw new Error("脚本不支持卸下");
        await press(dialog.getByRole("button", { name: `换上${ITEMS[action.item].name}`, exact: true }));
        await press(dialog.getByRole("button", { name: "关闭" }));
        break;
      }
      case "visit":
        await hands.interact();
        await readSpot(page, press);
        if (action.pick) {
          await press(page.locator(".option.ends", { hasText: ENDINGS[action.pick].name }));
          // 选完面板接着说同一处的下一件事，先关上，下一个动作再打开。
          await press(page.locator(".dialog").getByRole("button", { name: "关闭" }));
        }
        break;
      default:
        throw new Error(`脚本不支持 ${action.type}`);
    }
    if (pause) await page.waitForTimeout(pause);
  }
}

/** 翻完一处地点的文字，再做最后那一下。捡回掉的包不弹面板。 */
async function readSpot(page: Page, press: Hands["press"]): Promise<void> {
  const next = page.locator(".dialog:has(.spot) .primary");
  while (await next.count()) await press(next);
}

/** 界面结算必须和核心代码算出的结局一致。 */
export async function expectEnding(page: Page, end: GameState): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "结算" });
  await expect(dialog).toContainText(`${end.steps} 步`);
  await expect(dialog).toContainText(`扎营 ${end.camps} 次`);
  await expect(dialog).toContainText(end.status === "escaped" ? "带回遗物" : "探险失败");
}
