import { expect, test } from "@playwright/test";
import { STANDARD_PACK } from "../src/data/items";
import { CAUSE_TEXT } from "../src/ui/messages";
import { newGame } from "../src/core/game";
import { CAVE_IDS } from "../src/data/caves";
import { BEST, PACKS } from "../tools/packs";
import { enter, expectEnding, findScript, pack, perform, unlockAll, type Script } from "./driver";

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("带回遗物通关，中途刷新后接着玩，结局不变", async ({ page }) => {
  const script = findScript("limestone", STANDARD_PACK, "relic");
  await pack(page, script);
  await enter(page);
  const half = Math.floor(script.actions.length / 2);
  await perform(page, script.actions.slice(0, half));
  const food = await page.locator("[data-stat=food]").textContent();

  await page.reload();
  await page.getByRole("button", { name: "继续探险" }).click();
  await expect(page.locator("[data-stat=food]")).toHaveText(food!);
  await perform(page, script.actions.slice(half));

  await expectEnding(page, script.end);
  await page.getByRole("button", { name: "回到标题" }).click();
  await expect(page.getByText("探险 1 次，生还 1 次，带回遗物 1 件")).toBeVisible();
});

for (const cave of CAVE_IDS) {
  test(`${cave} 带合适的背包、沿途捡战利品，能通关`, async ({ page }) => {
    const script = findScript(cave, PACKS[BEST[cave]], "relic", { loot: true });
    await pack(page, script);
    await enter(page);
    await perform(page, script.actions);
    await expectEnding(page, script.end);
  });
}

test("两个标签页不会互相覆盖存档", async ({ page, context }) => {
  await page.goto("/?seed=5");
  await page.getByRole("button", { name: "新的探险" }).click();
  await enter(page);
  await page.keyboard.press("q");

  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "继续探险" }).click();
  const paused = page.getByRole("dialog", { name: "已在另一个标签页继续" });
  await expect(paused).toBeVisible();
  for (let i = 0; i < 4; i++) await other.keyboard.press("q");
  const water = await other.locator("[data-stat=water]").textContent();
  const saved = () => other.evaluate(() => JSON.parse(localStorage.getItem("cave-roguelike/run")!).value.turns);
  await page.keyboard.press("q");
  expect(await saved()).toBe(5);

  await page.getByRole("button", { name: "在这里继续" }).click();
  await expect(page.locator("[data-stat=water]")).toHaveText(water!);
  await expect(other.getByRole("dialog", { name: "已在另一个标签页继续" })).toBeVisible();
  await page.keyboard.press("q");
  expect(await saved()).toBe(6);
});

test("刷新后保留备包选择；第 1 版存档还能接着玩", async ({ page }) => {
  await unlockAll(page);
  await page.goto("/");
  await page.getByRole("button", { name: "新的探险" }).click();
  await page.getByRole("button", { name: "热泉" }).click();
  await page.getByRole("button", { name: "多带水袋" }).click();
  await page.reload();
  await page.getByRole("button", { name: "新的探险" }).click();
  await expect(page.getByRole("button", { name: "热泉" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("17.8/20 kg")).toBeVisible();

  const { phantoms, turns, floors, ...old } = newGame(5, "ice", STANDARD_PACK, "old");
  expect([phantoms.length, turns]).toEqual([0, 0]);
  const value = { ...old, floors: floors.map((f) => ({ ...f, hazards: undefined, beasts: undefined, sites: undefined })) };
  await page.evaluate((text) => localStorage.setItem("cave-roguelike/run", text), JSON.stringify({ version: 1, value }));
  await page.reload();
  await page.getByRole("button", { name: "继续探险（冰窟" }).click();
  await page.keyboard.press("q");
  await expect(page.locator("[data-stat=food]")).toHaveText("100");
});

const deaths: [string, () => Script][] = [
  ["food", () => findScript("ice", PACKS["少食水"], "food")],
  ["water", () => findScript("limestone", { ...STANDARD_PACK, water: 0 }, "water")],
  ["strength", () => findScript("ice", STANDARD_PACK, "strength", { neverCamp: true })],
  ["spirit", () => findScript("limestone", PACKS["空包"], "spirit")],
];

for (const [cause, find] of deaths) {
  test(`${cause} 归零会死，死后不能读档`, async ({ page }) => {
    const script = find();
    await pack(page, script);
    await enter(page);
    await perform(page, script.actions);
    await expectEnding(page, script.end);
    await expect(page.getByText(CAUSE_TEXT[cause as keyof typeof CAUSE_TEXT])).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: "新的探险" })).toBeVisible();
    await expect(page.getByRole("button", { name: "继续探险" })).toHaveCount(0);
  });
}

test("存档损坏时提示并能重新开始", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("cave-roguelike/run", "{broken"));
  await page.reload();
  await expect(page.getByText("上次的存档已损坏")).toBeVisible();
  await page.getByRole("button", { name: "新的探险" }).click();
  await enter(page);
  await expect(page.getByLabel("四要素")).toBeVisible();
});

test("没拿遗物就出洞需要确认；点击地面会自动走过去", async ({ page }) => {
  await page.goto("/?seed=2");
  await page.getByRole("button", { name: "新的探险" }).click();
  await enter(page);
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog", { name: "离开洞穴" })).toBeVisible();
  await page.getByRole("button", { name: "再找找" }).click();
  // 画布中心是角色，往右两格是空地。
  await page.locator(".world").click({ position: { x: 640 + 128, y: 360 } });
  await expect(page.getByText("距休息 2 步")).toBeVisible();
});
