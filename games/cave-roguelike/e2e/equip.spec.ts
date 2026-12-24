import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import type { Story } from "../src/core/journey";
import type { GameState } from "../src/core/types";
import { keyboard, touch, type Hands } from "./driver";

const DIR = "tests/fixtures/saves";
/** 装备版之前两版游戏在浏览器里留下的存档。 */
const OLD = readdirSync(DIR).filter((n) => /^story-v[12]-/.test(n));
const fixture = (name: string) => JSON.parse(readFileSync(`${DIR}/${name}`, "utf8")) as Record<string, string>;

const SCREENS = [
  { name: "键盘", width: 1280, height: 720, phone: false },
  { name: "竖屏触控 360×640", width: 360, height: 640, phone: true },
  { name: "横屏触控 740×340", width: 740, height: 340, phone: true },
];

async function open(browser: Browser, { width, height, phone }: (typeof SCREENS)[number], data: Record<string, string>): Promise<{ page: Page; hands: Hands }> {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2, baseURL: "http://localhost:5199" });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.addInitScript((saves) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    for (const [key, value] of Object.entries(saves)) localStorage.setItem(key, value);
  }, data);
  await page.goto("/");
  return { page, hands: phone ? touch(page) : keyboard(page) };
}

const read = <T>(page: Page, key: string): Promise<T> => page.evaluate((k) => JSON.parse(localStorage.getItem(`cave-roguelike/${k}`)!).value as never, key);

/** 键盘只用 Tab 走到按钮上再回车；触屏直接点。 */
async function hit(page: Page, hands: Hands, phone: boolean, target: Locator): Promise<void> {
  if (phone) return hands.press(target);
  for (let n = 0; n < 40 && !(await target.evaluate((el) => el === document.activeElement)); n++) await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
  await page.keyboard.press("Enter");
}

/** 回到火塘时可能有没放过的对话，跳过；要选的选第一样。 */
async function skipTalk(page: Page, hands: Hands): Promise<void> {
  const talk = page.getByRole("dialog", { name: "对话" });
  while (await talk.count()) {
    const skip = talk.getByRole("button", { name: "跳过" });
    if (await skip.count()) await hands.press(skip);
    else await hands.press(talk.getByRole("button").first());
  }
}

for (const screen of SCREENS) {
  test(`${screen.name}：走到一半的旧存档自动穿戴好，在洞里换下再拿起各花 1 回合`, async ({ browser }) => {
    for (const name of OLD.filter((n) => fixture(n)["cave-roguelike/story-run"])) {
      const { page, hands } = await open(browser, screen, fixture(name));
      await hands.press(page.getByRole("button", { name: /继续故事/ }));
      await expect(page.locator(".stats")).toBeVisible();
      const dialog = page.getByRole("dialog", { name: "装备" });
      const gear = async () => {
        if (screen.phone) {
          await hands.button("bag");
          await hands.press(page.getByRole("button", { name: /换装备/ }));
        } else await page.keyboard.press("v");
        await expect(dialog).toBeVisible();
      };
      await gear();
      await expect(dialog.getByRole("button", { name: "左手：油灯" })).toBeVisible();

      // 存档停在脚下能换装备的地方才换；站在地点上就先挪开一步。
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!(await dialog.getByText("这里腾不开手").count())) break;
        await hands.press(dialog.getByRole("button", { name: "关闭" }));
        if (dx || dy) await hands.move(dx, dy);
        await gear();
      }
      await expect(dialog.getByText("这里腾不开手")).toHaveCount(0);
      const turns = () => page.evaluate(() => (JSON.parse(localStorage.getItem("cave-roguelike/story-run")!).value as GameState).turns);
      await hit(page, hands, screen.phone, dialog.getByRole("button", { name: "卸下油灯" }));
      await expect(dialog.getByRole("button", { name: "左手：空" })).toBeVisible();
      await expect(dialog.getByText("灯没拿在手上，不会亮。")).toBeVisible();
      const off = await turns();
      await hit(page, hands, screen.phone, dialog.getByRole("button", { name: "换上油灯" }));
      await expect(dialog.getByRole("button", { name: "左手：油灯" })).toBeVisible();
      expect(await turns()).toBe(off + 1);
      await page.reload();
      await hands.press(page.getByRole("button", { name: /继续故事/ }));
      await gear();
      await expect(dialog.getByRole("button", { name: "左手：油灯" })).toBeVisible();
      await page.context().close();
    }
  });

  test(`${screen.name}：停在火塘的旧存档自动穿戴好，能在火塘换装再进洞`, async ({ browser }) => {
    for (const name of OLD.filter((n) => !fixture(n)["cave-roguelike/story-run"])) {
      const { page, hands } = await open(browser, screen, fixture(name));
      await hands.press(page.getByRole("button", { name: /故事模式/ }));
      await skipTalk(page, hands);
      await hands.press(page.getByRole("button", { name: "装备", exact: true }));
      const dialog = page.getByRole("dialog", { name: "装备" });
      // 掉过包的那份存档上次没带灯，从仓库里拿一盏。
      if (await dialog.getByRole("button", { name: "左手：空" }).count()) await hands.press(dialog.getByRole("button", { name: "换上油灯" }));
      await expect(dialog.getByRole("button", { name: "左手：油灯" })).toBeVisible();
      await hands.press(dialog.getByRole("button", { name: "右手：", exact: false }));
      await hands.press(dialog.getByRole("button", { name: "换上油灯" }));
      await expect(dialog.getByRole("button", { name: "右手：油灯" })).toBeVisible();
      await hands.press(dialog.getByRole("button", { name: "关闭" }));
      expect((await read<Story>(page, "story")).worn.right).toBe("lamp");
      await hands.press(page.getByRole("button", { name: "备包进洞" }));
      await hands.press(page.getByRole("button", { name: "进洞" }));
      await expect(page.locator(".stats")).toBeVisible();
      expect((await read<GameState>(page, "story-run")).story!.worn.right).toBe("lamp");
      await page.context().close();
    }
  });
}
