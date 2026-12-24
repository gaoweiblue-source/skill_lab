import { STATS, type GameEvent, type Reject, type Stat, type Stats } from "../core/types";
import { HAZARDS, type BeastKind, type HazardKind } from "../data/dangers";
import { USE } from "../core/use";
import { HANDS } from "../data/equipment";
import { press } from "./layout";
import { ALL_ITEM_IDS, ITEMS, type Bag, type ItemId } from "../data/items";
import { RECIPES } from "../data/recipes";
import { SITES, type SiteKind, type SiteOptionId } from "../data/sites";
import { ENDINGS, SPOTS } from "../data/story";
import { recipeText } from "../core/craft";

export const STAT_NAMES: Record<Stat, string> = { food: "食物", water: "水", strength: "力量", spirit: "精神" };

export const CAUSE_TEXT: Record<Stat, string> = {
  food: "食物耗尽，饿倒在洞里。",
  water: "水喝光了，渴死在洞里。",
  strength: "力量耗尽，再也迈不动一步。",
  spirit: "精神崩溃，迷失在黑暗里。",
};

/** 故事里倒下了会有人来救，不写死。 */
export const FALL_TEXT: Record<Stat, string> = {
  food: "饿得没了力气，你倒在洞里。",
  water: "渴得眼前发黑，你倒在洞里。",
  strength: "腿一软，再也没能站起来。",
  spirit: "黑暗压过来，你缩在石头边上，动不了了。",
};

const LOW_TEXT: Record<Stat, string> = {
  food: "肚子饿得发慌。",
  water: "喉咙干得冒烟。",
  strength: "两腿发软，该扎营了。",
  spirit: "心神不宁，需要光和休息。",
};

const REJECT_TEXT: Partial<Record<Reject, string | (() => string)>> = {
  nothing: "这里没什么可做的。",
  tooHeavy: "背包装不下了，先丢点东西。",
  noItem: "已经用完了。",
  noLamp: "没带油灯。",
  lampOff: () => `先${press("L", "油灯")}点亮油灯。`,
  noOil: "灯油不够了。",
  noTent: "没有可用的帐篷。",
  noBedroll: "没有可用的睡袋。",
  noFire: "生火需要柴捆和火绒盒。",
  badSpot: "这里不行，换一块空地。",
  statFull: "现在用不上。",
  noBeast: "附近没有要赶走的野兽。",
  beastNear: "野兽正在追你，没法休息。",
  tooWeak: "你现在撑不住。",
  noBlend: "这两样拼不到一块儿。",
  needFire: "要在篝火旁边才能做。",
  plotItem: "这个丢不得。",
  needTool: "现在过不去，得有合适的工具。",
  worn: "这件穿在身上，先卸下来。",
};

export type Tone = "plain" | "good" | "bad";
export interface Message {
  text: string;
  tone: Tone;
}

const USED_TEXT: Partial<Record<ItemId, string>> = { ration: "吃掉一份口粮", jerky: "嚼完一份肉干，嘴里发咸", tea: "喝下一壶苦茶", water: "喝掉一袋水", herb: "嚼了一株草药", salve: "抹上药膏，身上松快多了", soup: "喝下一碗热菌汤", stew: "吃完一锅矿工炖锅", coldWater: "喝下一袋冰镇水，凉到心里", clearTea: "喝下一壶清心茶" };

const HURT_TEXT: Record<HazardKind | BeastKind, string> = {
  rockfall: "头顶的石头砸了下来！",
  thinIce: "冰面碎了，你掉进冰水里！",
  vent: "滚烫的蒸汽喷了你一身！",
  crawler: "穴居兽扑上来咬了一口，又逃开了。",
  bats: "蝙蝠扑了你一脸，吓得心慌。",
};

const CHOSE_TEXT: Record<SiteOptionId, string> = {
  search: "你翻了翻背包，心里有点发毛。",
  mourn: "你低头站了一会儿，心里踏实多了。",
  follow: "你循着回声记下了一条路，小地图更新了。",
  fill: "喝足了湖水，空袋也都灌满了。",
  dive: "湖水冷得刺骨，你捞到了东西。",
};

/** 例如"力量 -16　精神 -8"。 */
export const effectText = (effect: Partial<Stats>): string =>
  STATS.filter((k) => effect[k])
    .map((k) => `${STAT_NAMES[k]} ${effect[k]! > 0 ? "+" : ""}${effect[k]}`)
    .join("　");

/** 例如"麻绳 ×2、铁片 ×1"。 */
export const listItems = (items: Partial<Bag>): string =>
  ALL_ITEM_IDS.filter((id) => items[id])
    .map((id) => `${ITEMS[id].name} ×${items[id]}`)
    .join("、");

const isSite = (what: string): what is SiteKind => Object.hasOwn(SITES, what);

const say = (text: string, tone: Tone = "plain"): Message => ({ text, tone });

