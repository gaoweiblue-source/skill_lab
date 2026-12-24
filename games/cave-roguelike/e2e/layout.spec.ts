import { expect, test, type Browser, type Page } from "@playwright/test";
import { depart, type Story } from "../src/core/journey";
import { ALL_ITEM_IDS, ITEMS, makeBag, STANDARD_PACK, type Bag } from "../src/data/items";
import { isPlot, RECIPE_IDS, SUPPLY_IDS } from "../src/data/recipes";
import { SCENE_IDS } from "../src/data/scenes";
import { DOLL, GEAR_SLOTS, SLOT_NAMES, type Slot } from "../src/data/equipment";
import { STORY_VERSION } from "../src/save/story";
import { storyAt } from "../tools/story-packs";
import { keyboard, touch, unlockAll, type Hands } from "./driver";

const SCREENS = {
  "桌面 1280×720": { width: 1280, height: 720, phone: false },
  "桌面 1440×900": { width: 1440, height: 900, phone: false },
  "竖屏 360×640": { width: 360, height: 640, phone: true },
  "横屏 740×340": { width: 740, height: 340, phone: true },
};

const packable = ALL_ITEM_IDS.filter((id) => !isPlot(id) && id !== "relic" && !(SUPPLY_IDS as readonly string[]).includes(id));

/** 什么都有、什么都会：每个列表都排满，名称和说明最长的几样都在里面。 */
const FULL: Story = {
  ...storyAt("heart"),
  scenes: [...SCENE_IDS],
  recipes: [...RECIPE_IDS],
  stash: Object.fromEntries(packable.map((id) => [id, 12])),
  trips: 3,
};

/** 眼下有东西可穿戴的格子。 */
const GEAR_IN: Partial<Record<Slot, boolean>> = Object.fromEntries(Object.values(GEAR_SLOTS).flatMap((slots) => slots.map((slot) => [slot, true])));

/** 只有几样打底的装备和一点素材，每格都列得出下一档。 */
const SPARSE: Story = { ...FULL, stash: { grapple: 1, cloak: 1, hat: 1, linen: 1, furCoat: 1, wraps: 1, staff: 1, boots: 1, strap: 1, iron: 1, hide: 1, rope: 2 }, pack: STANDARD_PACK };

/** 能滚动的装备页：滚到底，最后一行完整露出来，提示也收起。 */
async function toEnd(page: Page, phone: boolean, where: string): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "装备" });
  if ((await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)) <= 4) return;
  const more = dialog.locator(".more");
  await expect(more, `${where}提示下面还有`).toContainText("下面还有");
  const box = (await dialog.boundingBox())!;
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height * 0.8);
  const cdp = phone ? await page.context().newCDPSession(page) : null;
  if (!phone) await page.mouse.move(x, y);
  await expect
    .poll(async () => {
      if (cdp) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let k = 1; k <= 10; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - Math.round((box.height * 0.6 * k) / 10) }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else await page.mouse.wheel(0, box.height);
      return more.getAttribute("data-more");
    }, { message: `${where}能滚到底` })
    .toBe("false");
  const last = await dialog.locator(".equip > section:last-child > :last-child").boundingBox();
  expect(last!.y + last!.height, `${where}最后一行没被截掉`).toBeLessThanOrEqual(box.y + box.height);
  await dialog.evaluate((el) => el.scrollTo(0, 0));
}

/** 在洞里背着每样一件，好逐个点开看说明。 */
const HOARD = ALL_ITEM_IDS.filter((id) => id !== "relic");
const run = depart(FULL, "ice", STANDARD_PACK, "layout", 1);
const LOADED = { ...run, story: { ...run.story!, worn: {} }, bag: makeBag(Object.fromEntries(HOARD.map((id) => [id, 1])) as Partial<Bag>) };

async function open(browser: Browser, { width, height, phone }: (typeof SCREENS)[keyof typeof SCREENS], saves: Record<string, unknown>): Promise<{ page: Page; hands: Hands }> {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2, baseURL: "http://localhost:5199" });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await unlockAll(page);
  await page.addInitScript(
    ([data, version]) => {
      for (const [key, value] of Object.entries(data)) localStorage.setItem(`cave-roguelike/${key}`, JSON.stringify({ version, value }));
    },
    [saves, STORY_VERSION] as const,
  );
  await page.goto("/");
  return { page, hands: phone ? touch(page) : keyboard(page) };
}

