import type { ItemId } from "./items";
import type { RecipeId } from "./recipes";
import type { EndingId } from "./story";

export type Speaker = "narrator" | "tang" | "he" | "lu" | "cen";
export const SPEAKERS: Record<Speaker, string> = { narrator: "", tang: "阿棠", he: "阿禾", lu: "鲁大", cen: "老岑" };
export type Line = readonly [who: Speaker, text: string];

/** 对话和选项的名字会写进存档，发布后不能改。排在前面的先放。 */
export const SCENE_IDS = ["opening", "prologue-done", "echo-open", "echo-done", "ice-open", "ice-done", "box-done", "hot-open", "hot-done", "page-one", "page-two", "rift-open", "rift-done", "letter-done", "heart-open", "tag-done", "end-take", "end-split", "end-empty"] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export interface Option {
  id: string;
  label: string;
  lines: readonly Line[];
}

export interface Scene {
  title: string;
  lines: readonly Line[];
  /** 接在 lines 后面，按 of 那段对话里选过的话放。 */
  recall?: { of: SceneId; lines: Readonly<Record<string, readonly Line[]>> };
  /** 接在 recall 后面的话。 */
  after?: readonly Line[];
  /** 说完 lines 之后由玩家选一样，接着放那一样的话，最后放 coda。跳过也要停在这里选。 */
  choice?: { ask: string; options: readonly Option[]; coda: readonly Line[] };
  /** 听完就学会。 */
  teaches?: RecipeId;
  /** 听完就放进仓库，只给一次。 */
  gives?: Partial<Record<ItemId, number>>;
}

