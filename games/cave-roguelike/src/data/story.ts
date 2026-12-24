import type { LayerSpec } from "./caves";
import type { ItemId } from "./items";
import type { RecipeId } from "./recipes";

export const CHAPTER_IDS = ["prologue", "echo"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

/** 地点的名字会写进存档，发布后不能改。 */
export const SPOT_IDS = ["pro-note", "pro-mark", "pro-cliff", "pro-camp", "echo-lamp", "echo-sign", "echo-bed", "echo-room", "echo-cliff", "echo-letter", "echo-stele", "lost"] as const;
export type SpotId = (typeof SPOT_IDS)[number];
export type SpotKind = "note" | "mark" | "cliff" | "room" | "camp" | "stele" | "lost";

export interface SpotDef {
  kind: SpotKind;
  name: string;
  /** 每页不超过 60 字，最多 4 页。 */
  pages: readonly string[];
  /** 读过就学会。 */
  teaches?: RecipeId;
  /** 这一趟的目标，要带回火塘才算完成。 */
  gives?: ItemId;
  /** 带着其中一样才能通过。空列表表示这个版本还没有能用的工具。 */
  needs?: readonly ItemId[];
  /** 通过之后的话。 */
  passed?: string;
}

const CLIFF_TOOLS: readonly ItemId[] = ["grapple", "rig"];

export const SPOTS: Record<SpotId, SpotDef> = {
  "pro-note": {
    kind: "note",
    name: "压在石头下的字条",
    pages: ["是老岑的字：“绳子断了别扔。绑上一块铁片，就是只好钩子。前面那道断崖，用得上。”"],
    teaches: "grapple",
  },
  "pro-mark": {
    kind: "mark",
    name: "岩壁上的刻痕",
    pages: ["几道横线，一道比一道高。旁边刻着：“阿棠，六岁，非要跟来。”"],
  },
  "pro-cliff": {
    kind: "cliff",
    name: "断崖",
    pages: ["地面齐齐断开，风从底下往上灌。对面的平台上，支着一顶旧帐篷。"],
    needs: CLIFF_TOOLS,
    passed: "你甩出钩子，咬住对面的石笋，荡了过去。落脚的地方记下了，以后来去都方便。",
  },
  "pro-camp": {
    kind: "camp",
    name: "老岑的第一处营地",
    pages: ["帐篷收得整整齐齐，火堆早就冷透了。人不在。石头底下压着一本手记，像是特意留的。", "第一页只有一句：“别急着找火。先学会回来。”"],
    gives: "notebook",
  },
  "echo-lamp": {
    kind: "note",
    name: "挂过灯的铁钩",
    pages: ["钩子下面贴着字条：“晶石磨平，镶进铁圈，光就聚成一束。装到灯上，照得远，心就不慌。”"],
    teaches: "lens",
  },
  "echo-sign": {
    kind: "mark",
    name: "旧木牌",
    pages: ["牌子上写着：“此处以下，归引火人。”翻过来，背面是小孩画的火苗，一共七朵。"],
  },
  "echo-bed": {
    kind: "note",
    name: "睡过两夜的草铺",
    pages: ["地上铺着干苔，压出一个人的形状。墙上写着：“荧光菇塞进空水袋，没油也看得见路。”"],
    teaches: "glowBag",
  },
  "echo-room": {
    kind: "room",
    name: "封住的侧室",
    pages: ["石缝里透出冷风，后面是空的。钩绳帮不上忙，得有能凿开石头的工具。先记下，以后再来。"],
    needs: [],
  },
  "echo-cliff": {
    kind: "cliff",
    name: "断崖",
    pages: ["通道在这里断了，下面黑得看不见底。老岑的旧绳子还挂在对面，磨断了半截。"],
    needs: CLIFF_TOOLS,
    passed: "钩子咬稳了。你换掉老岑那半截旧绳，以后上下都走得了。",
  },
  "echo-letter": {
    kind: "note",
    name: "没寄出的信",
    pages: ["“阿棠：碑上第六个名字，是你外公。他取火那年，你娘刚会走路。这话我一直没敢跟你说。”"],
  },
  "echo-stele": {
    kind: "stele",
    name: "引火人石碑",
    pages: [
      "石碑比人还高，刻着七个名字，每个名字后面是取火的年头。最后一个是老岑。",
      "你把年头一个个相减：三十，二十八，二十四，二十一，十七，十三。老岑到今年，才八年。",
      "越来越短。",
      "你拓下碑文。纸背透出一行刻得很浅的小字：“火是借的。”",
    ],
    gives: "rubbing",
  },
  // 名字和文字由界面按里面的东西写。
  lost: { kind: "lost", name: "你掉的包", pages: ["上次倒下时掉在这里的，还没被什么东西翻过。"] },
};

/** 摆在哪：path 是主路上的位置（0 起点，1 终点），side 是离主路远的角落。 */
export type Place = { path: number } | "side" | "goal";

export interface StoryLayer extends LayerSpec {
  spots: readonly { id: SpotId; at: Place }[];
  /** nest 表示放在穴居兽窝边；near 表示主路两侧，不会错过。 */
  items: readonly { item: ItemId; count: number; at?: "nest" | "near" }[];
}

export interface Chapter {
  name: string;
  title: string;
  /** 固定地图的种子。换掉它，玩家画过的地图和关卡就对不上了。 */
  seed: number;
  goal: SpotId;
  item: ItemId;
  /** 火塘和备包页上的一句话目标。 */
  aim: string;
  advice: string;
  /** 第一次来回大约多少步。 */
  steps: number;
  layers: readonly StoryLayer[];
}

const lime = (temp: number, rest: Partial<StoryLayer>): StoryLayer => ({ cave: "limestone", temp, last: false, relic: false, spots: [], items: [], ...rest });

export const CHAPTERS: Record<ChapterId, Chapter> = {
  prologue: {
    name: "序章",
    title: "熄",
    seed: 28,
    goal: "pro-camp",
    item: "notebook",
    aim: "找到老岑的第一处营地，把手记带回来",
    advice: "只有一层，标准包足够。",
    steps: 120,
    layers: [
      lime(14, {
        last: true,
        hazards: ["rockfall"],
        beasts: ["bats"],
        sites: ["pack", "lake"],
        spots: [
          { id: "pro-note", at: { path: 0.2 } },
          { id: "pro-mark", at: { path: 0.6 } },
          { id: "pro-cliff", at: "goal" },
          { id: "pro-camp", at: "goal" },
        ],
        items: [
          { item: "rope", count: 2, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "glowcap", count: 2, at: "near" },
          { item: "moss", count: 1 },
          { item: "wax", count: 2 },
        ],
      }),
    ],
  },
  echo: {
    name: "第一章",
    title: "回声",
    seed: 29,
    goal: "echo-stele",
    item: "rubbing",
    aim: "到第 3 层找引火人石碑，拓下碑文带回来",
    advice: "溶洞黑，路也长，最磨精神。多带柴和灯油，钩绳别忘了。",
    steps: 420,
    layers: [
      lime(14, {
        spots: [
          { id: "echo-sign", at: { path: 0.3 } },
          { id: "echo-lamp", at: { path: 0.7 } },
        ],
        items: [
          { item: "rope", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "glowcap", count: 2 },
          { item: "moss", count: 2 },
          { item: "wax", count: 1 },
        ],
      }),
      lime(13, {
        spots: [
          { id: "echo-bed", at: { path: 0.4 } },
          { id: "echo-room", at: "side" },
          { id: "echo-cliff", at: "goal" },
        ],
        items: [
          { item: "rope", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "glowcap", count: 1 },
          { item: "moss", count: 1 },
          { item: "wax", count: 2 },
        ],
      }),
      lime(12, {
        last: true,
        spots: [
          { id: "echo-letter", at: { path: 0.5 } },
          { id: "echo-stele", at: "goal" },
        ],
        items: [
          { item: "iron", count: 1 },
          { item: "hide", count: 1, at: "nest" },
          { item: "glowcap", count: 2 },
          { item: "wax", count: 1 },
        ],
      }),
    ],
  },
};

export const chapterAfter = (id: ChapterId): ChapterId | null => CHAPTER_IDS[CHAPTER_IDS.indexOf(id) + 1] ?? null;

export type Speaker = "narrator" | "tang" | "he";
export const SPEAKERS: Record<Speaker, string> = { narrator: "", tang: "阿棠", he: "阿禾" };
export type Line = readonly [who: Speaker, text: string];

/** 对话的名字会写进存档，发布后不能改。 */
export const SCENE_IDS = ["opening", "prologue-done", "echo-open", "echo-done"] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export const SCENES: Record<SceneId, { title: string; lines: readonly Line[] }> = {
  opening: {
    title: "序章：熄",
    lines: [
      ["narrator", "炉村在雪山里，全靠村中央一团烧了百年的母火过冬。那火，是引火人从山洞最深处取回来的。"],
      ["narrator", "今年火又暗了，离上次取火才八年。引火人老岑进洞四十天，没有回来。"],
      ["tang", "洞口的火塘我守着，食水管够。你跟我爹学了三年背包、点灯。够不够用，进去就知道了。"],
      ["tang", "他的第一处营地不远。找到了就往回走，别逞强。你也不回来，我可背不动两个。"],
    ],
  },
  "prologue-done": {
    title: "手记的第一页",
    lines: [
      ["tang", "是他的字。“先学会回来”……他把第一页留给了你。"],
      ["he", "后面还夹着张图。溶洞底下有块石碑，他在那儿停了两天。"],
      ["tang", "那你也去看看。先把包重新理一理，捡回来的零碎都在拼合台上。"],
    ],
  },
  "echo-open": {
    title: "第一章：回声",
    lines: [
      ["tang", "石碑在第三层。第二层有道断崖，把钩绳带上。底下黑，待久了心慌，多备些灯油和柴。"],
      ["tang", "路上的东西别嫌破。铁片、兽皮、发光的菇，我爹什么都能拼到一块儿。"],
    ],
  },
  "echo-done": {
    title: "七个名字",
    lines: [
      ["tang", "三十年，二十八年……一次比一次短。是火不经烧了，还是山不肯给了？"],
      ["tang", "八年前我爹背火回来，冻掉了半截小指。可他明明说过，底下是热的。"],
      ["he", "石碑后面还有路。从那儿吹上来的风，是冷的。"],
      ["narrator", "第二章“冰下”还在路上。存档会留着，等新版本出来，从这里接着走。"],
    ],
  },
};
