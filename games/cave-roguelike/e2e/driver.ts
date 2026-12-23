import { expect, type Page } from "@playwright/test";
import type { Action, GameState, Stat } from "../src/core/types";
import type { CaveId } from "../src/data/caves";
import { CAVES } from "../src/data/caves";
import { ITEM_IDS, ITEMS, type Bag } from "../src/data/items";
import { SITES } from "../src/data/sites";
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

const ARROWS: Record<string, string> = { "0,-1": "ArrowUp", "0,1": "ArrowDown", "-1,0": "ArrowLeft", "1,0": "ArrowRight" };
const OPTIONS = Object.values(SITES).flatMap((s) => s.options);
const USE_KEYS: Partial<Record<string, string>> = { ration: "1", water: "2", herb: "3" };

export async function pack(page: Page, script: Script): Promise<void> {
  await page.goto(`/?seed=${script.seed}`);
  await page.getByRole("button", { name: "新的探险" }).click();
  await page.getByRole("button", { name: CAVES[script.cave].name }).click();
  await page.getByRole("button", { name: "清空" }).click();
  for (const id of ITEM_IDS) {
    for (let n = 0; n < script.bag[id]; n++) await page.getByRole("button", { name: `多带${ITEMS[id].name}` }).click();
  }
}

export const enter = (page: Page) => page.getByRole("button", { name: "进洞" }).click();

export async function perform(page: Page, actions: Action[], pause = 0): Promise<void> {
  for (const action of actions) {
    switch (action.type) {
      case "move":
        await page.keyboard.press(ARROWS[`${action.dx},${action.dy}`]);
        break;
      case "interact":
        await page.keyboard.press("e");
        break;
      case "use":
        await page.keyboard.press(USE_KEYS[action.item]!);
        break;
      case "camp":
        await page.keyboard.press("c");
        await page.getByRole("button", { name: "休息", exact: true }).click();
        break;
      case "drop":
        await page.keyboard.press("b");
        // 与别的东西同格时，再点一下才会选中它。
        for (let n = 0; n < 2; n++) {
          await page.locator(".cell", { has: page.locator("img") }).and(page.getByRole("button", { name: `${ITEMS[action.item].name} ×` })).first().click();
          if ((await page.locator(".detail b").first().textContent())!.startsWith(ITEMS[action.item].name)) break;
        }
        await page.getByRole("button", { name: "丢下" }).click();
        await page.keyboard.press("Escape");
        break;
      case "choose":
        await page.keyboard.press("e");
        await page.locator(".option", { hasText: OPTIONS.find((o) => o.id === action.option)!.label }).click();
        break;
      case "wait":
        await page.keyboard.press("q");
        break;
      case "flare":
        await page.keyboard.press("f");
        break;
      default:
        throw new Error(`脚本不支持 ${action.type}`);
    }
    if (pause) await page.waitForTimeout(pause);
  }
}

/** 界面结算必须和核心代码算出的结局一致。 */
export async function expectEnding(page: Page, end: GameState): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "结算" });
  await expect(dialog).toContainText(`${end.steps} 步`);
  await expect(dialog).toContainText(`扎营 ${end.camps} 次`);
  await expect(dialog).toContainText(end.status === "escaped" ? "带回遗物" : "探险失败");
}