export const SCENES: Record<SceneId, Scene> = {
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
    ],
  },
  "ice-open": {
    title: "第二章：冰下",
    lines: [
      ["tang", "老矿工鲁大也没回来。我爹走后第十天，他下去找人，嘴上说是去捡把镐。"],
      ["tang", "越往下越冷。这两张兽皮你拿着，拼到一块儿就是件斗篷。别等冻僵了才想起来。"],
      ["tang", "冷的时候饿得快，口粮多带。薄冰吃不住重，背得沉就绕着走。"],
    ],
    teaches: "cloak",
    gives: { hide: 2 },
  },
  "ice-done": {
    title: "添了一副碗筷",
    lines: [
      ["lu", "我二十岁在底下打矿，光着膀子还嫌热。那会儿哪有冰？一滴都没有。"],
      ["lu", "如今冰都长到第二层了。再过几年，就该长到洞口，长到村里。"],
      ["tang", "你爬都爬不动了，还惦记着往下跑。住下吧，火塘边不缺一副碗筷。"],
      ["lu", "那我不白吃。拼好的家伙拿来，我能原样拆回两件，一颗钉子都不少。吃的用的可拆不了。"],
    ],
  },
  "box-done": {
    title: "鲁大的工具箱",
    lines: [
      ["lu", "我的箱子！锤子、錾子，都在。盖上这道印子，是老岑借去砸核桃留下的。"],
      ["lu", "你肯为一箱旧铁多绕一段路，往后底下的事，我不瞒你。"],
    ],
  },
  "hot-open": {
    title: "第三章：沸泉",
    lines: [
      ["lu", "冰底下是沸泉。冷的往上爬，热的往下沉，全挤在那儿。水喝得飞快，能带多少带多少。"],
      ["lu", "斗篷缝上化石片，就成了隔热披风。可改了就不能再当斗篷，舍不得就另缝一件。这块化石给你。"],
      ["lu", "第二层塌了一堆碎石，镐挖不动，得炸。黄的石头呛鼻子，见着就捡。"],
      ["tang", "我爹的第二处营地该在第三层。他带的水，只够走到那儿。"],
    ],
    teaches: "mantle",
    gives: { fossil: 1 },
  },
  "hot-done": {
    title: "火心在缩",
    lines: [
      ["narrator", "你把灯放在火塘边。灯肚子裂了一道口，芯子是新的，像刚换过。"],
      ["tang", "这是他的灯。他从不离手的。……旁边还有别的吗？"],
      ["narrator", "字条在你口袋里，只有一句：“火心在缩。”阿棠看着你。"],
    ],
    choice: {
      ask: "要不要把字条给阿棠看？",
      options: [
        {
          id: "tell",
          label: "把字条给她看",
          lines: [
            ["tang", "……火心在缩。所以才一次比一次短，所以才有冰。他早就知道了。"],
            ["tang", "谢谢你没瞒我。下次你下去，替我捎封信。他要是还在，会看的。"],
          ],
        },
        {
          id: "hide",
          label: "先把灯收起来",
          lines: [
            ["he", "没别的了。灯摔坏了，人不在。"],
            ["tang", "……你跟他一样，撒谎的时候先看火。算了，想说的时候再说。"],
          ],
        },
      ],
      coda: [
        ["lu", "营地再往下有道裂谷，一头是冰，一头是火。我只在边上站过一回。"],
        ["narrator", "阿棠把灯擦干净，搁在火塘边。风从洞口吹进来，一阵凉，一阵热。"],
      ],
    },
  },
  "page-one": {
    title: "《分火》残页一",
    lines: [
      ["narrator", "纸很脆，上面画着一盏灯，灯肚里只有米粒大的一点红。"],
      ["narrator", "底下写着：“取火者，不必取尽。灯养得住，一粒足矣。”后半页撕掉了。"],
      ["tang", "这不是我爹的字，老得多。他从没提过还有这种取法。"],
    ],
  },
  "page-two": {
    title: "《分火》残页二",
    lines: [
      ["narrator", "纸上画着一盏灯，外面又套了一层罩子，一半画着冰，一半画着火。"],
      ["narrator", "底下写着：“冷热相济，灯乃不死。”边上有人用炭笔加了个问号，是老岑的字。"],
    ],
  },
  "rift-open": {
    title: "第四章：裂谷",
    lines: [
      ["lu", "裂谷一头是冰，一头是火，走几十步就得换一身。斗篷和披风都带上，少一件都要命。"],
      ["lu", "这两张兽皮拿去，再缝一件斗篷。老岑这盏灯，我拿铁皮箍上了，可还是漏风，点不住。"],
      ["tang", "把灯带上。他从不离手的，该还给他。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [["tang", "信也写好了，没封口。他要是不在，你就压在他找得着的地方。"]],
        hide: [["tang", "你还有话没跟我说。不急，先回来，再说。"]],
      },
    },
    gives: { cenLamp: 1, hide: 2 },
  },
  "rift-done": {
    title: "灰是热的",
    lines: [
      ["tang", "灰还是热的？……那他还活着。他就在下面。"],
      ["narrator", "三张残页拼到了一起。最后一页写着：“留大半于山，取一粒于灯。山不冷，火不熄。”"],
      ["lu", "裂谷底下就是火心。我在洞里干了一辈子，没见谁走到过。"],
    ],
  },
  "letter-done": {
    title: "没写完的信",
    lines: [
      ["narrator", "信只有半张：“阿棠，手指不是冻掉的。是我伸进火里，想试试能不能只取一粒。”"],
      ["tang", "……他跟我说是冻的。八年了，这个骗子。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["narrator", "你告诉她，石龛里现在压着的，是她写的那封。"],
          ["tang", "那他一回头就能看见。好。"],
        ],
        hide: [
          ["narrator", "你掏出那张藏了一路的字条，一起递给她：“火心在缩。”"],
          ["tang", "我早猜到了。下回别一个人揣着，沉。"],
        ],
      },
    },
  },
  "heart-open": {
    title: "第五章：火心",
    lines: [
      ["lu", "再往下，我也没走过。上头烫得站不住，底下听说反倒冷。老规矩，两件外衣都带上。"],
      ["lu", "碰上烧红的石头别硬来。热的怕凉，凉的怕热，就这点道理。"],
      ["tang", "他就在下面，水早该喝完了。多带一个人的份，跟他说，饭在锅里热着。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [["tang", "他要是装没看见我的信，你替我瞪他一眼。"]],
        hide: [["tang", "这回好的坏的都带回来，一句也别给我留在口袋里。"]],
      },
    },
  },
  "tag-done": {
    title: "第六块灯牌",
    lines: [
      ["narrator", "你把铜牌放进阿棠手心。她翻过来，看了很久。"],
      ["tang", "囡囡是我娘的小名。碑上第六个名字，原来是我外公。"],
      ["tang", "他人回来了，牌子没回来。我娘说，他从那以后再没提过洞里的事。"],
      ["tang", "挂在洞口吧。往后谁进去，抬头就看得见，家里有人等。"],
    ],
  },
  "end-take": {
    title: "结局：取尽",
    lines: [
      ["narrator", "你扶着老岑走出洞口。身后咔咔响了一路，是冰在合拢。"],
      ["tang", "……爹。"],
      ["cen", "嗯。饭呢？"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "信看见了没有？"],
          ["cen", "看见了。揣着呢，路上念了好几遍。"],
        ],
        hide: [
          ["tang", "手指是冻掉的？"],
          ["cen", "……你都知道了。往后不瞒了，瞒着沉。"],
        ],
      },
    },
    after: [
      ["narrator", "火心添进母火，烧得比谁记得的都旺。那年冬天，炉村没人穿棉袄。"],
      ["lu", "洞口冻实了，镐都凿不动。山里头，一点热气也没有了。"],
      ["narrator", "石碑刻上了第八个名字，后面的年头空着。谁都知道，再没有下一次了。"],
    ],
  },
  "end-split": {
    title: "结局：分火",
    lines: [
      ["narrator", "你扶着老岑走出洞口。灯里只有米粒大的一点红，风怎么吹也不灭。"],
      ["tang", "……爹。"],
      ["cen", "嗯。饭呢？"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "信看见了没有？"],
          ["cen", "看见了。揣着呢，路上念了好几遍。"],
        ],
        hide: [
          ["tang", "手指是冻掉的？"],
          ["cen", "……你都知道了。往后不瞒了，瞒着沉。"],
        ],
      },
    },
    after: [
      ["narrator", "阿棠把灯凑到母火边。那一粒跳过去，暗了许久的火，慢慢站直了。"],
      ["lu", "开春我下去看过，第二层的冰在滴水。滴了一鞋，痛快。"],
      ["cen", "碑不用再刻了。往后谁想看火，我领他下去。看完，一起回来。"],
    ],
  },
  "end-empty": {
    title: "结局：空手而归",
    lines: [
      ["narrator", "全村人都等在洞口。你摊开手，什么也没有，只有老岑搭在你肩上的胳膊。"],
      ["tang", "……爹。"],
      ["cen", "嗯。饭呢？"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "信看见了没有？"],
          ["cen", "看见了。揣着呢，路上念了好几遍。"],
        ],
        hide: [
          ["tang", "手指是冻掉的？"],
          ["cen", "……你都知道了。往后不瞒了，瞒着沉。"],
        ],
      },
    },
    after: [
      ["cen", "火是借的。借了一百多年，该还了。"],
      ["narrator", "母火撑到了开春。最后一晚，全村围着它坐到天亮，没有人哭。"],
      ["tang", "山下有条河，听说冬天也不冻。门别锁了，万一有人路过，好歹能避避风。"],
      ["narrator", "走到山口，老岑回头看了一眼。雪山顶上，冒着一缕热气。"],
    ],
  },
};

