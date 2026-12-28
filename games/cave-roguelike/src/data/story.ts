import type { CaveId, LayerSpec } from "./caves";
import type { ItemId } from "./items";
import type { RecipeId } from "./recipes";
import { GEAR } from "./story-rules";

export const CHAPTER_IDS = ["prologue", "echo", "ice", "hot", "rift", "heart"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

/** 地点的名字会写进存档，发布后不能改。 */
export const SPOT_IDS = [
  "pro-note",
  "pro-mark",
  "pro-cliff",
  "pro-camp",
  "echo-lamp",
  "echo-sign",
  "echo-bed",
  "echo-room",
  "echo-cliff",
  "echo-letter",
  "echo-stele",
  "lost",
  "echo-page",
  "ice-mark",
  "ice-note",
  "ice-letter",
  "ice-box",
  "ice-door",
  "ice-bunk",
  "ice-luda",
  "hot-sign",
  "hot-note",
  "hot-fuse",
  "hot-room",
  "hot-page",
  "hot-rubble",
  "hot-mark",
  "hot-camp",
  "rift-mark",
  "rift-note",
  "rift-lamps",
  "rift-niche",
  "rift-wind",
  "rift-line",
  "rift-cen",
  "heart-prints",
  "heart-note",
  "heart-tag",
  "heart-gate",
  "heart-line",
  "heart-fire",
  "heart-cen",
] as const;
export type SpotId = (typeof SPOT_IDS)[number];
export type SpotKind = "note" | "mark" | "camp" | "stele" | "lost" | "chest" | "friend" | "page" | "cliff" | "ice" | "room" | "rubble" | "wind" | "gate" | "fire";

/** 在火心前怎么选。名字会写进存档，发布后不能改。 */
export const ENDING_IDS = ["take", "split", "empty"] as const;
export type EndingId = (typeof ENDING_IDS)[number];

export interface EndingDef {
  name: string;
  /** 选之前就说清回去的路会怎样。 */
  about: string;
  /** 要先办到的事。 */
  needs?: readonly SpotId[];
  /** 选完日志里的话。 */
  done: string;
  /** 火进了灯里：回去的路上不再耗灯油。 */
  ember: boolean;
  /** 回程各层降到多少度，洞里全结冰。不写就不变。 */
  chill?: readonly number[];
}

export const ENDINGS: Record<EndingId, EndingDef> = {
  take: { name: "取尽", about: "把火全带走。灯不用再加油，但山里会马上变冷，回去一路都是冰。", done: "你把火全收进灯里。周围一下子冷下来，岩壁开始结冰。", ember: true, chill: [-17, -21] },
  split: { name: "分火", about: "只取一粒放进灯里。灯不用再加油，身上也暖和些，山里不会变冷。", needs: ["echo-page", "hot-page", "rift-cen"], done: "你取了一粒火放进灯里，点着了。剩下的火还在烧。", ember: true },
  empty: { name: "空手而归", about: "不取火，只带老岑回去。路上和来时一样，灯油要省着用。", done: "你没有动那团火。老岑没说什么，开始收拾东西。", ember: false },
};

export interface SpotDef {
  kind: SpotKind;
  name: string;
  /** 每页不超过 60 字，最多 4 页。 */
  pages: readonly string[];
  /** 读过就学会。 */
  teaches?: RecipeId;
  /** 要带回火塘才算数的东西：章节目标，或值 1 点属性的支线。 */
  gives?: ItemId;
  /** 拿到时日志里的话。 */
  got?: string;
  /** 带着其中一样才能通过。有这一项的都是关卡，过去之前看不见后面的东西。 */
  needs?: readonly ItemId[];
  /** 还不会拼工具时的提醒；会拼以后改为直接写配方。 */
  lack?: string;
  /** needs 里那件得拿在手里（或挂在灯钩上）、点着、有油。 */
  flame?: boolean;
  /** 通过要花的力量。 */
  effort?: number;
  /** 通过会用掉那件工具。 */
  spends?: boolean;
  /** 通过之后的话。 */
  passed?: string;
  /** 带着这样东西才多出来的一页，插在最后一页前面。 */
  also?: { item: ItemId; page: string };
  /** 看完要三选一，见 ENDINGS。每一趟都重新选。 */
  endings?: boolean;
  /** 动手那个按钮上的字，{tool} 换成用的工具。不写就是“记下”。 */
  act?: string;
}

const CLIFF: Pick<SpotDef, "kind" | "name" | "needs" | "lack" | "act"> = {
  kind: "cliff",
  name: "断崖",
  needs: ["grapple", "rig"],
  lack: "得有个带绳子的钩子。手上的东西也许能拼一个。",
  act: "用{tool}过去",
};
const SEALED: Pick<SpotDef, "kind" | "needs" | "lack" | "effort" | "act"> = {
  kind: "room",
  needs: ["pick"],
  lack: "得有能凿石头的工具。现在没有，以后再来。",
  effort: GEAR.pickEffort,
  act: "用{tool}凿开",
};

export const SPOTS: Record<SpotId, SpotDef> = {
  "pro-note": {
    kind: "note",
    name: "压在石头下的字条",
    pages: ["是老岑的字：“绳子断了别扔，绑块铁片能当钩子。前面那道断崖就这么过。”"],
    teaches: "grapple",
  },
  "pro-mark": {
    kind: "mark",
    name: "岩壁上的刻痕",
    pages: ["岩壁上划了几道横线，是量身高用的。最低那道旁边写着：“阿棠，六岁。”"],
  },
  "pro-cliff": {
    ...CLIFF,
    pages: ["路断了，中间是道崖，跳不过去。对面平台上有顶旧帐篷。"],
    passed: "你用钩子钩住对面的石笋，荡了过去。绳子留在这儿，下次可以直接走。",
  },
  "pro-camp": {
    kind: "camp",
    name: "老岑的第一处营地",
    pages: ["帐篷收好了，火堆是冷的，老岑不在。石头底下压着一本手记。", "第一页写着：“吃的剩一半就往回走，走到哪儿都一样。”"],
    gives: "notebook",
    act: "收好手记",
  },
  "echo-lamp": {
    kind: "note",
    name: "挂过灯的铁钩",
    pages: ["钩子下面贴着字条：“晶石磨平，拿铁片箍个圈，装在灯前头，能照远不少。”"],
    teaches: "lens",
  },
  "echo-sign": {
    kind: "mark",
    name: "旧木牌",
    pages: ["牌子上写着：“引火人以外，不要再往下走。”背面有小孩拿炭画的火苗，画了七朵。"],
  },
  "echo-bed": {
    kind: "note",
    name: "睡过两夜的草铺",
    pages: ["地上铺着干苔，有人在这儿睡过。墙上写着：“荧光菇装进空水袋里能照亮，没油的时候用。”"],
    teaches: "glowBag",
  },
  "echo-room": {
    ...SEALED,
    name: "封住的侧室",
    pages: ["石缝里往外冒冷风，后面应该是空的。封口的石头很厚，边上有撬过的印子，没撬开。"],
    passed: "你用骨镐凿开一个口子钻进去。里面不大，石台上放着一张纸。",
  },
  "echo-cliff": {
    ...CLIFF,
    pages: ["路又断了，下面太黑，看不见底。老岑的绳子还挂在对面，磨断了。"],
    passed: "钩子钩牢了。你把老岑那截断绳换掉，以后上下都能走。",
  },
  "echo-letter": {
    kind: "note",
    name: "没寄出的信",
    pages: ["“阿棠：碑上第六个名字是你外公。他去取火那年，你刚出生。我一直没跟你说过。”"],
  },
  "echo-stele": {
    kind: "stele",
    name: "引火人石碑",
    pages: ["石碑很高，上面刻着七个名字，名字后面是取火的年份。最后一个是老岑。", "你算了算每次隔多少年：三十，二十八，二十四，二十一，十七，十三。老岑到今年，才八年。", "间隔一次比一次短。", "你把碑文拓了下来。拓完才看见，最底下还有一行小字：“火是借的。”"],
    gives: "rubbing",
    act: "拓下碑文",
  },
  "echo-page": {
    kind: "page",
    name: "《分火》残页",
    pages: ["石台上全是灰，中间放着半张纸，纸角写着“分火”两个字。"],
    gives: "pageOne",
    got: "收好了《分火》残页一，带回去给阿棠看看。",
    act: "收好残页",
  },
  "ice-mark": {
    kind: "mark",
    name: "冰里的镐痕",
    pages: ["冰里能看见岩壁，上面一排排都是镐印，有胸口那么高。以前有人在这儿挖矿，那时候还没有冰。"],
  },
  "ice-note": {
    kind: "note",
    name: "冻硬的字条",
    pages: ["是老岑的字：“铁凿子碰冰就崩口。化石比铁硬，冻不坏，绑上铁片能当镐用。”"],
    teaches: "pick",
  },
  "ice-letter": {
    kind: "note",
    name: "留给老岑的话",
    pages: ["“老岑：你要是先上来了就别等我，我下去看一眼。箱子太沉，放在岔路头上了。鲁大”"],
  },
  "ice-box": {
    kind: "chest",
    name: "鲁大的工具箱",
    pages: ["铁皮箱子冻在地上，盖子上刻着个“鲁”字。撬几下就松了，提得动。"],
    gives: "toolbox",
    got: "拿到了鲁大的工具箱，带回去还给他。",
    act: "带上箱子",
  },
  "ice-door": {
    kind: "ice",
    name: "冰门",
    pages: ["路被一整面冰封住了。贴上去能听见底下有人在敲，敲三下，停一会儿，再敲三下。"],
    needs: ["pick"],
    lack: "铁片一碰就崩口，得找比铁硬的东西来凿。",
    effort: GEAR.pickEffort,
    passed: "冰墙凿开了，刚够一个人过。底下的敲击声停了，接着敲得更急。",
    act: "用{tool}凿开",
  },
  "ice-bunk": {
    kind: "mark",
    name: "矿工的旧铺位",
    pages: ["一排石床，墙上还钉着汗巾和草帽。有人在床头刻了字：“太热了，明天光膀子干。鲁大”"],
  },
  "ice-luda": {
    kind: "friend",
    name: "困在底层的鲁大",
    pages: ["石缝里坐着个大胡子老头，手里拿着半截镐把。“可算来人了！我敲了二十多天，手都敲肿了。”", "“老岑啊？没碰见，他应该还在下头。你扶我一把，我能走，就是慢点。”"],
    gives: "luda",
    got: "鲁大跟着你了，带他回洞口。",
    act: "扶他起来",
  },
  "hot-sign": {
    kind: "mark",
    name: "晒脱皮的木牌",
    pages: ["木牌上写着：“采冰往下走。”牌子烤得卷了边。底下现在没有冰，全是热气。"],
  },
  "hot-note": {
    kind: "note",
    name: "熏黄的字条",
    pages: ["是老岑的字：“硫磺和干苔裹一块儿点着，烟很呛，野兽闻见就跑。干苔在我铺上，自己拿。”"],
    teaches: "smoke",
  },
  "hot-fuse": {
    kind: "note",
    name: "刻了字的铁皮",
    pages: ["铁皮上刻着：“熏包塞进铁皮筒里，封紧，点着会炸。人躲到拐角后面去，别探头。”"],
    teaches: "blast",
  },
  "hot-room": {
    ...SEALED,
    name: "封住的侧室",
    pages: ["墙上有一块是拿石头砌起来的，缝里抹了泥。不是塌的，是有人封上的。"],
    lack: "用爆破筒会把里面也炸塌，得找能慢慢凿的工具。",
    passed: "你用骨镐把封泥敲掉，里面很热。桌上放着一盏空灯，灯下压着纸。",
  },
  "hot-page": {
    kind: "page",
    name: "《分火》残页",
    pages: ["空灯底下压着半张纸，烤得发脆。撕口很整齐，应该是故意撕开的。"],
    gives: "pageTwo",
    got: "收好了《分火》残页二，带回去再细看。",
    act: "收好残页",
  },
  "hot-rubble": {
    kind: "rubble",
    name: "碎石堆",
    pages: ["通道塌了，全是碎石。挖下来一块，上面又滑下来几块。石头缝里吹出来的风很烫。"],
    needs: ["blast"],
    lack: "这么挖挖不完，得炸开。附近也许有老岑留的字条。",
    spends: true,
    passed: "你点着引线，躲到拐角后面。炸完过去一看，路通了。",
    act: "用{tool}炸开",
  },
  "hot-mark": {
    kind: "mark",
    name: "泉边的刻度",
    pages: ["岩壁上一道道刻着水位，旁边写了年份。水位一年比一年低。最近几年是老岑的字。"],
  },
  "hot-camp": {
    kind: "camp",
    name: "老岑的第二处营地",
    pages: ["帐篷塌了一半，水袋全空了，摞在一边。火堆里没有柴，只剩几根烧过的灯芯。", "他的灯摔在石头上，灯肚子裂了。底下压着张字条，写着：“火心在缩。”", "地上有脚印，往更深的地方去了，有一只脚是拖着走的。没有往回走的。"],
    gives: "brokenLamp",
    got: "收好了灯和字条，可以回洞口了。",
    act: "收好灯和字条",
  },
  "rift-mark": {
    kind: "mark",
    name: "冰壁上的手印",
    pages: ["冰上有个手印，化进去挺深，小指短了一截。是老岑的，应该刚按上去没几天。"],
  },
  "rift-note": {
    kind: "note",
    name: "压在冰下的字条",
    pages: ["是老岑的字：“冰珠和火欧泊都磨薄，扣在一起当灯罩。一边凉一边烫，风吹不进去。”"],
    teaches: "shade",
  },
  "rift-lamps": {
    kind: "note",
    name: "三盏灭了的灯",
    pages: ["石台上放着三盏旧灯，油都是满的，灯芯全烧焦了。", "墙上是老岑的字：“裂谷风大，这几盏都给吹灭了。灯外头得加罩子。”"],
    teaches: "undying",
  },
  "rift-niche": {
    kind: "page",
    name: "石龛",
    pages: ["里面放着一副手套，左手小指那儿剪短了，又缝上了。底下压着半封信，开头写着“阿棠”。"],
    gives: "letter",
    got: "收好了没写完的信，带回去给阿棠。",
    act: "收好信",
  },
  "rift-wind": {
    kind: "wind",
    name: "风口",
    pages: ["冷风和热风在这儿撞上了，风特别大。普通的灯拿过去就灭。"],
    needs: ["undying"],
    flame: true,
    lack: "前面太黑，没灯走不了。得有一盏吹不灭的灯，老岑那盏带来了吗？",
    passed: "灯晃了几下，没灭。你提着灯走过了风口。",
    act: "举着{tool}过去",
  },
  "rift-line": {
    kind: "mark",
    name: "冰和火的分界",
    pages: ["左边的岩壁结着霜，右边的烫手，中间分得很清楚。有人用炭笔沿着界线画过，写着：“比去年又低了。”"],
  },
  "rift-cen": {
    kind: "camp",
    name: "老岑落脚的地方",
    pages: ["这儿没有帐篷，地上铺了件旧棉袄，旁边用三块石头围了个火堆。", "你摸了摸灰，还是热的。", "石头底下压着一页纸，背面用炭写着：“灯坏了，我摸黑往下走。阿禾要是来了，把灯带上。”"],
    gives: "pageThree",
    got: "收好了《分火》残页三。老岑就在下面，先回洞口。",
    act: "收好残页",
  },
  "heart-prints": {
    kind: "mark",
    name: "灰上的脚印",
    pages: ["热灰上有一串新脚印，一只深一只浅，是崴了脚的人走的。都是往里去的。"],
  },
  "heart-note": {
    kind: "note",
    name: "烤焦的字条",
    pages: ["是老岑的字：“石门烧红了，千万别用手推。冰珠泡在水袋里，泼上去，石头一激就裂。”"],
    teaches: "coldWater",
  },
  "heart-tag": {
    kind: "page",
    name: "石缝里的灯牌",
    pages: ["石缝里卡着一块铜牌，花纹磨平了，还能看出一个“六”字。背面刻着：“给囡囡，回家教你点灯。”"],
    gives: "tag",
    got: "收好了旧灯牌，带回去给阿棠。",
    act: "收好灯牌",
  },
  "heart-gate": {
    kind: "gate",
    name: "烧红的石门",
    pages: ["两扇石板烧得通红，中间有道裂缝，又被烤得粘上了。奇怪的是，门缝里吹出来的是冷风。"],
    needs: ["coldWater"],
    lack: "镐一碰就软，炸也炸不开。得泼点特别凉的东西。",
    spends: true,
    passed: "冰水一泼上去，石门就裂成了两半。里面吹出来一股冷风。",
    act: "泼上{tool}",
  },
  "heart-line": {
    kind: "mark",
    name: "霜底下的七道圈",
    pages: ["把霜抹开，地上刻着七道圈，应该是每次取火时火心的大小。最里面那道，比手掌大不了多少。"],
  },
  "heart-fire": {
    kind: "fire",
    name: "火心",
    pages: [
      "周围全是霜，中间有一小团火，只有拳头那么大。老岑坐在旁边，脚上缠着布条。",
      "“阿禾？你怎么下来了。”他愣了一下，“坐吧。八年前我在这儿伸手试过，想只取一粒，把手指烧了。”",
      "“上回来还有脸盆那么大，现在就剩这点了。我想了好几天，不知道该不该拿。你说呢？”",
    ],
    also: { item: "undying", page: "他看见你提的灯，拿过去翻来覆去看了看。“这铁皮是鲁大箍的吧？手艺还是这么糙。能亮就行。”" },
    endings: true,
  },
  "heart-cen": {
    kind: "friend",
    name: "守着火的老岑",
    pages: ["他撑着石头站了一下，没站住。“脚崴了，好些天了。水也喝完了。”", "“吃的剩一半就往回走，这话还是我写的。”他把胳膊搭在你肩上。往后的吃喝得分他一半。"],
    gives: "cen",
    got: "你把老岑扶了起来，带他回洞口。",
    act: "扶他起来",
  },
  // 名字和文字由界面按里面的东西写。
  lost: { kind: "lost", name: "你掉的包", pages: ["上次倒下时掉在这里的，东西都还在。"] },
};

/** 摆在哪：path 是主路上的位置（0 起点，1 终点），side 是离主路远的角落，behind 藏在同一格的关卡后面（要写在它后面）。 */
export type Place = { path: number } | { behind: SpotId } | "side" | "goal";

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
  cave: CaveId;
  /** 火塘和备包页上的一句话目标。 */
  aim: string;
  advice: string;
  /** 分配属性时的提醒。 */
  attrTip?: string;
  /** 第一次来回大约多少步。 */
  steps: number;
  layers: readonly StoryLayer[];
}