export function describe(event: GameEvent): Message | null {
  switch (event.type) {
    case "rejected": {
      const text = REJECT_TEXT[event.reason];
      return text ? say(typeof text === "string" ? text : text(), "bad") : null;
    }
    case "found":
      if (event.what === "down") return say("发现了向下的通道。", "good");
      if (event.what === "spring") return say("听到水声，前面有水源。", "good");
      if (isSite(event.what)) return say(`看到了${SITES[event.what].name}。`, "good");
      return say(`看到了${ITEMS[event.what].name}。`, "good");
    case "picked":
      return say(event.item === "relic" ? "拿到遗物了！现在活着走回洞口。" : `捡起${ITEMS[event.item].name} ×${event.count}。`, "good");
    case "used": {
      const costs = STATS.filter((k) => (USE[event.item]?.[k] ?? 0) < 0).map((k) => `，${STAT_NAMES[k]} ${USE[event.item]![k]}`);
      const more = STATS.filter((k) => k !== event.stat && (USE[event.item]?.[k] ?? 0) > 0).map((k) => `，${STAT_NAMES[k]} +${USE[event.item]![k]}`);
      return say(`${USED_TEXT[event.item] ?? "用掉一件东西"}，${STAT_NAMES[event.stat]} +${event.gain}${more.join("")}${costs.join("")}。`);
    }
    case "dropped":
      return say(`丢下一件${ITEMS[event.item].name}。`);
    case "filled":
      return say(`灌满了 ${event.count} 个水袋。`, "good");
    case "drank":
      return say(`喝了个够，水 +${event.gain}。`, "good");
    case "layer":
      return say(`来到第 ${event.layer} 层。`);
    case "lamp":
      return say(event.on ? "点亮油灯。" : "熄灭油灯，省点油。");
    case "oilAdded":
      return say(`给油灯添了一瓶油，还剩 ${event.left} 瓶。`);
    case "oilOut":
      return say("灯灭了，四周一片漆黑。", "bad");
    case "camped":
      if (event.tent && event.fire) return say("支起帐篷，守着篝火睡了一觉。", "good");
      if (event.bedroll) return say(event.fire ? "钻进睡袋，挨着篝火睡了一觉。" : "钻进睡袋，将就睡了一觉。", "good");
      if (event.tent) return say("在帐篷里歇了一觉。", "good");
      if (event.fire) return say("靠着篝火打了个盹。", "good");
      return say("裹紧衣服，勉强睡了一会儿。");
    case "wornOut":
      return say(`${ITEMS[event.item].name}用坏了。`, "bad");
    case "low":
      return say(LOW_TEXT[event.stat], "bad");
    case "hazardSeen":
      return say(`前面有${HAZARDS[event.kind].name}：${HAZARDS[event.kind].desc}。`, "bad");
    case "spotted":
      return say(event.kind === "crawler" ? "前面趴着一头穴居兽。" : "前面有一群蝙蝠在乱飞。", "bad");
    case "roused":
      return say("穴居兽惊醒了，朝你追来！", "bad");
    case "shaken":
      return say("甩掉它了。", "good");
    case "flared":
      return say("火苗猛地窜起，野兽逃开了。", "good");
    case "hurt":
      return say(`${HURT_TEXT[event.by]}${effectText(event.damage)}`, "bad");
    case "iceHeld":
      return say("冰面嘎吱作响，还好你够轻。");
    case "chose": {
      const gained = event.gained.map((g) => `${ITEMS[g.item].name} ×${g.count}`).join("、");
      return say(gained ? `${CHOSE_TEXT[event.option]}得到${gained}。` : CHOSE_TEXT[event.option], "good");
    }
    case "phantom":
      return say(event.kind === "steps" ? "身后好像有脚步声，回头什么也没有。" : "那边有什么在闪光？", "bad");
    case "phantomGone":
      return say("走近一看，什么都没有。是错觉。", "bad");
    case "combined":
      return say(`${event.first ? "拼出了新东西：" : "拼成了"}${ITEMS[event.item].name}。`, "good");
    case "spotSeen":
      return say(`看到了${SPOTS[event.id].name}。`, "good");
    case "visited": {
      const { gives, got, passed } = SPOTS[event.id];
      if (gives) return say(got ?? `拿到${ITEMS[gives].name}了！现在活着走回洞口。`, "good");
      if (event.learned) return say(`学会了拼${ITEMS[event.learned].name}：${recipeText(RECIPES.find((r) => r.id === event.learned)!)}。`, "good");
      return say(passed ?? "记进了手记。", "good");
    }
    case "ended":
      return say(ENDINGS[event.id].done, event.id === "take" ? "bad" : "good");
    case "recovered":
      return say(`捡回了掉的包：${listItems(event.items)}。`, "good");
    case "smoked":
      return say("浓烟呛人，附近的野兽夹着尾巴跑了。", "good");
    case "hushed":
      return say("香气漫开，这一层静了下来。野兽都睡着了，你走之前不会醒。", "good");
    case "equipped":
      if (event.item) return say(`${event.slot === "hook" ? "挂上" : HANDS.includes(event.slot) ? "拿上" : "穿上"}${ITEMS[event.item].name}。`);
      return say(`把${ITEMS[event.old!].name}收进背包。`);
    case "moved":
    case "died":
    case "escaped":
      return null;
  }
}
