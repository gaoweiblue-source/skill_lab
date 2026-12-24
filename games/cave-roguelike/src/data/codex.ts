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
  tent: ["扎营时撑起来，力量和精神都恢复得多。沉，还占两格，用三次就散架。", LOCKED],
  bedroll: ["比帐篷轻得多，也薄得多。和帐篷只能用一样。想多背水、多背柴时换它。", LOCKED],
  lamp: ["照亮四格。没有光，精神掉得快三倍，还容易踩进危险里。", LOCKED],
  oil: ["一瓶烧 150 步，用完自动添。举火吓退野兽要多烧 40 步的量。", LOCKED],
  tinder: ["没有它，柴捆点不着。能用五次。", LOCKED],
  wood: ["扎营时生火，暖身子也定心神。野兽不敢靠近火边。", LOCKED],
  ration: ["食物 +30。冷的地方饿得快，要多带。", LOCKED],
  jerky: ["又轻又顶饿，就是咸，吃完得多喝水。冰窟里划算，热泉里要命。", LOCKED],
  water: ["水 +35。空袋子留着，遇到水源能灌满。热的地方多带几袋。", LOCKED],
  herb: ["嚼一株，力量 +20。撑到能扎营的地方再说。", LOCKED],
  tea: ["唯一能边走边提神的东西，但越喝越渴。溶洞里最有用。", LOCKED],
  cloak: ["体感暖 6 度。冰窟里省下的食物比它的分量值，热泉里穿它等于找死。", LOCKED],
  mantle: ["把热气挡在外面，体感凉一些。冷的地方穿它，只会更冷。", LOCKED],
  crystal: ["洞里最常见的宝贝，每块 10 分。精神太差时看见的，可能是假的。", "岩缝里一闪一闪的，走近看看。"],
  coin: ["前人留下的钱，轻，每枚 5 分。", "遇难者的背包里也许有。"],
  fossil: ["溶洞特产，30 分，很沉。常在穴居兽窝边，湖底也有。", "溶洞深处，有东西守着它。"],
  pearl: ["冰窟特产，25 分，不太重。常在穴居兽窝边，湖底也有。", "听说冰窟里结得出珠子。"],
  opal: ["热泉特产，30 分。总在穴居兽窝边。", "热泉深处，有石头像着了火。"],
  relic: ["在第 3 层，3 公斤。拿到只算一半，走得出去才算数。", "每个洞窟的第 3 层都有一件。"],
  bats: ["在附近乱飞，扑到脸上会吓得心慌：力量 -5，精神 -13。绕开，或举火驱散。", "黑暗里成对的小亮点。"],
  crawler: ["三格内会惊醒，追上来咬一口：力量 -22。它每三步歇一步，跑得掉；也怕火。", "有时能听见它的呼噜。"],
  rockfall: ["地上有裂纹和碎屑，头顶的石头就不稳：力量 -16。塌过一次就安全了。", "留意地上的裂纹。"],
  thinIce: ["负重 12 公斤以内踩得住，再重就破：力量 -14，精神 -8。", "冰窟里，有些冰面颜色更浅。"],
  vent: ["四步一轮，冒泡后的下一步喷发：水 -18。看准间隙穿过去。", "热泉的地面会呼吸。"],
  pack: ["翻找能得两件物资和几枚古币，但心里发毛；默哀则让心里踏实。只能选一样。", "不是每个人都走了出去。"],
  voice: ["循着回声能记下去本层目标的路，代价是精神 -10。", "岔路口偶尔有人在低语。"],
  lake: ["能喝足、灌满所有空袋；潜下去能捞到特产，力量 -14。热泉没有湖。", "溶洞和冰窟里，藏着大片的水。"],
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
