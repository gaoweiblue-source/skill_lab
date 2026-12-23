import { devices, expect, test, type Page } from "@playwright/test";
import { bagScore } from "../src/core/bag";
import { formatSeed } from "../src/core/seed";
import { STANDARD_PACK } from "../src/data/items";
import { NEW_BEST, NEW_PACKS, PACKS } from "../tools/packs";
import { enter, expectEnding, findScript, pack, perform, touch } from "./driver";

let problems: string[];
const watch = (page: Page) => page.on("pageerror", (e) => problems.push(e.message));
test.beforeEach(({ page }) => {
  problems = [];
  watch(page);
});
test.afterEach(() => expect(problems).toEqual([]));

const floors = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("cave-roguelike/run")!).value.floors.map((f: { tiles: string }) => f.tiles));
const seedBox = (page: Page) => page.getByLabel("种子");

test("从零开始：第一局失败也有余火，第二局成功解锁冰窟，刷新后还在", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("再攒 2 点，解锁苦茶")).toBeVisible();
  await page.getByRole("button", { name: "新的探险" }).click();
  await expect(page.getByRole("button", { name: "冰窟" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "多带苦茶" })).toHaveCount(0);

  const lost = findScript("limestone", PACKS["空包"], "spirit");
  await pack(page, lost);
  await enter(page);
  await perform(page, lost.actions);
  await expectEnding(page, lost.end);
  const depth = lost.end.floors.length;
  await expect(page.locator(".reward")).toContainText(`到过第 ${depth} 层 +${depth}`);

  const won = findScript("limestone", STANDARD_PACK, "relic");
  await pack(page, won);
  await enter(page);
  await perform(page, won.actions);
  await expectEnding(page, won.end);
  await expect(page.getByRole("dialog", { name: "结算" })).toContainText(`得分${bagScore(won.end.bag)}`);
  await expect(page.getByText("解锁新洞窟：冰窟")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "新的探险" }).click();
  await page.getByRole("button", { name: "冰窟" }).click();
  await page.getByRole("button", { name: "少带草药" }).click();
  await page.getByRole("button", { name: "多带苦茶" }).click();
  await enter(page);
  await expect(page.getByText("冰窟 1/3 层")).toBeVisible();
});

for (const [cave, name] of Object.entries(NEW_BEST) as [keyof typeof NEW_BEST, string][]) {
  test(`${cave} 带新物品（${name}）能通关`, async ({ page }) => {
    const script = findScript(cave, NEW_PACKS[name], "relic");
    await pack(page, script);
    await enter(page);
    await perform(page, script.actions);
    await expectEnding(page, script.end);
  });
}

test("老玩家升级：玩过的洞窟都开着，没走完的一局接着走，引导默认关闭", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("cave-roguelike/progress")) return;
    localStorage.setItem("cave-roguelike/profile", JSON.stringify({ version: 1, value: { runs: 4, escapes: 2, relics: 1, best: 90, lastRunId: "x" } }));
  });
  await page.goto("/?seed=5");
  await expect(page.getByText("旧战绩折成 7 点余火")).toBeVisible();
  await page.getByRole("button", { name: "新的探险" }).click();
  await page.getByRole("button", { name: "热泉" }).click();
  await enter(page);
  await expect(page.locator(".tip")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("折成")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "继续探险（热泉" })).toBeVisible();
});

test("种子：结算页复制，另一台电脑输入后是同一张图；输错有提示", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const script = findScript("limestone", STANDARD_PACK, "relic");
  await pack(page, script);
  await enter(page);
  const map = await floors(page);
  await perform(page, script.actions);
  const code = formatSeed("limestone", script.seed);
  await expect(seedBox(page)).toHaveValue(code);
  await page.getByRole("button", { name: "复制" }).click();
  await expect(page.getByRole("button", { name: "已复制" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);

  await page.getByRole("button", { name: "同图再来" }).click();
  await expect(seedBox(page)).toHaveValue(code);

  const elsewhere = await browser.newContext();
  const other = await elsewhere.newPage();
  watch(other);
  await other.goto("/");
  await other.getByRole("button", { name: "新的探险" }).click();
  const go = other.getByRole("button", { name: "进洞" });
  await seedBox(other).fill(code.slice(0, -1));
  await expect(other.getByRole("alert")).toContainText("认不出这个种子");
  await expect(go).toBeDisabled();
  await seedBox(other).fill(formatSeed("hot", 3));
  await expect(other.getByRole("alert")).toContainText("还没解锁");
  await seedBox(other).fill("");
  // 逐字输入，其中的字母不能触发快捷键。
  await seedBox(other).pressSequentially("m" + code.toLowerCase());
  await expect(go).toBeDisabled();
  await seedBox(other).fill(code.toLowerCase());
  await expect(other.getByText("认出来了：溶洞")).toBeVisible();
  await go.click();
  expect(await floors(other)).toEqual(map);
  await expect(other.getByRole("button", { name: "静音" })).toHaveAttribute("aria-pressed", "false");
  await elsewhere.close();
});

test("浏览器完全不让复制时，选中种子并提示手动复制", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.execCommand = () => false;
  });
  const script = findScript("limestone", STANDARD_PACK, "strength", { neverCamp: true });
  await pack(page, script);
  await enter(page);
  await perform(page, script.actions);
  await page.getByRole("button", { name: "复制" }).click();
  await expect(page.getByText("请手动复制")).toBeVisible();
  const picked = await seedBox(page).evaluate((el: HTMLInputElement) => el.value.slice(el.selectionStart!, el.selectionEnd!));
  expect(picked).toBe(formatSeed("limestone", script.seed));
});