/** 量出一行里的文字块和两边的按钮、数字，连同这一行和它所在面板的左右边界。 */
const measure = (page: Page, rows: string) =>
  page.locator(rows).evaluateAll((els) =>
    els.map((row) => {
      const span = (el: Element) => {
        const { left, right, width, height } = el.getBoundingClientRect();
        return { left, right, width, height, cut: el.scrollWidth > el.clientWidth };
      };
      const text = row.querySelector(":scope > div")!;
      return {
        name: row.querySelector("b")!.textContent!,
        row: span(row),
        panel: span(row.closest(".panel, .dialog")!),
        text: span(text),
        controls: [...row.querySelectorAll("button, output")].map((el) => ({ label: el.textContent!, button: el.tagName === "BUTTON", ...span(el) })),
      };
    }),
  );

type Row = Awaited<ReturnType<typeof measure>>[number];

function expectTidy(where: string, rows: Row[], controls: number, tap: number): void {
  for (const { name, row, panel, text, controls: got } of rows) {
    const at = (label: string) => `${where}，${name}，${label}`;
    expect.soft(got.length, at("控件数量")).toBe(controls);
    expect.soft(text.cut, at("文字没有超出")).toBe(false);
    expect.soft(text.width, at("文字宽度")).toBeGreaterThan(90);
    let edge = text.right;
    got.forEach((c, i) => {
      expect.soft(c.left, at(`${c.label} 不压住左边`)).toBeGreaterThanOrEqual(edge - 0.5);
      expect.soft(c.right, at(`${c.label} 在这一行里`)).toBeLessThanOrEqual(Math.min(row.right, panel.right) + 0.5);
      expect.soft(c.cut, at(`${c.label} 没被裁掉`)).toBe(false);
      if (c.button) {
        expect.soft(c.height, at(`${c.label} 够高`)).toBeGreaterThanOrEqual(tap);
        expect.soft(c.width, at(`${c.label} 够宽`)).toBeGreaterThanOrEqual(tap * 0.8);
      }
      expect.soft(Math.abs(c.left - rows[0]!.controls[i]!.left), at(`${c.label} 和第一行对齐`)).toBeLessThanOrEqual(0.5);
      expect.soft(Math.abs(c.width - rows[0]!.controls[i]!.width), at(`${c.label} 和第一行一样宽`)).toBeLessThanOrEqual(0.5);
      edge = c.right;
    });
  }
}

