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
  take: { name: "取尽", about: "整团火都带走。灯不再耗油，可山会立刻冷下来，回去的路全是冰。", done: "整团火收进了灯里。身后咔咔作响，冰追着你往上长。", ember: true, chill: [-17, -21] },
  split: { name: "分火", about: "只取一粒，养在灯里。灯不再耗油，还能暖身子，山也不会变冷。", needs: ["echo-page", "hot-page", "rift-cen"], done: "一粒火顺着灯芯爬进灯里，站住了。剩下的火晃了晃，还在烧。", ember: true },
  empty: { name: "空手而归", about: "火留给山，人带回家。路和来时一样，灯油省着用。", done: "你把手收了回来。那团火好像松了口气，慢慢亮了一点。", ember: false },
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
  lack: "得有能钩住对面的东西。也许两样东西能拼出来。",
  act: "用{tool}过去",
};
const SEALED: Pick<SpotDef, "kind" | "needs" | "lack" | "effort" | "act"> = {
  kind: "room",
  needs: ["pick"],
  lack: "钩绳帮不上忙，得有能凿开石头的工具。先记下，以后再来。",
  effort: GEAR.pickEffort,
  act: "用{tool}凿开",
};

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
    ...CLIFF,
    pages: ["地面齐齐断开，风从底下往上灌。对面的平台上，支着一顶旧帐篷。"],
    passed: "你甩出钩子，咬住对面的石笋，荡了过去。落脚的地方记下了，以后来去都方便。",
  },
  "pro-camp": {
    kind: "camp",
    name: "老岑的第一处营地",
    pages: ["帐篷收得整整齐齐，火堆早就冷透了。人不在。石头底下压着一本手记，像是特意留的。", "第一页只有一句：“别急着找火。先学会回来。”"],
    gives: "notebook",
    act: "收好手记",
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
    ...SEALED,
    name: "封住的侧室",
    pages: ["石缝里透出冷风，后面是空的。封口的石头又厚又硬，边上有人试着撬过，没撬动。"],
    passed: "骨镐啃开一个口子，冷风扑了你一脸。里面不大，石台上压着一张纸。",
  },
  "echo-cliff": {
    ...CLIFF,
    pages: ["通道在这里断了，下面黑得看不见底。老岑的旧绳子还挂在对面，磨断了半截。"],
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
    act: "拓下碑文",
  },
  "echo-page": {
    kind: "page",
    name: "《分火》残页",
    pages: ["石台上落满灰，只有这张纸底下是干净的。纸角写着两个字：“分火”。"],
    gives: "pageOne",
    got: "收好了《分火》残页一。带回火塘给阿棠看看。",
    act: "收好残页",
  },
  "ice-mark": {
    kind: "mark",
    name: "冰里的镐痕",
    pages: ["冰底下的岩壁上，一排排全是镐痕，齐胸高。凿它们的时候，这里还没有冰。"],
  },
  "ice-note": {
    kind: "note",
    name: "冻硬的字条",
    pages: ["是老岑的字：“铁凿子一碰冰就崩口。骨头化的石头反倒越冻越硬，镶上铁片，就是把好镐。”"],
    teaches: "pick",
  },
  "ice-letter": {
    kind: "note",
    name: "留给老岑的话",
    pages: ["“老岑：你要是先上来，别等我，我去底下看一眼就回。箱子太沉，搁在岔路尽头了。——鲁”"],
  },
  "ice-box": {
    kind: "chest",
    name: "鲁大的工具箱",
    pages: ["铁皮箱子冻在地上，盖子上刻着个“鲁”字。撬松了，倒也提得动。"],
    gives: "toolbox",
    got: "提起了鲁大的工具箱。带回火塘还给他。",
    act: "带上箱子",
  },
  "ice-door": {
    kind: "ice",
    name: "冰门",
    pages: ["整条通道冻成了一面冰墙。贴上去听，底下有人在敲：三下，停一停，又三下。"],
    needs: ["pick"],
    lack: "钩绳没用，铁片一碰就崩口。得有比铁还硬的东西来凿。",
    effort: GEAR.pickEffort,
    passed: "冰墙裂开，塌出一人宽的口子。敲击声停了一下，接着敲得更急了。",
    act: "用{tool}凿开",
  },
  "ice-bunk": {
    kind: "mark",
    name: "矿工的旧铺位",
    pages: ["一排石床，墙上钉着汗巾和草帽。有人刻着：“热死个人，明天光膀子干。——鲁，二十岁”"],
  },
  "ice-luda": {
    kind: "friend",
    name: "困在底层的鲁大",
    pages: ["石缝里缩着个大胡子老头，手里攥着半截镐把。“敲了二十多天，总算敲来个活人。”", "“老岑？没见着。他比我走得深。扶我一把，路上我不拖你后腿。”"],
    gives: "luda",
    got: "鲁大跟在你身后。现在活着走回洞口！",
    act: "扶他起来",
  },
  "hot-sign": {
    kind: "mark",
    name: "晒脱皮的木牌",
    pages: ["“采冰处，往下。”木牌烤得卷了边。底下早就没有冰，只有白汽往上翻。"],
  },
  "hot-note": {
    kind: "note",
    name: "熏黄的字条",
    pages: ["是老岑的字：“硫磺掺上干苔，一点就冒浓烟，野兽闻着就躲。我的铺盖拆了，干苔随便拿。”"],
    teaches: "smoke",
  },
  "hot-fuse": {
    kind: "note",
    name: "铁皮上的字",
    pages: ["一块铁皮上刻着：“熏包塞进铁皮筒，封死口，就不冒烟了，它炸。人退到拐角后面去。”"],
    teaches: "blast",
  },
  "hot-room": {
    ...SEALED,
    name: "封住的侧室",
    pages: ["一圈石头砌得整整齐齐，缝里糊着泥。不是塌的，是有人从外面封上的。"],
    lack: "爆破筒会把里面一起炸塌。得有能一点点凿开的工具。",
    passed: "骨镐敲掉封泥，热气裹着纸灰涌出来。里面供着一盏空灯，灯下压着纸。",
  },
  "hot-page": {
    kind: "page",
    name: "《分火》残页",
    pages: ["空灯底下压着半张纸，热得发脆。撕口很齐，像是有人特意分开收着的。"],
    gives: "pageTwo",
    got: "收好了《分火》残页二。带回火塘再细看。",
    act: "收好残页",
  },
  "hot-rubble": {
    kind: "rubble",
    name: "碎石堆",
    pages: ["通道塌死了，石头一块压着一块，凿下一块又滑下来三块。缝里吹出滚烫的风。"],
    needs: ["blast"],
    lack: "一块块搬不完，得一口气炸开。看看附近有没有老岑留下的话。",
    spends: true,
    passed: "你点着引线，退到拐角后面。轰的一声，碎石滚了一地，路通了。",
    act: "用{tool}炸开",
  },
  "hot-mark": {
    kind: "mark",
    name: "泉边的刻度",
    pages: ["岩壁上刻着一道道水位，旁边是年份。水一年比一年低，字一年比一年抖。"],
  },
  "hot-camp": {
    kind: "camp",
    name: "老岑的第二处营地",
    pages: [
      "帐篷塌了半边，水袋全是空的，码得整整齐齐。火堆里没有柴，只有烧过的灯芯。",
      "他的灯摔在石头上，灯肚子裂了口。底下压着字条，只有一句：“火心在缩。”",
      "脚印从营地继续往下，一步比一步拖得长。没有回来的。",
    ],
    gives: "brokenLamp",
    got: "收好了摔裂的灯和字条。现在活着走回洞口！",
    act: "收好灯和字条",
  },
  "rift-mark": {
    kind: "mark",
    name: "冰壁上的手印",
    pages: ["冰壁上按着一个手印，化进去半寸深，小指短了一截。手印里头还没结上新霜。"],
  },
  "rift-note": {
    kind: "note",
    name: "压在冰下的字条",
    pages: ["是老岑的字：“冰珠和火欧泊，磨薄了对扣在一起，半边凉半边烫，风碰上就散。就是个灯罩。”"],
    teaches: "shade",
  },
  "rift-lamps": {
    kind: "note",
    name: "三盏灭了的灯",
    pages: ["石台上并排三盏灯，一盏比一盏老。油都是满的，芯子全焦了。", "墙上是老岑的字：“裂谷的风，什么灯都吹得灭。灯外头得有罩子，才养得住火。”"],
    teaches: "undying",
  },
  "rift-niche": {
    kind: "page",
    name: "石龛",
    pages: ["石龛里收着一副手套，左手小指剪掉了半截，缝得很密。底下压着半封信，抬头写着“阿棠”。"],
    gives: "letter",
    got: "收好了没写完的信。带回火塘交给阿棠。",
    act: "收好信",
  },
  "rift-wind": {
    kind: "wind",
    name: "风口",
    pages: ["冷风从左边灌进来，热风从右边扑过来，在这儿撞成一团。寻常的灯一凑过去就灭。"],
    needs: ["undying"],
    lack: "摸黑下去就是送死。得有一盏风吹不灭的灯，老岑那盏灯带来了吗？",
    passed: "灯焰晃了两晃，站直了。你举着灯走进风里，身后的脚印一下子被吹平。",
    act: "举着{tool}过去",
  },
  "rift-line": {
    kind: "mark",
    name: "冰和火的分界",
    pages: ["左边的岩壁结着霜，右边的烫手，中间一道线直直往下。有人用炭笔描过，旁边写着：“还在沉。”"],
  },
  "rift-cen": {
    kind: "camp",
    name: "老岑落脚的地方",
    pages: [
      "没有帐篷，只有一件铺在地上的旧袄。旁边三块石头围着一小堆灰。",
      "你把手伸进灰里。是热的。",
      "石头底下压着一页纸，纸背有一行炭字：“没了灯，我摸黑下去。阿禾，你要是带着灯来，就跟上。”",
    ],
    gives: "pageThree",
    got: "收好了《分火》残页三。老岑就在下面，先活着走回洞口！",
    act: "收好残页",
  },
  "heart-prints": {
    kind: "mark",
    name: "灰上的脚印",
    pages: ["热灰上一串新脚印，一只深，一只浅，拖着走的。全朝里，没有一个朝外。"],
  },
  "heart-note": {
    kind: "note",
    name: "烤焦的字条",
    pages: ["是老岑的字：“石门烧红了，千万别拿手推。凉得扎手的珠子丢进水袋，泼上去，它自己就裂。”"],
    teaches: "coldWater",
  },
  "heart-tag": {
    kind: "page",
    name: "石缝里的灯牌",
    pages: ["石缝里卡着一块铜牌，花纹磨平了，只剩一个“六”字。翻过来，背面刻着：“给囡囡，回家教你点灯。”"],
    gives: "tag",
    got: "收好了旧灯牌。带回火塘交给阿棠。",
    act: "收好灯牌",
  },
  "heart-gate": {
    kind: "gate",
    name: "烧红的石门",
    pages: ["两扇石板烧得通红，中间一道裂缝，刚被热气重新焊上。贴近了听，门缝里漏出来的，却是冷风。"],
    needs: ["coldWater"],
    lack: "镐一碰就软，炸也炸不透。得有够凉的东西泼上去。",
    spends: true,
    passed: "冰水泼上去，石门嘶的一声，从中间裂成两半。冷风扑了你一脸。",
    act: "泼上{tool}",
  },
  "heart-line": {
    kind: "mark",
    name: "霜底下的七道圈",
    pages: ["抹开霜，地上刻着七道圈，是从前火心的边。一道比一道往里缩，最里面那道，只比手掌大一点。"],
  },
  "heart-fire": {
    kind: "fire",
    name: "火心",
    pages: [
      "四面都是霜，只有中间一小团火，拳头那么大，一明一暗，像在喘气。旁边坐着个人，脚上缠着布条。",
      "“别怕，它认得人。”老岑没回头，“八年前我把小指伸进去过，想试试能不能只取一粒。没成。”",
      "“就剩这么点了。怎么取，我守了这些天，也没敢定。”他往旁边挪了挪，“你来。”",
    ],
    also: { item: "undying", page: "他看见你手里的灯，愣住了，伸手摸了摸灯肚子上的铁箍。“……它还亮着。”" },
    endings: true,
  },
  "heart-cen": {
    kind: "friend",
    name: "守着火的老岑",
    pages: ["他撑着石头想站，没站起来。“崴了，好些天了。来的时候净想着火，没想过怎么回去。水也喝完了。”", "“先学会回来。”他念叨了一句，自己先笑了，把胳膊搭到你肩上。往后的吃喝，得分他一半。"],
    gives: "cen",
    got: "老岑扶着你站起来了。现在活着走回洞口！",
    act: "扶他起来",
  },
  // 名字和文字由界面按里面的东西写。
  lost: { kind: "lost", name: "你掉的包", pages: ["上次倒下时掉在这里的，还没被什么东西翻过。"] },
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
    advice: "溶洞黑，路也长，最磨精神。多带柴和灯油，钩绳别忘了。",
    attrTip: "第一章的溶洞不冷也不热，体质暂时用不上；最磨人的是精神。",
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
    advice: "越往下越冷，斗篷先拼好。口粮要带足，背得沉就绕开薄冰。",
    attrTip: "冰窟冷，食物和力量掉得快，体质有用；胆识照样让你走得更久。",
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
    advice: "热得厉害，水掉得飞快。多带水袋，披上隔热披风。",
    attrTip: "沸泉热，水掉得飞快，体质最管用；背的水多，脚力也用得上。",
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
    advice: "斗篷和披风都带上，勤换。老岑的灯别忘了，柴也带一捆。",
    attrTip: "裂谷忽冷忽热，底下又黑，最磨人的是精神；体质和胆识都管用。",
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
    advice: "上烫下冷，两件外衣都带。回来是两个人，吃喝多备。",
    attrTip: "上头最热，底下最冷，体质最管用；精神也得留到回来的路上。",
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