test("图鉴：没见过的只给线索，见过后留下记录", async ({ page }) => {
  await page.goto("/?seed=5");
  await page.getByRole("button", { name: "图鉴" }).click();
  const dialog = page.getByRole("dialog", { name: /^图鉴/ });
  await dialog.getByRole("button", { name: "战利品，还没见过" }).first().click();
  await expect(dialog).toContainText("？？？");
  await expect(dialog.getByRole("button", { name: "帐篷" })).toBeVisible();
  await page.keyboard.press("Escape");

  const script = findScript("limestone", STANDARD_PACK, "relic");
  await pack(page, script);
  await enter(page);
  await perform(page, script.actions);
  await page.reload();
  await page.getByRole("button", { name: "图鉴" }).click();
  await dialog.getByRole("button", { name: "遗物" }).click();
  await expect(dialog).toContainText("走得出去才算数");
});

test("引导：照做后收起，能跳过，也能重新打开", async ({ page }) => {
  await page.goto("/?seed=5");
  await page.getByRole("button", { name: "新的探险" }).click();
  await expect(page.getByText("标准包够用")).toBeVisible();
  await enter(page);
  const tip = page.locator(".tip");
  await expect(tip).toContainText("WASD");
  for (const key of ["ArrowRight", "ArrowLeft", "ArrowRight"]) await page.keyboard.press(key);
  await expect(tip.filter({ hasText: "WASD" })).toHaveCount(0);
  await page.keyboard.press("h");
  await expect(page.getByRole("button", { name: "重新开启新手引导" })).toBeVisible();
  await page.getByRole("button", { name: "重新开启新手引导" }).click();
  await page.keyboard.press("Escape");
  await expect(tip).toContainText("WASD");
  await page.getByRole("button", { name: "跳过引导" }).click();
  await expect(tip).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "继续探险" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(tip).toHaveCount(0);
});

const PHONES = {
  "竖屏 360×640": { width: 360, height: 640 },
  "竖屏 390×760": { width: 390, height: 760 },
  "横屏 740×340": { width: 740, height: 340 },
  "横屏 568×320": { width: 568, height: 320 },
  "平板横屏 1024×768": { width: 1024, height: 768 },
};

for (const [name, viewport] of Object.entries(PHONES)) {
  const phone = { ...devices["Pixel 7"], defaultBrowserType: undefined, viewport, screen: viewport, deviceScaleFactor: 3 };
  test(`手机${name}：只用手指玩完一局，按钮够大、互不重叠、不盖住灯光`, async ({ browser }) => {
    const context = await browser.newContext({ ...phone, baseURL: "http://localhost:5199" });
    const page = await context.newPage();
    watch(page);
    const hands = touch(page);
    const script = findScript("limestone", STANDARD_PACK, "relic", { loot: true });
    await pack(page, script, hands);
    await enter(page, hands);
    await expect(page.locator(".pad")).toBeVisible();
    await expect(page.locator(".tip")).toContainText("方向键");

    const boxes = await page.locator(".hud button, .hud .minimap, .hud .stats, .hud .tip").evaluateAll((els) =>
      els.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { name: el.textContent || el.getAttribute("aria-label") || el.className, tip: !!el.closest(".tip"), button: el.tagName === "BUTTON", x, y, w: width, h: height };
      }),
    );
    for (const a of boxes) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= viewport.width + 0.5 && a.y + a.h <= viewport.height + 0.5, `${a.name} 在屏幕内`).toBe(true);
      if (a.button) expect(Math.min(a.w, a.h), a.name).toBeGreaterThanOrEqual(a.tip ? 30 : 39.9);
      for (const b of boxes) {
        if (a === b || (a.tip && b.tip)) continue;
        expect(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, `${a.name} 和 ${b.name} 不重叠`).toBe(true);
      }
    }
    expect(await page.locator(".acts button").evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))).toEqual([]);
    const view = (await page.locator(".view").boundingBox())!;
    const px = Number.parseFloat(await page.evaluate(() => document.documentElement.style.getPropertyValue("--px")));
    const [cx, cy, reach] = [view.x + view.width / 2, view.y + view.height / 2, 64 * px];
    for (const b of boxes) expect(b.x + b.w <= cx - reach || b.x >= cx + reach || b.y + b.h <= cy - reach || b.y >= cy + reach, `${b.name} 不盖住四格内的地面`).toBe(true);

    await perform(page, script.actions, { hands });
    await expectEnding(page, script.end);
    await expect(page.getByRole("button", { name: "再来一局" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await context.close();
  });
}

test("触屏：按住方向键连走，到危险边上停住；转成竖屏后接着玩", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, baseURL: "http://localhost:5199" });
  const page = await context.newPage();
  watch(page);
  await page.goto("/?seed=2");
  await page.getByRole("button", { name: "新的探险" }).tap();
  await page.getByRole("button", { name: "进洞" }).tap();
  const right = (await page.getByRole("button", { name: "向右走" }).boundingBox())!;
  const client = await context.newCDPSession(page);
  const touchAt = { x: right.x + right.width / 2, y: right.y + right.height / 2 };
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [touchAt] });
  await page.waitForTimeout(900);
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const steps = () => page.evaluate(() => JSON.parse(localStorage.getItem("cave-roguelike/run")!).value.steps as number);
  const walked = await steps();
  expect(walked).toBeGreaterThanOrEqual(3);
  await page.waitForTimeout(400);
  expect(await steps()).toBe(walked);

  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator(":root")).toHaveAttribute("data-layout", "portrait");
  await page.getByRole("button", { name: "向左走" }).tap();
  expect(await steps()).toBe(walked + 1);
  await context.close();
});