const layerIn =
  (cave: CaveId) =>
  (temp: number, rest: Partial<StoryLayer>): StoryLayer => ({ cave, temp, last: false, relic: false, spots: [], items: [], ...rest });
const lime = layerIn("limestone");
const ice = layerIn("ice");
const hot = layerIn("hot");

export const CHAPTERS: Record<ChapterId, Chapter> = {
  prologue: {
    name: "序章",
    title: "熄",
    seed: 28,
    cave: "limestone",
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
    cave: "limestone",
    goal: "echo-stele",
    item: "rubbing",
    aim: "到第 3 层找引火人石碑，拓下碑文带回来",
    advice: "路长，洞里又黑，精神掉得快。多带柴和灯油，还有钩绳。",
    attrTip: "第一章不冷也不热，体质暂时用不上，先加胆识比较划算。",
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
          { id: "echo-page", at: { behind: "echo-room" } },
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
  ice: {
    name: "第二章",
    title: "冰下",
    seed: 38,
    cave: "ice",
    goal: "ice-luda",
    item: "luda",
    aim: "到第 3 层找到困住的鲁大，带他回来",
    advice: "越往下越冷，先拼好斗篷，多带口粮。背得重就绕开薄冰。",
    attrTip: "冰窟冷，食物和力量掉得快，加体质有用，胆识也不亏。",
    steps: 420,
    layers: [
      ice(-2, {
        spots: [
          { id: "ice-mark", at: { path: 0.3 } },
          { id: "ice-note", at: { path: 0.6 } },
        ],
        items: [
          { item: "fossil", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "moss", count: 2 },
          { item: "rope", count: 1 },
        ],
      }),
      ice(-7, {
        spots: [
          { id: "ice-letter", at: { path: 0.4 } },
          { id: "ice-box", at: "side" },
          { id: "ice-door", at: "goal" },
        ],
        items: [
          { item: "fossil", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "moss", count: 1 },
          { item: "wax", count: 1 },
        ],
      }),
      ice(-12, {
        last: true,
        spots: [
          { id: "ice-bunk", at: { path: 0.5 } },
          { id: "ice-luda", at: "goal" },
        ],
        items: [
          { item: "hide", count: 1, at: "nest" },
          { item: "coin", count: 2 },
          { item: "pearl", count: 1 },
        ],
      }),
    ],
  },
  hot: {
    name: "第三章",
    title: "沸泉",
    seed: 18,
    cave: "hot",
    goal: "hot-camp",
    item: "brokenLamp",
    aim: "到第 3 层找老岑的第二处营地",
    advice: "很热，水掉得快。多带水袋，穿上隔热披风。",
    attrTip: "沸泉热，水掉得快，体质最有用。水背得多，也可以加点脚力。",
    steps: 420,
    layers: [
      hot(36, {
        spots: [
          { id: "hot-sign", at: { path: 0.3 } },
          { id: "hot-note", at: { path: 0.6 } },
        ],
        items: [
          { item: "sulfur", count: 2, at: "near" },
          { item: "moss", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "rope", count: 1 },
        ],
      }),
      hot(40, {
        spots: [
          { id: "hot-fuse", at: { path: 0.4 } },
          { id: "hot-room", at: "side" },
          { id: "hot-page", at: { behind: "hot-room" } },
          { id: "hot-rubble", at: "goal" },
        ],
        items: [
          { item: "sulfur", count: 1, at: "near" },
          { item: "moss", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "fossil", count: 1 },
          { item: "coin", count: 1 },
          // 排在最后，不挪动前面几样的位置。
          { item: "opal", count: 1 },
        ],
      }),
      hot(44, {
        last: true,
        spots: [
          { id: "hot-mark", at: { path: 0.5 } },
          { id: "hot-camp", at: "goal" },
        ],
        items: [
          { item: "sulfur", count: 2 },
          { item: "hide", count: 1, at: "nest" },
          { item: "coin", count: 1 },
        ],
      }),
    ],
  },
  rift: {
    name: "第四章",
    title: "裂谷",
    seed: 2,
    cave: "ice",
    goal: "rift-cen",
    item: "pageThree",
    aim: "到第 3 层找老岑的落脚处",
    advice: "斗篷和披风都要带，冷了热了就换。带上老岑的灯和一捆柴。",
    attrTip: "裂谷一会儿冷一会儿热，底下还黑，体质和胆识都有用。",
    steps: 360,
    layers: [
      ice(-6, {
        spots: [
          { id: "rift-mark", at: { path: 0.3 } },
          { id: "rift-note", at: { path: 0.6 } },
        ],
        items: [
          { item: "pearl", count: 1, at: "near" },
          { item: "iron", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "moss", count: 2 },
          { item: "wax", count: 1 },
        ],
      }),
      hot(40, {
        spots: [
          { id: "rift-lamps", at: { path: 0.4 } },
          { id: "rift-niche", at: "side" },
          { id: "rift-wind", at: "goal" },
        ],
        items: [
          { item: "opal", count: 1, at: "near" },
          { item: "sulfur", count: 1, at: "near" },
          { item: "moss", count: 1, at: "near" },
          { item: "rope", count: 1 },
          { item: "coin", count: 1 },
        ],
      }),
      // 从冰的一头走到火的一头，半路要换一次外衣。
      lime(-6, {
        tempTo: 40,
        last: true,
        hazards: ["rockfall", "rockfall"],
        beasts: ["bats", "crawler"],
        sites: ["pack", "voice"],
        spots: [
          { id: "rift-line", at: { path: 0.5 } },
          { id: "rift-cen", at: "goal" },
        ],
        items: [
          { item: "hide", count: 1, at: "nest" },
          { item: "fossil", count: 1 },
          { item: "coin", count: 2 },
        ],
      }),
    ],
  },
  heart: {
    name: "第五章",
    title: "火心",
    seed: 67,
    cave: "hot",
    goal: "heart-cen",
    item: "cen",
    aim: "到第 2 层找到老岑，带他回来",
    advice: "上层热下层冷，带两件外衣，多带吃喝。",
    attrTip: "第一层最热，第二层最冷，体质最有用。回来那段路也费精神。",
    steps: 200,
    layers: [
      hot(54, {
        spots: [
          { id: "heart-prints", at: { path: 0.25 } },
          { id: "heart-note", at: { path: 0.55 } },
          { id: "heart-tag", at: "side" },
          { id: "heart-gate", at: "goal" },
        ],
        items: [
          { item: "pearl", count: 2, at: "near" },
          { item: "moss", count: 1, at: "near" },
          { item: "sulfur", count: 1, at: "near" },
          { item: "hide", count: 1, at: "nest" },
          { item: "opal", count: 1 },
        ],
      }),
      // 离火心越近越冷：热都缩进那一小团火里了。
      ice(42, {
        tempTo: -24,
        last: true,
        hazards: ["rockfall", "rockfall"],
        beasts: ["crawler"],
        sites: ["pack", "voice"],
        spots: [
          { id: "heart-line", at: { path: 0.5 } },
          { id: "heart-fire", at: "goal" },
          { id: "heart-cen", at: "goal" },
        ],
        items: [
          { item: "hide", count: 1, at: "nest" },
          { item: "wax", count: 1 },
          { item: "coin", count: 1 },
        ],
      }),
    ],
  },
};

/** 这一章的结尾能选；走完了还能重返，每趟从头选过。 */
export const endsIn = (id: ChapterId): boolean => CHAPTERS[id].layers.some((l) => l.spots.some((o) => SPOTS[o.id].endings));

/** 一章里的支线：带回来各得 1 点属性，每个只算一次。 */
export const sidesOf = (id: ChapterId): SpotId[] => CHAPTERS[id].layers.flatMap((l) => l.spots.map((o) => o.id)).filter((o) => SPOTS[o].gives && o !== CHAPTERS[id].goal);

export const chapterAfter = (id: ChapterId): ChapterId | null => CHAPTER_IDS[CHAPTER_IDS.indexOf(id) + 1] ?? null;
