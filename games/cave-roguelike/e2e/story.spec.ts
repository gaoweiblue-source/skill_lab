import { mkdirSync, writeFileSync } from "node:fs";
import { devices, expect, test, type Page } from "@playwright/test";
import { allot, NEW_STORY, reportOf, settleTrip, trimPack, type Story } from "../src/core/journey";
import { ALL_ITEM_IDS, ITEMS, STANDARD_PACK, type Bag } from "../src/data/items";
import { CHAPTERS, type ChapterId } from "../src/data/story";
import { PACKS } from "../tools/packs";
import { playStory, type StoryPlay } from "../tools/story-bot";
import { enter, keyboard, perform, touch, type Hands } from "./driver";

const LUCK = 7;
const NIGHT: Bag = { ...PACKS.守夜包, grapple: 1 };

/** 固定这一趟的运气，机器人在核心代码上跑出来的操作才能照搬到浏览器里。 */
const fixLuck = (page: Page, luck = LUCK) =>
  page.addInitScript((value) => {
    crypto.getRandomValues = ((array: Uint32Array) => array.fill(value)) as typeof crypto.getRandomValues;
  }, luck);

const watch = (page: Page) =>
  page.on("pageerror", (error) => {
    throw error;
  });

const click = (page: Page, hands: Hands, name: string | RegExp) => hands.press(page.getByRole("button", typeof name === "string" ? { name, exact: true } : { name }));

const saved = (page: Page): Promise<Story> => page.evaluate(() => JSON.parse(localStorage.getItem("cave-roguelike/story")!).value);

/** 设 SAVE_SAMPLES=1 时，把浏览器里的存档原样留作样本，供以后的版本做升级测试。 */
async function sample(page: Page, name: string): Promise<void> {
  if (!process.env.SAVE_SAMPLES) return;
  const data = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => /\/story(-run)?$/.test(k))));
  mkdirSync("tests/fixtures/saves", { recursive: true });
  writeFileSync(`tests/fixtures/saves/story-v1-${name}.json`, JSON.stringify(data));
}

async function packFor(page: Page, hands: Hands, bag: Bag): Promise<void> {
  await click(page, hands, "备包进洞");
  await click(page, hands, "清空");
  for (const id of ALL_ITEM_IDS) for (let n = 0; n < bag[id]; n++) await click(page, hands, `多带${ITEMS[id].name}`);
}

async function expectTrip(page: Page, { state }: StoryPlay): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "结算" });
  await expect(dialog).toContainText(`${state.steps} 步`);
  await expect(dialog).toContainText(`扎营 ${state.camps} 次`);
}

/** 找一份能完成这一章的运气。 */
function winning(story: Story, chapter: ChapterId, bag: Bag): StoryPlay {
  const play = playStory(story, chapter, bag, LUCK);
  expect(play.state.status).toBe("escaped");
  expect(play.state.bag[CHAPTERS[chapter].item]).toBe(1);
  return play;
}

const skipTalk = async (page: Page, hands: Hands) => {
  while (await page.getByRole("dialog", { name: "对话" }).count()) await click(page, hands, "跳过");
};