/** 结局各配一张画，见 render/ending.ts。 */
export const END_SCENES: Partial<Record<SceneId, EndingId>> = { "end-take": "take", "end-split": "split", "end-empty": "empty" };

/** 这段对话在选择之前要放的话，算上从前选过的。 */
export const linesOf = (id: SceneId, choices: Partial<Record<SceneId, string>>): readonly Line[] => {
  const { lines, recall, after = [] } = SCENES[id];
  return [...lines, ...(recall?.lines[choices[recall.of] ?? ""] ?? []), ...after];
};

/** 阿棠在火塘边随口说的话。 */
export const TANG = {
  first: "洞里黑，灯别忘了。觉得不对就往回走。",
  points: "走过一趟，你和从前不一样了。想想自己哪里长进了。",
  end: {
    take: "火旺得很，夜里都不用添柴。就是老听见山在响。",
    split: "灯我天天擦。那粒火还是米粒大，一点没小。",
    empty: "开春才搬，不急。想下去走走就去，旧路都认得你。",
  } satisfies Record<EndingId, string>,
};
/** 鲁大拆东西时说的话。 */
export const LUDA = {
  idle: "拼好的家伙我能拆回原来的两件，一样不少。吃的和一次用掉的，拆不了。",
  none: "仓库里没有拆得开的。等你拼出像样的家伙再来。",
  done: ["咔哒一声，两件都是好的。", "这活儿做得结实，拆着费劲。", "拆开容易，记得你当初是怎么拼的。"],
};
/** 全走完以后，火塘页顶上的话。 */
export const FINISHED = (seen: number, all: number) => `故事走完了，看过 ${seen}/${all} 种结局。${seen < all ? "重返第五章，能换一种选法。" : ""}`;
