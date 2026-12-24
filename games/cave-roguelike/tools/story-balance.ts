import { NEW_STORY, type Story } from "../src/core/journey";
import { STANDARD_PACK, type Bag } from "../src/data/items";
import { CHAPTERS, type ChapterId } from "../src/data/story";
import { ATTR_IDS, ATTR_MAX, type Attrs } from "../src/data/story-rules";
import { playAnywhere, playStory, type StoryBotOptions, type StoryPlay } from "./story-bot";
import { ECHO_PACK, gearRuns, HEART_PACK, HOT_PACK, ICE_PACK, RIFT_PACK, storyAt, TAKE_PACK } from "./story-packs";

const games = Number(process.argv[2] ?? 1000);
/** 固定地图上模拟人的失误：每回合有 6% 的机会走岔一步。 */
const CLUMSY = 0.06;

const attrs = (patch: Partial<Attrs>): Attrs => ({ leg: 0, body: 0, nerve: 0, craft: 0, ...patch });
const MAXED = attrs(Object.fromEntries(ATTR_IDS.map((id) => [id, ATTR_MAX])));
/** 打完序章的样子：1 点属性，仓库里有钩绳。 */
const AFTER_PROLOGUE: Story = { ...NEW_STORY, cleared: ["prologue"], points: 1, stash: { grapple: 1 } };

function survival(chapter: ChapterId, play: (n: number) => StoryPlay): string {
  const ends = Array.from({ length: games }, (_, i) => play(i + 1).state);
  const won = ends.filter((s) => s.status === "escaped" && s.bag[CHAPTERS[chapter].item] > 0).length;
  const steps = ends.map((s) => s.steps).sort((a, b) => a - b);
  const causes: Record<string, number> = {};
  for (const s of ends) for (const c of s.causes) causes[c] = (causes[c] ?? 0) + 1;
  return `生还 ${((won / games) * 100).toFixed(1)}%\t步数中位 ${steps[games >> 1]}\t死因 ${JSON.stringify(causes)}`;
}

function report(title: string, chapter: ChapterId, story: Story, bag: Bag, extra: StoryBotOptions = {}) {
  // 一半的局见到晶石都捡，另一半只捡用得上的。
  const opts = (n: number) => ({ loot: n % 2 === 0, ...extra });
  console.log(`  ${title}`);
  console.log(`    固定地图\t${survival(chapter, (n) => playStory(story, chapter, bag, n * 7919, opts(n), CLUMSY))}`);
  console.log(`    随机地图\t${survival(chapter, (n) => playAnywhere(story, chapter, bag, n, opts(n)))}`);
}

const only = process.argv[3]?.split(",");
/** 第四个参数写 gear：只试算穿新装备的几组，机器人会在洞里换装。 */
const gearOnly = process.argv[4] === "gear";
const want = (chapter: ChapterId) => !gearOnly && (!only || only.includes(chapter));

if (gearOnly) {
  for (const [chapter, name] of [["echo", "第一章"], ["ice", "第二章"], ["hot", "第三章"]] as const) {
    if (only && !only.includes(chapter)) continue;
    console.log(`${name}（每组 ${games} 局）`);
    for (const run of gearRuns(chapter)) report(run.title, chapter, run.story, run.bag, { swap: run.swap, craft: ["waxBrick", "salve"] });
  }
}

if (want("prologue")) {
  console.log(`序章（每组 ${games} 局）`);
  report("标准包", "prologue", NEW_STORY, STANDARD_PACK);
}
if (want("echo")) {
  console.log(`第一章（每组 ${games} 局）`);
  report("不加点，守夜包加钩绳", "echo", AFTER_PROLOGUE, ECHO_PACK);
  for (const id of ATTR_IDS) report(`1 点${{ leg: "脚力", body: "体质", nerve: "胆识", craft: "巧手" }[id]}，守夜包加钩绳`, "echo", { ...AFTER_PROLOGUE, attrs: attrs({ [id]: 1 }) }, ECHO_PACK);
  report("1 点胆识，标准包加钩绳", "echo", storyAt("echo"), { ...STANDARD_PACK, grapple: 1 });
  report("四项全满（实际达不到），守夜包加钩绳", "echo", { ...AFTER_PROLOGUE, points: 16, attrs: MAXED }, ECHO_PACK);
}
for (const [chapter, name, pack, wear] of [
  ["ice", "第二章", ICE_PACK, "cloak"],
  ["hot", "第三章", HOT_PACK, "mantle"],
] as const) {
  if (!want(chapter)) continue;
  const story = storyAt(chapter);
  console.log(`${name}（每组 ${games} 局）`);
  report("预期属性，合适的包", chapter, story, pack);
  report("不加点", chapter, { ...story, attrs: attrs({}) }, pack);
  report("预期属性，不带对应衣物", chapter, story, { ...pack, [wear]: 0 });
  report("四项全满（实际达不到）", chapter, { ...story, points: 16, attrs: MAXED }, pack);
}
if (want("rift")) {
  // 两件外衣路上要换着穿，机器人按冷热换装。
  const story = storyAt("rift");
  const swap = { swap: true, craft: ["waxBrick", "salve"] } as const;
  console.log(`第四章（每组 ${games} 局）`);
  report("预期属性，斗篷和披风都带", "rift", story, RIFT_PACK, swap);
  report("不加点", "rift", { ...story, attrs: attrs({}) }, RIFT_PACK, swap);
  report("预期属性，不带斗篷", "rift", story, { ...RIFT_PACK, cloak: 0 }, swap);
  report("预期属性，不带披风", "rift", story, { ...RIFT_PACK, mantle: 0 }, swap);
  report("四项全满（实际达不到）", "rift", { ...story, points: 16, attrs: MAXED }, RIFT_PACK, swap);
}
if (want("heart")) {
  const story = storyAt("heart");
  const swap = { swap: true, craft: ["waxBrick", "salve"] } as const;
  // 装备二里到这一章大致凑得齐的几件。
  const gear = { hat: 1, linen: 1, wraps: 1, strap: 1 };
  console.log(`第五章（每组 ${games} 局）`);
  report("预期属性，分火", "heart", story, HEART_PACK, { ...swap, ending: "split" });
  report("预期属性，空手而归", "heart", story, HEART_PACK, { ...swap, ending: "empty" });
  report("预期属性，取尽", "heart", story, HEART_PACK, { ...swap, ending: "take" });
  report("预期属性，取尽，多带口粮", "heart", story, TAKE_PACK, { ...swap, ending: "take" });
  report("不加点，分火", "heart", { ...story, attrs: attrs({}) }, HEART_PACK, swap);
  report("预期属性，分火，不带斗篷", "heart", story, { ...HEART_PACK, cloak: 0 }, swap);
  report("预期属性，分火，不带披风", "heart", story, { ...HEART_PACK, mantle: 0 }, swap);
  report("预期属性，分火，加常见装备", "heart", { ...story, stash: { ...story.stash, ...gear } }, { ...HEART_PACK, wood: 0, ...gear }, swap);
  report("四项全满（实际达不到），分火", "heart", { ...story, points: 16, attrs: MAXED }, HEART_PACK, swap);
}