/** 从标题页开始，走完序章和第一章，中途各刷新一次。 */
async function playThrough(page: Page, hands: Hands, samples = false): Promise<void> {
  await fixLuck(page);
  await page.goto("/");
  await click(page, hands, "故事模式");
  const talk = page.getByRole("dialog", { name: "对话" });
  await expect(talk).toContainText("炉村在雪山里");
  for (const button of ["继续", "继续", "继续", "好"]) await click(page, hands, button);
  await expect(talk).toBeHidden();

  let story: Story = NEW_STORY;
  const prologue = winning(story, "prologue", STANDARD_PACK);
  await packFor(page, hands, STANDARD_PACK);
  await enter(page, hands);
  const half = prologue.actions.length >> 1;
  await perform(page, prologue.actions.slice(0, half), { hands });
  await page.reload();
  await click(page, hands, /继续故事（序章 第 1 层/);
  await perform(page, prologue.actions.slice(half), { hands });
  await expectTrip(page, prologue);
  await expect(page.getByRole("dialog", { name: "结算" })).toContainText("序章「熄」完");
  story = settleTrip(story, prologue.state);

  await click(page, hands, "回火塘");
  await expect(talk).toContainText("先学会回来");
  await skipTalk(page, hands);
  await click(page, hands, /^属性/);
  await click(page, hands, "加一点胆识");
  await expect(page.getByText("点数都分完了")).toBeVisible();
  await click(page, hands, /关闭/);
  story = allot(story, "nerve", 1);
  expect(await saved(page)).toMatchObject({ points: 1, attrs: story.attrs, cleared: ["prologue"], stash: story.stash, done: story.done });

  const bag = trimPack(story, NIGHT);
  expect(bag.grapple).toBe(1);
  const echo = winning(story, "echo", bag);
  await packFor(page, hands, bag);
  await enter(page, hands);
  const middle = echo.actions.length >> 1;
  await perform(page, echo.actions.slice(0, middle), { hands });
  if (samples) await sample(page, "mid-echo");
  await page.reload();
  await click(page, hands, /继续故事（第一章 第 \d 层/);
  await perform(page, echo.actions.slice(middle), { hands });
  await expectTrip(page, echo);
  await expect(page.getByRole("dialog", { name: "结算" })).toContainText("得到 1 点属性");
  story = settleTrip(story, echo.state);
  await click(page, hands, "回火塘");
  await expect(talk).toContainText("一次比一次短");
  await skipTalk(page, hands);
  expect(await saved(page)).toMatchObject({ points: 2, cleared: ["prologue", "echo"], stash: story.stash, done: story.done, lost: null, trips: 2, falls: 0 });
  if (samples) await sample(page, "echo-done");
  await page.reload();
  await expect(page.getByRole("button", { name: "故事模式（回到火塘）" })).toBeVisible();
}

test("键盘：从标题页走完序章和第一章，中途刷新接着走", async ({ page }) => {
  test.setTimeout(240_000);
  watch(page);
  await playThrough(page, keyboard(page), true);
});

for (const [name, viewport] of Object.entries({ "竖屏 390×760": { width: 390, height: 760 }, "横屏 740×340": { width: 740, height: 340 } })) {
  test(`手机${name}：只用手指走完序章和第一章`, async ({ browser }) => {
    test.setTimeout(360_000);
    const context = await browser.newContext({ ...devices["Pixel 7"], defaultBrowserType: undefined, viewport, screen: viewport, deviceScaleFactor: 3, baseURL: "http://localhost:5199" } as object);
    const page = await context.newPage();
    watch(page);
    await playThrough(page, touch(page));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await context.close();
  });
}

test("倒下后包掉在原地，下一趟走过去能捡回来", async ({ page }) => {
  test.setTimeout(240_000);
  watch(page);
  const poor: Bag = { ...STANDARD_PACK, tent: 0, oil: 0, lamp: 0, wood: 0, tinder: 0, ration: 0, water: 1 };
  const story: Story = { ...NEW_STORY, scenes: ["opening", "prologue-done", "echo-open"], cleared: ["prologue"], points: 1, stash: { grapple: 1 } };
  const found = (() => {
    for (let luck = 1; luck < 300; luck++) {
      const first = playStory(story, "echo", poor, luck);
      const report = reportOf(story, first.state);
      if (first.state.status !== "dead" || !Object.keys(report.dropped).length) continue;
      const after = settleTrip(story, first.state);
      const second = playStory(after, "echo", trimPack(after, NIGHT), luck);
      if (second.state.status === "escaped" && second.state.story!.lost === null) return { luck, first, after, second };
    }
    throw new Error("没找到倒下后能捡回来的运气");
  })();
  await fixLuck(page, found.luck);
  await page.addInitScript((text) => {
    if (!localStorage.getItem("cave-roguelike/story")) localStorage.setItem("cave-roguelike/story", text);
  }, JSON.stringify({ version: 1, value: story }));
  await page.goto("/");
  const hands = keyboard(page);
  await click(page, hands, "故事模式（回到火塘）");
  await packFor(page, hands, poor);
  await enter(page);
  await perform(page, found.first.actions);
  await expectTrip(page, found.first);
  await expect(page.getByRole("dialog", { name: "结算" })).toContainText(`掉在第 ${found.first.state.layer} 层`);
  await click(page, hands, "回火塘");
  await expect(page.locator("blockquote")).toContainText("包掉在第一章");
  expect((await saved(page)).lost).toEqual(found.after.lost);
  await sample(page, "lost-pack");
  await packFor(page, hands, trimPack(found.after, NIGHT));
  await enter(page);
  await expect(page.locator(".log")).toContainText("上次掉的包");
  await perform(page, found.second.actions);
  await expectTrip(page, found.second);
  expect((await saved(page)).lost).toBeNull();
});

