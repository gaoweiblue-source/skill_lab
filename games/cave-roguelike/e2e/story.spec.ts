import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { devices, expect, test, type Page } from "@playwright/test";
import { allot, combineAtHub, depart, hear, NEW_STORY, nextScene, pointsLeft, reportOf, settleTrip, splitAtHub, trimPack, type Story } from "../src/core/journey";
import { ALL_ITEM_IDS, ITEMS, STANDARD_PACK, type Bag, type ItemId } from "../src/data/items";
import type { Worn } from "../src/data/equipment";
import { CHAPTERS, ENDING_IDS, ENDINGS, type ChapterId } from "../src/data/story";
import { STORY_VERSION } from "../src/save/story";
import { PACKS } from "../tools/packs";
import { finish, playStory, type StoryBotOptions, type StoryPlay } from "../tools/story-bot";
import { HEART_PACK, HOT_PACK, ICE_PACK, RIFT_PACK, TAKE_PACK } from "../tools/story-packs";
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
  writeFileSync(`tests/fixtures/saves/story-v${STORY_VERSION}-${name}.json`, JSON.stringify(data));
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

/** 跳过所有对话；遇到要选的，跳过会停在选择上，按 pick 选。 */
async function skipTalk(page: Page, hands: Hands, pick?: string): Promise<void> {
  const talk = page.getByRole("dialog", { name: "对话" });
  while (await talk.count()) {
    await click(page, hands, "跳过");
    if (pick && (await talk.getByRole("button", { name: pick }).count())) await click(page, hands, pick);
  }
}

/** 核心代码这边也把该放的对话听完。 */
function hearAll(story: Story, picks: Partial<Record<string, string>> = {}): Story {
  let s = story;
  for (let id = nextScene(s); id; id = nextScene(s)) s = hear(s, id, picks[id]);
  return s;
}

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
  await expect(talk).toContainText("吃的剩一半就往回走");
  await skipTalk(page, hands);
  await click(page, hands, /^属性/);
  await click(page, hands, "加一点胆识");
  await expect(page.getByText("点数都分完了")).toBeVisible();
  await click(page, hands, /关闭/);
  story = allot(hearAll(story), "nerve", 1);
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
  story = hearAll(story);
  expect(story.stash.hide).toBeGreaterThanOrEqual(2);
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

const PHONES = { "竖屏 390×760": { width: 390, height: 760 }, "横屏 740×340": { width: 740, height: 340 } };