for (const [name, screen] of Object.entries(SCREENS)) {
  const tap = screen.phone ? 39.9 : 24;

  test(`${name}：备包、拼合台、拆解、属性每一行的按钮和数字都完整、对齐`, async ({ browser }) => {
    const { page, hands } = await open(browser, screen, { story: FULL });
    const press = (label: string | RegExp) => hands.press(page.getByRole("button", typeof label === "string" ? { name: label, exact: true } : { name: label }));

    await press(/故事模式/);
    await press("鲁大");
    const split = await measure(page, ".recipes li");
    expect(split.length).toBeGreaterThan(8);
    expectTidy("拆解", split, 1, tap);
    await press(/关闭/);

    await press("拼合台");
    const craft = await measure(page, ".recipes li");
    expect(craft).toHaveLength(RECIPE_IDS.length);
    expectTidy("拼合台", craft, 1, tap);
    await press(/关闭/);

    await press(/^属性/);
    expectTidy("属性", await measure(page, ".attrs li"), 3, tap);
    await press(/关闭/);

    await press("备包进洞");
    const store = await measure(page, ".store li");
    for (const id of packable) expect(store.some((r) => r.name.startsWith(ITEMS[id].name)), `仓库里有${ITEMS[id].name}`).toBe(true);
    expectTidy("故事备包", store, 3, tap);

    await press("返回");
    await press("回到标题");
    await press("新的探险");
    const rogue = await measure(page, ".store li");
    expect(rogue.length).toBeGreaterThan(8);
    expectTidy("肉鸽备包", rogue, 3, tap);
    await page.context().close();
  });

  test(`${name}：装备页的八个格子和每一行都完整、对齐，不用横着滚`, async ({ browser }) => {
    const gear = { ...FULL, pack: STANDARD_PACK };
    const trip = depart(gear, "ice", STANDARD_PACK, "layout", 1);
    let { page, hands } = await open(browser, screen, { story: gear });

    const check = async (where: string) => {
      const dialog = page.getByRole("dialog", { name: "装备" });
      const slots = await dialog.locator(".slot").evaluateAll((els) => els.map((el) => ({ ...el.getBoundingClientRect().toJSON(), cut: el.scrollWidth > el.clientWidth }) as DOMRect & { cut: boolean }));
      expect(slots).toHaveLength(DOLL.length);
      for (const [i, box] of slots.entries()) {
        const at = `${where}，${SLOT_NAMES[DOLL[i]!]}格`;
        expect.soft(box.width, `${at}够宽`).toBeGreaterThanOrEqual(tap);
        expect.soft(box.height, `${at}够高`).toBeGreaterThanOrEqual(tap);
        expect.soft(box.left >= 0 && box.right <= screen.width, `${at}在屏幕里`).toBe(true);
        expect.soft(box.cut, `${at}没被裁掉`).toBe(false);
        for (const other of slots.slice(i + 1)) expect.soft(box.right <= other.left + 0.5 || other.right <= box.left + 0.5 || box.bottom <= other.top + 0.5 || other.bottom <= box.top + 0.5, `${at}不压住别的格`).toBe(true);
      }
      expect.soft(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth), `${where}不横着滚`).toBe(true);
      for (const slot of DOLL) {
        await hands.press(dialog.locator(`.slot[data-slot="${slot}"]`));
        const rows = await measure(page, ".gear-options li");
        if (GEAR_IN[slot]) expect(rows.length, `${where}，${SLOT_NAMES[slot]}`).toBeGreaterThan(0);
        expectTidy(`${where}，${SLOT_NAMES[slot]}`, rows, 1, tap);
        await toEnd(page, screen.phone, `${where}，${SLOT_NAMES[slot]}`);
      }
    };

    await hands.press(page.getByRole("button", { name: /故事模式/ }));
    await hands.press(page.getByRole("button", { name: "装备", exact: true }));
    await check("火塘");
    await hands.press(page.getByRole("button", { name: "关闭" }));
    await hands.press(page.getByRole("button", { name: "备包进洞" }));
    await hands.press(page.getByRole("button", { name: /换装备/ }));
    await check("备包页");

    await page.context().close();

    ({ page, hands } = await open(browser, screen, { story: gear, "story-run": { ...trip, bag: LOADED.bag } }));
    await hands.press(page.getByRole("button", { name: /继续故事/ }));
    await expect(page.locator(".stats")).toBeVisible();
    await hands.button("bag");
    await hands.press(page.getByRole("button", { name: /换装备/ }));
    await check("洞里");
    await page.context().close();

    ({ page, hands } = await open(browser, screen, { story: SPARSE }));
    await hands.press(page.getByRole("button", { name: /故事模式/ }));
    await hands.press(page.getByRole("button", { name: "装备", exact: true }));
    await check("下一档");
    await expect(page.locator(".gear-options.next li").first()).toBeVisible();
    await page.context().close();
  });

  test(`${name}：背包里点开每样东西，说明和按钮都放得下`, async ({ browser }) => {
    const { page, hands } = await open(browser, screen, { story: FULL, "story-run": LOADED });
    await hands.press(page.getByRole("button", { name: /继续故事/ }));
    await expect(page.locator(".stats")).toBeVisible();
    await hands.button("bag");
    const title = page.locator(".detail b");
    for (const id of HOARD) {
      const cell = page.locator(".dialog .cell").and(page.getByRole("button", { name: `${ITEMS[id].name} ×` })).first();
      const shown = new RegExp(`^${ITEMS[id].name} ×`);
      await hands.press(cell);
      // 两样东西合占一格时，再点一下才换成另一样。
      if (!shown.test((await title.textContent())!)) await hands.press(cell);
      await expect(title).toHaveText(shown);
      const [detail] = await measure(page, ".detail");
      expectTidy("背包", [detail!], detail!.controls.length, tap);
      expect(detail!.controls.length).toBeGreaterThan(0);
    }
    await page.context().close();
  });
}