test("拼合台：看线索，试错不丢东西，拼成就记住；手记和属性随时能看", async ({ page }) => {
  watch(page);
  const story: Story = { ...NEW_STORY, scenes: ["opening"], trips: 1, stash: { rope: 2, iron: 2, hide: 1 } };
  await page.addInitScript((text) => {
    if (!localStorage.getItem("cave-roguelike/story")) localStorage.setItem("cave-roguelike/story", text);
  }, JSON.stringify({ version: 1, value: story }));
  await page.goto("/");
  await page.getByRole("button", { name: "故事模式" }).click();
  await page.getByRole("button", { name: "拼合台" }).click();
  const table = page.getByRole("dialog", { name: "拼合台" });
  const put = (name: string) => table.getByRole("button", { name: `放上${name}` }).click();
  await put("麻绳");
  await expect(table).toContainText("还有 2 种拼法没找到：还差一样又硬又利的东西；还差一样又软又韧的东西");
  await put("柴捆");
  await table.getByRole("button", { name: "试着拼" }).click();
  await expect(table).toContainText("拼不到一块儿");
  await expect(table.getByRole("button", { name: "试过了" })).toBeDisabled();
  await put("麻绳");
  await put("铁片");
  await table.getByRole("button", { name: "试着拼" }).click();
  await expect(table).toContainText("拼出了新东西：钩绳");
  await expect(table).toContainText("会拼的 1/12");
  await table.getByRole("button", { name: "拼一个钩绳" }).click();
  await expect(table).toContainText("拼成了钩绳");
  expect((await saved(page)).stash).toEqual({ hide: 1, grapple: 2 });
  await page.keyboard.press("Escape");
  await expect(table).toBeHidden();
  await page.getByRole("button", { name: "手记" }).click();
  await page.getByRole("button", { name: "序章：熄" }).click();
  await expect(page.getByRole("dialog", { name: "对话" })).toContainText("炉村");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "手记" })).toBeVisible();
});

test("两种模式的存档互不影响；更新版本的故事存档不会被动", async ({ page }) => {
  watch(page);
  await page.goto("/?seed=5");
  await page.getByRole("button", { name: "新的探险" }).click();
  await enter(page);
  await page.keyboard.press("q");
  await page.goto("/?seed=5");
  await page.getByRole("button", { name: "故事模式" }).click();
  await page.getByRole("button", { name: "跳过" }).click();
  await page.getByRole("button", { name: "备包进洞" }).click();
  await enter(page);
  await page.keyboard.press("q");
  await page.goto("/?seed=5");
  await expect(page.getByRole("button", { name: /继续故事（序章/ })).toBeVisible();
  await page.getByRole("button", { name: /继续探险（/ }).click();
  await expect(page.locator(".info")).toContainText("1/3 层");

  const future = JSON.stringify({ version: 99, value: {} });
  await page.evaluate((text) => localStorage.setItem("cave-roguelike/story", text), future);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /故事模式/ })).toBeDisabled();
  await expect(page.getByText("来自更新的版本")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cave-roguelike/story"))).toBe(future);
});