for (const [name, viewport] of Object.entries(PHONES)) {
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

/** 找一份运气：机器人能活着带回主线物品和要的支线。 */
function lucky(story: Story, chapter: ChapterId, bag: Bag, wanted: ItemId[], opts?: StoryBotOptions, worn?: Worn): StoryPlay & { luck: number } {
  for (let luck = 1; luck < 200; luck++) {
    const play = worn ? finish(depart(story, chapter, bag, `bot-${story.trips}-${luck}`, luck, worn), opts) : playStory(story, chapter, bag, luck, opts);
    if (play.state.status === "escaped" && wanted.every((id) => play.state.bag[id] > 0)) return { ...play, luck };
  }
  throw new Error(`${chapter} 没找到合适的运气`);
}

const setLuck = (page: Page, luck: number) =>
  page.evaluate((value) => {
    crypto.getRandomValues = ((array: Uint32Array) => array.fill(value)) as typeof crypto.getRandomValues;
  }, luck);

async function addPoint(page: Page, hands: Hands, name: string): Promise<void> {
  await click(page, hands, /^属性/);
  await click(page, hands, `加一点${name}`);
  await click(page, hands, /关闭/);
}

async function putTogether(page: Page, hands: Hands, story: Story, a: ItemId, b: ItemId): Promise<Story> {
  const made = combineAtHub(story, a, b);
  if (typeof made === "string") throw new Error(made);
  await click(page, hands, "拼合台");
  const table = page.getByRole("dialog", { name: "拼合台" });
  await hands.press(table.getByRole("button", { name: `放上${ITEMS[a].name}` }));
  await hands.press(table.getByRole("button", { name: `放上${ITEMS[b].name}` }));
  await hands.press(table.getByRole("button", { name: /^(拼合|试着拼)$/ }));
  await expect(table).toContainText(ITEMS[made.item].name);
  await hands.press(table.getByRole("button", { name: "关闭" }));
  return made.story;
}

/** 接着第一版停在第一章结束的存档：走完第二章，重返第一章的侧室，请鲁大拆装备，再走完第三章。 */
async function playOn(page: Page, hands: Hands, samples = false): Promise<void> {
  const old = JSON.parse(readFileSync("tests/fixtures/saves/story-v1-echo-done.json", "utf8")) as Record<string, string>;
  await page.addInitScript((data) => {
    if (!localStorage.getItem("cave-roguelike/story")) for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, old);
  await page.goto("/");
  await click(page, hands, "故事模式（回到火塘）");
  const talk = page.getByRole("dialog", { name: "对话" });
  const ending = page.getByRole("dialog", { name: "结算" });
  await expect(talk).toBeVisible();
  await skipTalk(page, hands);
  let story = await saved(page);
  expect(story).toMatchObject({ cleared: ["prologue", "echo"], points: 2, choices: {} });
  expect(story.recipes).toContain("cloak");
  await expect(page.getByRole("button", { name: "鲁大", exact: true })).toHaveCount(0);

  const trip = async (chapter: ChapterId, bag: Bag, wanted: ItemId[], opts?: StoryBotOptions, name?: string) => {
    const pack = trimPack(story, bag);
    expect(pack).toEqual(bag);
    const play = lucky(story, chapter, pack, wanted, opts);
    await setLuck(page, play.luck);
    await click(page, hands, "备包进洞");
    await hands.press(page.getByRole("button", { name: `${CHAPTERS[chapter].name}「` }));
    await click(page, hands, "清空");
    for (const id of ALL_ITEM_IDS) for (let n = 0; n < pack[id]; n++) await click(page, hands, `多带${ITEMS[id].name}`);
    await enter(page, hands);
    const half = play.actions.length >> 1;
    await perform(page, play.actions.slice(0, half), { hands });
    if (samples && name) await sample(page, `mid-${name}`);
    await page.reload();
    await click(page, hands, new RegExp(`继续故事（${CHAPTERS[chapter].name} 第 \\d 层`));
    await perform(page, play.actions.slice(half), { hands });
    await expectTrip(page, play);
    story = settleTrip(story, play.state);
  };

  await addPoint(page, hands, "体质");
  story = allot(story, "body", 1);
  story = await putTogether(page, hands, story, "hide", "hide");
  await trip("ice", ICE_PACK, ["luda", "toolbox"], { sides: true }, "ice");
  await expect(ending).toContainText("得到 2 点属性");
  await click(page, hands, "回火塘");
  await skipTalk(page, hands);
  story = hearAll(story);
  expect(await saved(page)).toMatchObject({ points: 4, cleared: story.cleared, stash: story.stash, done: story.done, recipes: story.recipes });
  if (samples) await sample(page, "ice-done");

  if (!story.stash.pick) throw new Error("骨镐应该带回来了");
  await trip("echo", { ...STANDARD_PACK, wood: 3, oil: 3, ration: 2, water: 2, pick: 1 }, ["pageOne"], { sides: true });
  await expect(ending).toContainText("得到 1 点属性");
  await click(page, hands, "回火塘");
  await skipTalk(page, hands);
  story = hearAll(story);
  expect(await saved(page)).toMatchObject({ points: 5, stash: story.stash, done: story.done });

  story = await putTogether(page, hands, story, "cloak", "fossil");
  await click(page, hands, "鲁大");
  const shop = page.getByRole("dialog", { name: "鲁大的手艺" });
  await hands.press(shop.getByRole("button", { name: "拆开隔热披风" }));
  await expect(shop).toContainText("隔热披风拆成了斗篷和化石");
  await hands.press(shop.getByRole("button", { name: "关闭" }));
  expect((await saved(page)).stash).toEqual(splitStash(story, "mantle"));
  story = { ...story, stash: splitStash(story, "mantle") };
  story = await putTogether(page, hands, story, "cloak", "fossil");

  for (const [id, name] of [["body", "体质"], ["leg", "脚力"], ["leg", "脚力"]] as const) {
    await addPoint(page, hands, name);
    story = allot(story, id, 1);
  }
  await trip("hot", { ...HOT_PACK, water: HOT_PACK.water - 1, pick: 1 }, [CHAPTERS.hot.item, "pageTwo"], { sides: true }, "hot");
  await click(page, hands, "回火塘");
  await skipTalk(page, hands, "先把灯收起来");
  await expect(page.locator("blockquote")).toBeVisible();
  const end = await saved(page);
  expect(Object.keys(end.choices)).toEqual(["hot-done"]);
  story = hearAll(story, end.choices);
  expect(end).toMatchObject({ points: 7, cleared: ["prologue", "echo", "ice", "hot"], stash: story.stash, done: story.done, choices: story.choices, lost: null });
  if (samples) await sample(page, "hot-done");
  await page.reload();
  await expect(page.getByRole("button", { name: "故事模式（回到火塘）" })).toBeVisible();
}

/** 接着第四版停在第三章结束的存档：听完开场，缝斗篷，备两件外衣，走完第四章，把信也带回来。 */
async function playRift(page: Page, hands: Hands, samples = false): Promise<void> {
  const old = JSON.parse(readFileSync("tests/fixtures/saves/story-v4-hot-done.json", "utf8")) as Record<string, string>;
  await page.addInitScript((data) => {
    if (!localStorage.getItem("cave-roguelike/story")) for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, old);
  await page.goto("/");
  await click(page, hands, "故事模式（回到火塘）");
  const talk = page.getByRole("dialog", { name: "对话" });
  await expect(talk).toContainText("裂谷那地方一边冷一边热");
  for (const button of ["继续", "继续", "继续"]) await click(page, hands, button);
  // 那份存档里当时没把字条给她看。
  await expect(talk).toContainText("上回你没说完的话");
  await click(page, hands, "好");
  await expect(page.locator(".hub")).toContainText("第四章「裂谷」");
  let story = await saved(page);
  expect(story.stash.cenLamp).toBe(1);
  if (!story.stash.cloak) story = await putTogether(page, hands, story, "hide", "hide");
  if (!story.stash.mantle) throw new Error("披风应该还在");
  while (pointsLeft(story)) {
    const [id, name] = story.attrs.body < 3 ? (["body", "体质"] as const) : (["nerve", "胆识"] as const);
    await addPoint(page, hands, name);
    story = allot(story, id, 1);
  }
  story = await saved(page);

  const pack = trimPack(story, RIFT_PACK);
  expect(pack).toEqual(RIFT_PACK);
  await click(page, hands, "备包进洞");
  await hands.press(page.getByRole("button", { name: "第四章「" }));
  await expect(page.getByText("气温 -6 到 40°C")).toBeVisible();
  await click(page, hands, "清空");
  for (const id of ALL_ITEM_IDS) for (let n = 0; n < pack[id]; n++) await click(page, hands, `多带${ITEMS[id].name}`);
  const { worn } = await saved(page);
  const play = lucky({ ...story, worn }, "rift", pack, [CHAPTERS.rift.item, "letter"], { sides: true, swap: true }, worn);
  expect(play.actions.some((a) => a.type === "equip" && a.item === "mantle")).toBe(true);
  await setLuck(page, play.luck);
  await enter(page, hands);
  const half = play.actions.length >> 1;
  await perform(page, play.actions.slice(0, half), { hands });
  if (samples) await sample(page, "mid-rift");
  await page.reload();
  await click(page, hands, /继续故事（第四章 第 \d 层/);
  await perform(page, play.actions.slice(half), { hands });
  await expectTrip(page, play);
  await expect(page.getByRole("dialog", { name: "结算" })).toContainText("得到 2 点属性");
  story = settleTrip(story, play.state);
  await click(page, hands, "回火塘");
  await expect(talk).toContainText("灰还是热的");
  await click(page, hands, "跳过");
  await expect(talk).toContainText("手指不是冻掉的");
  for (const button of ["继续", "继续"]) await click(page, hands, button);
  await expect(talk).toContainText("上回没敢讲");
  await skipTalk(page, hands);
  await expect(page.locator(".hub")).toContainText("第五章「火心」");
  story = hearAll(story);
  const end = await saved(page);
  expect(end).toMatchObject({ points: story.points, stash: story.stash, done: story.done, scenes: story.scenes, lost: null });
  expect(end.cleared).toContain("rift");
  expect(end.stash.undying).toBe(1);
  if (samples) await sample(page, "rift-done");
}

test("键盘：拿第四版的存档接着走完第四章，中途换装、刷新，把信带回来", async ({ page }) => {
  test.setTimeout(400_000);
  watch(page);
  await playRift(page, keyboard(page), true);
});

for (const [name, viewport] of Object.entries(PHONES)) {
  test(`手机${name}：只用手指走完第四章`, async ({ browser }) => {
    test.setTimeout(700_000);
    const context = await browser.newContext({ ...devices["Pixel 7"], defaultBrowserType: undefined, viewport, screen: viewport, deviceScaleFactor: 3, baseURL: "http://localhost:5199" } as object);
    const page = await context.newPage();
    watch(page);
    await playRift(page, touch(page));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await context.close();
  });
}

/** 接着第五版停在第四章结束的存档，把三种结局都走一遍；第一遍带回灯牌，中途刷新。 */
async function playHeart(page: Page, hands: Hands, samples = false): Promise<void> {
  const old = JSON.parse(readFileSync("tests/fixtures/saves/story-v5-rift-done.json", "utf8")) as Record<string, string>;
  await page.addInitScript((data) => {
    if (!localStorage.getItem("cave-roguelike/story")) for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
  }, old);
  await page.goto("/");
  await click(page, hands, "故事模式（回到火塘）");
  const talk = page.getByRole("dialog", { name: "对话" });
  await expect(talk).toContainText("再往下我就没去过了");
  await skipTalk(page, hands);
  await expect(page.locator(".hub")).toContainText("第五章「火心」");
  let story = await saved(page);
  while (pointsLeft(story)) {
    const [id, name] = story.attrs.body < 4 ? (["body", "体质"] as const) : (["nerve", "胆识"] as const);
    await addPoint(page, hands, name);
    story = allot(story, id, 1);
  }

  for (const [n, ending] of (["split", "take", "empty"] as const).entries()) {
    story = await saved(page);
    const wanted = ending === "take" ? TAKE_PACK : HEART_PACK;
    const pack = trimPack(story, wanted);
    expect(pack).toEqual(wanted);
    await click(page, hands, "备包进洞");
    await hands.press(page.getByRole("button", { name: "第五章「" }));
    if (n) await expect(page.getByText("可以回到做选择之前")).toBeVisible();
    await click(page, hands, "清空");
    for (const id of ALL_ITEM_IDS) for (let i = 0; i < pack[id]; i++) await click(page, hands, `多带${ITEMS[id].name}`);
    const { worn } = await saved(page);
    const play = lucky({ ...story, worn }, "heart", pack, n ? ["cen"] : ["cen", "tag"], { sides: !n, swap: true, ending }, worn);
    await setLuck(page, play.luck);
    await enter(page, hands);
    // 刚选完、还没扶起老岑时刷新：选过的不会忘。
    const chosen = play.actions.findIndex((a) => a.type === "visit" && a.pick) + 1;
    await perform(page, play.actions.slice(0, chosen), { hands });
    if (samples && !n) await sample(page, "mid-heart");
    await page.reload();
    await click(page, hands, /继续故事（第五章 第 2 层/);
    await perform(page, play.actions.slice(chosen), { hands });
    await expectTrip(page, play);
    const summary = page.getByRole("dialog", { name: "结算" });
    await expect(summary).toContainText(`结局：${ENDINGS[ending].name}`);
    if (n) await expect(summary).not.toContainText("点属性");
    else await expect(summary).toContainText("得到 2 点属性");
    story = settleTrip(story, play.state);
    await click(page, hands, "回火塘");
    await expect(page.locator(".finale")).toContainText(ENDINGS[ending].name);
    await expect(page.locator(".finale")).toContainText(`看过 ${n + 1}/3 种结局`);
    const [title, words] = [await page.locator(".finale").boundingBox(), await talk.boundingBox()];
    expect(title!.y + title!.height).toBeLessThanOrEqual(words!.y);
    while (await page.locator(".finale").isVisible()) await hands.press(talk.locator(".primary"));
    if (!n) await expect(talk).toContainText("她看了看背面的字");
    while (await talk.count()) await hands.press(talk.locator(".primary"));
    story = hearAll(story);
    expect(await saved(page)).toMatchObject({ points: story.points, stash: story.stash, endings: story.endings, scenes: story.scenes, lost: null });
    await expect(page.locator(".hub")).toContainText(`看过 ${n + 1}/3 种结局`);
  }
  expect([...(await saved(page)).endings].sort()).toEqual([...ENDING_IDS].sort());
  await click(page, hands, "手记");
  await expect(page.getByRole("dialog", { name: "手记" })).toContainText("取尽、分火、空手而归");
  await click(page, hands, "结局：分火");
  await expect(page.locator(".finale")).toBeVisible();
  await skipTalk(page, hands);
  if (samples) await sample(page, "heart-done");
}

test("键盘：拿第五版的存档接着走完第五章的三种结局", async ({ page }) => {
  test.setTimeout(500_000);
  watch(page);
  await playHeart(page, keyboard(page), true);
});

for (const [name, viewport] of Object.entries(PHONES)) {
  test(`手机${name}：只用手指走完第五章的三种结局`, async ({ browser }) => {
    test.setTimeout(900_000);
    const context = await browser.newContext({ ...devices["Pixel 7"], defaultBrowserType: undefined, viewport, screen: viewport, deviceScaleFactor: 3, baseURL: "http://localhost:5199" } as object);
    const page = await context.newPage();
    watch(page);
    await playHeart(page, touch(page));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await context.close();
  });
}

const splitStash = (story: Story, item: ItemId) => (splitAtHub(story, item) as Story).stash;

test("键盘：拿第一版的存档接着走完第二、三章，重返第一章侧室，拆装备，中途刷新", async ({ page }) => {
  test.setTimeout(400_000);
  watch(page);
  await playOn(page, keyboard(page), true);
});

for (const [name, viewport] of Object.entries(PHONES)) {
  test(`手机${name}：只用手指走完第二、三章`, async ({ browser }) => {
    test.setTimeout(700_000);
    const context = await browser.newContext({ ...devices["Pixel 7"], defaultBrowserType: undefined, viewport, screen: viewport, deviceScaleFactor: 3, baseURL: "http://localhost:5199" } as object);
    const page = await context.newPage();
    watch(page);
    await playOn(page, touch(page));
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
  await expect(table).toContainText("还有 6 种拼法没找到");
  await put("柴捆");
  await table.getByRole("button", { name: "试着拼" }).click();
  await expect(table).toContainText("拼不到一块儿");
  await expect(table.getByRole("button", { name: "试过了" })).toBeDisabled();
  await put("麻绳");
  await put("铁片");
  await table.getByRole("button", { name: "试着拼" }).click();
  await expect(table).toContainText("拼出了新东西：钩绳");
  await expect(table).toContainText("会拼的 1/39");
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
