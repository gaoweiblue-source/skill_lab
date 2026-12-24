import { BEAST_KINDS, HAZARD_KINDS, type BeastKind, type HazardKind } from "./dangers";
import { ITEM_IDS, type ItemId, type RogueItemId } from "./items";
import { SITE_KINDS, type SiteKind } from "./sites";

export type CodexId = Exclude<RogueItemId, "emptyBag"> | BeastKind | HazardKind | SiteKind;
export type CodexSection = "gear" | "treasure" | "beast" | "hazard" | "site";

export interface CodexEntry {
  id: CodexId;
  section: CodexSection;
  text: string;
  /** 没见过时的线索。 */
  clue: string;
}

export const SECTION_NAMES: Record<CodexSection, string> = { gear: "物资", treasure: "战利品", beast: "野兽", hazard: "危险", site: "事件" };

const LOCKED = "还没有人把它放进仓库。";

const TEXT: Record<CodexId, readonly [text: string, clue: string]> = {
  tent: ["扎营用，力量和精神恢复得多。比较沉，占两格，能用三次。", LOCKED],
  bedroll: ["比帐篷轻，恢复得也少。和帐篷只能用一样。想多背水和柴就带它。", LOCKED],
  lamp: ["照亮四格。没有光，精神掉得快三倍，也看不见地上的危险。", LOCKED],
  oil: ["一瓶烧 150 步，用完自动添。举火吓退野兽要多烧 40 步的量。", LOCKED],
  tinder: ["没有它，柴捆点不着。能用五次。", LOCKED],
  wood: ["扎营时生火，多恢复力量和精神。野兽不会靠近火。", LOCKED],
  ration: ["食物 +30。冷的地方饿得快，要多带。", LOCKED],
  jerky: ["轻，也顶饿，但是咸，吃完要多喝水。适合冰窟，热泉别带。", LOCKED],
  water: ["水 +35。空袋子留着，遇到水源能灌满。热的地方多带几袋。", LOCKED],
  herb: ["嚼一株，力量 +20。来不及扎营时用。", LOCKED],
  tea: ["不用扎营也能恢复精神，但喝了会渴。溶洞里最有用。", LOCKED],
  cloak: ["体感暖 6 度。去冰窟要带，去热泉别带。", LOCKED],
  mantle: ["挡热气，体感凉一些。冷的地方别穿。", LOCKED],
  crystal: ["洞里最常见，每块 10 分。精神太低时看见的可能是幻觉。", "岩缝里一闪一闪的，走近看看。"],
  coin: ["以前的人留下的钱，轻，每枚 5 分。", "遇难者的背包里也许有。"],
  fossil: ["溶洞特产，30 分，很沉。常在穴居兽窝边，湖底也有。", "溶洞深处有，附近常有野兽。"],
  pearl: ["冰窟特产，25 分，不太重。常在穴居兽窝边，湖底也有。", "冰窟里有。"],
  opal: ["热泉特产，30 分。总在穴居兽窝边。", "热泉深处有一种红石头。"],
  relic: ["在第 3 层，3 公斤。带出洞口才算数。", "每个洞窟的第 3 层都有一件。"],
  bats: ["在附近乱飞，扑到脸上会吓得心慌：力量 -5，精神 -13。绕开，或举火驱散。", "溶洞里很多，飞来飞去的。"],
  crawler: ["三格内会惊醒，追上来咬一口：力量 -22。它每三步歇一步，跑得掉；也怕火。", "在洞里睡觉，别走太近。"],
  rockfall: ["地上有裂纹和碎屑，头顶的石头就不稳：力量 -16。塌过一次就安全了。", "留意地上的裂纹。"],
  thinIce: ["负重 12 公斤以内踩得住，再重就破：力量 -14，精神 -8。", "冰窟里颜色浅的冰面要小心。"],
  vent: ["四步一轮，冒泡后的下一步喷发：水 -18。看准间隙穿过去。", "热泉里有些地面会冒泡。"],
  pack: ["翻找能得两件物资和几枚古币，但会掉精神；默哀能恢复精神。只能选一样。", "有人没能走出去，包还在。"],
  voice: ["跟着回声走，能知道本层目标怎么走，精神 -10。", "有的岔路口能听见怪声。"],
  lake: ["能喝足、灌满所有空袋；潜下去能捞到特产，力量 -14。热泉没有湖。", "溶洞和冰窟里有。"],
};

const TREASURES = ["crystal", "coin", "fossil", "pearl", "opal", "relic"];
const sectionOf = (id: string): CodexSection =>
  (BEAST_KINDS as readonly string[]).includes(id)
    ? "beast"
    : (HAZARD_KINDS as readonly string[]).includes(id)
      ? "hazard"
      : (SITE_KINDS as readonly string[]).includes(id)
        ? "site"
        : TREASURES.includes(id)
          ? "treasure"
          : "gear";

export const CODEX: readonly CodexEntry[] = (Object.keys(TEXT) as CodexId[]).map((id) => ({ id, section: sectionOf(id), text: TEXT[id][0], clue: TEXT[id][1] }));
export const isListed = (id: ItemId): id is Exclude<RogueItemId, "emptyBag"> => id !== "emptyBag" && (ITEM_IDS as readonly ItemId[]).includes(id);
