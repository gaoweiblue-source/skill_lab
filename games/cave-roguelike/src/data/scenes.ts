import type { ItemId } from "./items";
import type { RecipeId } from "./recipes";
import type { EndingId, SpotId } from "./story";

export type Speaker = "narrator" | "tang" | "he" | "lu" | "cen";
export const SPEAKERS: Record<Speaker, string> = { narrator: "", tang: "阿棠", he: "阿禾", lu: "鲁大", cen: "老岑" };
/** when：did 里的地方都到过才说这一句，否则换成 or。 */
export type Line = readonly [who: Speaker, text: string, when?: { did: readonly SpotId[]; or: string }];

/** 对话和选项的名字会写进存档，发布后不能改。排在前面的先放。 */
export const SCENE_IDS = ["opening", "prologue-done", "echo-open", "echo-done", "ice-open", "ice-done", "box-done", "hot-open", "hot-done", "page-one", "page-two", "rift-open", "rift-done", "letter-done", "heart-open", "end-take", "end-split", "end-empty", "tag-done"] as const;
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
      ["narrator", "炉村在雪山里，冬天全靠村中间那塘火。火种是从山洞最底下取回来的，取火的人叫引火人。"],
      ["narrator", "上次取火是八年前，按说还能烧几年，今年却快灭了。引火人老岑进洞取火，四十天没回来。"],
      ["tang", "你跟我爹学了三年，背包、点灯你都会。村里没有别人懂这个了，只能你去。"],
      ["tang", "先别往深处走。他说过第一处营地就在头一层，你找到那儿，看看他留了什么，就回来。"],
    ],
  },
  "prologue-done": {
    title: "老岑的手记",
    lines: [
      ["tang", "是他的字。“吃的剩一半就往回走。”他天天跟我念叨这个，自己倒不听。"],
      ["he", "后面夹了张图，画到第三层，那儿标着一块石碑。旁边写着，他在那儿住了两天。"],
      ["tang", "那就去石碑看看。你先歇歇，捡回来的绳子铁片别扔，拼合台上用得着。"],
    ],
  },
  "echo-open": {
    title: "第一章：回声",
    lines: [
      ["tang", "图上第二层画了道断崖，得带钩绳。这趟比上回远得多，灯油和柴多拿点，别走到半路黑了。"],
      ["tang", "路上看见铁片、兽皮、发光的蘑菇，都捡回来。我爹那些家什全是拿这些拼的。"],
    ],
  },
  "echo-done": {
    title: "七个名字",
    lines: [
      ["tang", "我算了两遍。头一回隔了三十年，后来二十八年、二十四年，一次比一次短，到我爹这儿才八年。"],
      ["tang", "上回他背火回来，小指冻掉了半截。我当时就觉得怪，他明明说过底下热。"],
      ["he", "石碑后头还有路，我没往里走。那边吹出来的风是冷的。"],
    ],
  },
  "ice-open": {
    title: "第二章：冰下",
    lines: [
      ["tang", "还有件事没跟你说。鲁大也在底下。我爹走后第十天他下去找人，到现在没上来。"],
      ["tang", "你说那边风冷，这两张兽皮拿着，拼起来是件斗篷，冷了就穿。"],
      ["tang", "天冷饿得快，口粮多带几份。走薄冰之前先掂掂背包，太沉会踩破。"],
    ],
    teaches: "cloak",
    gives: { hide: 2 },
  },
  "ice-done": {
    title: "鲁大住下了",
    lines: [
      ["lu", "我二十来岁就在那底下打矿，热得光膀子。那时候真没有冰，我骗你干什么。"],
      ["lu", "现在第二层都冻上了，再过几年我看能冻到洞口。老岑我没碰上，他应该还在下头。"],
      ["tang", "您先别操心这个，脚都肿了。西屋空着，就住这儿吧，饭我多做一份。"],
      ["lu", "那我得干点活。你们拼的家伙，不要的拿给我，我能拆成原来的两样。吃的可不行。"],
    ],
  },
  "box-done": {
    title: "鲁大的工具箱",
    lines: [
      ["lu", "哎，我的箱子！你还真给弄回来了。锤子在，錾子也在。这个坑是老岑砸核桃砸的，说他好几回了。"],
      ["lu", "谢了啊。底下那几层我熟，你要问什么就问。"],
    ],
  },
  "hot-open": {
    title: "第三章：沸泉",
    lines: [
      ["lu", "再往下就是沸泉，热得很。水喝得特别快，你能背多少背多少，别嫌沉。"],
      ["lu", "斗篷到那儿穿不住。缝上化石片改成披风能隔热，改了就不能再当斗篷。这块化石你拿去。"],
      ["lu", "第二层有个地方塌了，镐刨不动，得炸。路上有种黄石头，味儿呛鼻子，那是硫磺，多捡点。"],
      ["tang", "我爹要是没改主意，第二处营地应该在第三层。你到了先看看，他的水还剩多少。"],
    ],
    teaches: "mantle",
    gives: { fossil: 1 },
  },
  "hot-done": {
    title: "火心在缩",
    lines: [
      ["narrator", "你把灯拿给阿棠。灯肚子摔裂了，灯芯倒是新换的。"],
      ["tang", "这是他的灯，他走哪儿都提着。旁边还有别的吗？"],
      ["narrator", "还有张字条在你口袋里，写着“火心在缩”。你还没拿出来。"],
    ],
    choice: {
      ask: "要不要把字条给阿棠看？",
      options: [
        {
          id: "tell",
          label: "把字条给她看",
          lines: [
            ["tang", "就是说，底下的火越来越小了？怪不得年头越来越短。他早知道，回来一个字没提。"],
            ["tang", "行，我知道了。下回你下去帮我带封信，我这两天写。"],
          ],
        },
        {
          id: "hide",
          label: "先把灯收起来",
          lines: [
            ["he", "没了，就这个。灯摔在营地里，他人不在。"],
            ["tang", "你要是有事瞒我，我看得出来。算了，先吃饭。"],
          ],
        },
      ],
      coda: [
        ["lu", "那营地往下我去过一回，是道裂谷，一边结冰一边烫人。我没敢进，站了会儿就回来了。"],
        ["narrator", "阿棠把灯擦了，放在火塘边上。那天晚上她没怎么说话。"],
      ],
    },
  },
  "page-one": {
    title: "《分火》残页一",
    lines: [
      ["narrator", "纸很脆，上面画了盏灯，灯肚子里点了个小红点。"],
      ["narrator", "旁边写着：“火不用全取。取一粒养在灯里，就够一村人用。”下半张撕掉了。"],
      ["tang", "这不是我爹的字，纸也比他那本手记旧多了。他没跟我说过能这么取。"],
    ],
  },
  "page-two": {
    title: "《分火》残页二",
    lines: [
      ["narrator", "这张画的还是那盏灯，外头多了个罩子，一半涂蓝，一半涂红。"],
      ["narrator", "下面写着：“罩子一面用冷的，一面用热的，风就吹不灭。”旁边有个炭笔打的问号，像是老岑画的。"],
    ],
  },
  "rift-open": {
    title: "第四章：裂谷",
    lines: [
      ["lu", "裂谷那地方一边冷一边热，走不了几步就得换衣服。斗篷和披风都带着，别图省事。"],
      ["lu", "再给你两张兽皮，斗篷不够就再做一件。老岑这灯我拿铁皮箍了一圈，还是漏风，点不着。"],
      ["tang", "灯你也带去吧，见着他就还给他。他没灯怎么走路。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "信我写好了。见不着人的话，找个他能看见的地方放着，拿石头压住。"],
        ],
        hide: [
          ["tang", "上回你没说完的话，我先不问了。你平安回来再说。"],
        ],
      },
    },
    gives: { cenLamp: 1, hide: 2 },
  },
  "rift-done": {
    title: "灰还是热的",
    lines: [
      ["tang", "灰还是热的？那他刚走没多久。他还活着！"],
      ["narrator", "三张残页对上了。最后一页写着：“大半留在山里，山就不会冷，过些年还能再来取。”", { did: ["echo-page", "hot-page"], or: "残页还没凑齐。营地里这一页写着：“大半留在山里，山就不会冷，过些年还能再来取。”" }],
      ["lu", "裂谷再往下就是火心了。我在矿上干了三十年，除了他们引火人，没听说谁去过。"],
    ],
  },
  "letter-done": {
    title: "没写完的信",
    lines: [
      ["narrator", "信只写了半张：“阿棠，手指不是冻掉的。我想试试能不能只拿一点火，把手伸进去，烧的。”"],
      ["tang", "他回来跟我说是冻的。我还给他敷了一个月冻疮药。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["narrator", "你跟她说，她那封信放在石龛里了，就在他的手套旁边。"],
          ["tang", "那他回去拿手套就能看见。"],
        ],
        hide: [
          ["narrator", "你把那张“火心在缩”的字条也掏出来给她，说上回没敢讲。"],
          ["tang", "我就知道有事。以后直接说，我又不会吃了你。"],
        ],
      },
    },
  },
  "heart-open": {
    title: "第五章：火心",
    lines: [
      ["lu", "再往下我就没去过了。听老一辈说先热后冷，上头能把鞋底烫软。两件外衣你都带上。"],
      ["lu", "碰见烧红的石头别上手，也别拿镐刨。往上泼凉水，越凉越好，它自己会裂。"],
      ["tang", "他的水早该喝完了。你多带一个人的吃喝，回来路上两个人用。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "看见他先问一句，我那封信他看了没有。"],
        ],
        hide: [
          ["tang", "上回你瞒我的事就算了。这回底下什么样，回来都跟我说清楚。"],
        ],
      },
    },
  },
  "tag-done": {
    title: "旧灯牌",
    lines: [
      ["narrator", "你把铜牌拿给阿棠。她看了看背面的字，半天没说话。"],
      ["tang", "囡囡是我，小时候家里人都这么叫我。那这牌子是我外公留给我的，碑上第六个就是他。"],
      ["tang", "我娘说，他从洞里回来以后就没再进去过，问他也不说。牌子丢了，他肯定找过。"],
      ["tang", "先挂在洞口那根钉子上吧，我回头跟我爹说一声。"],
    ],
  },
  "end-take": {
    title: "结局：取尽",
    lines: [
      ["narrator", "你扶着老岑出了洞口。一路上都在结冰，再晚一点，洞口就封住了。"],
      ["tang", "爹！你脚怎么了？"],
      ["cen", "崴了一下，不要紧。有吃的没有？"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "信你看了没有？"],
          ["cen", "看了。你那字还是那么难认。"],
        ],
        hide: [
          ["tang", "火心变小的事，阿禾都跟我说了。", { did: ["rift-niche"], or: "底下到底出什么事了？你瞒了我多少？" }],
          ["cen", "我本来想弄明白了再告诉你。"],
        ],
      },
    },
    after: [
      ["narrator", "火添进了火塘。那年冬天村里特别暖和，好几家把棉袄都收起来了。"],
      ["lu", "洞口冻死了。我拿镐试过，刨了半天就下来点冰碴子，往后谁也进不去了。"],
      ["narrator", "老岑算了算，这些火够烧二三十年。烧完以后怎么办，他没说，村里也没人问。"],
    ],
  },
  "end-split": {
    title: "结局：分火",
    lines: [
      ["narrator", "你扶着老岑出了洞口，天已经黑了。灯里那点火还在，就米粒那么大。"],
      ["tang", "你还知道回来！这都多少天了？"],
      ["cen", "底下看不见天，没数。先吃饭吧，阿禾一路上净把吃的让给我了。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "我写的信呢？"],
          ["cen", "在怀里。看了，字比小时候好点。"],
        ],
        hide: [
          ["tang", "底下的火快没了，你怎么不早说？", { did: ["rift-niche"], or: "到底出了什么事？你走之前怎么不说清楚？" }],
          ["cen", "说了，你还能让我去吗？"],
        ],
      },
    },
    after: [
      ["narrator", "阿棠拿那点火去引火塘，头两回没着，第三回着了。"],
      ["lu", "开春我下去看了一趟，第二层的冰开始化了，走一圈靴子全湿了。"],
      ["cen", "那几张残页我抄了三份，你、阿棠、鲁大一人一份。下回谁去取火，照着做就行。"],
    ],
  },
  "end-empty": {
    title: "结局：空手而归",
    lines: [
      ["narrator", "村里人听说你们回来了，都到洞口来等。你跟他们说，火没带回来。"],
      ["tang", "人回来就行。爹，你慢点，这儿有个坎。"],
      ["cen", "看得见，看得见。"],
    ],
    recall: {
      of: "hot-done",
      lines: {
        tell: [
          ["tang", "信看了吧？"],
          ["cen", "看了两遍。回家说。"],
        ],
        hide: [
          ["tang", "火心的事，你瞒我多久了？", { did: ["rift-niche"], or: "怎么空着手回来的？你瞒我多久了？" }],
          ["cen", "有几年了。是我不对。"],
        ],
      },
    },
    after: [
      ["cen", "火心就剩拳头那么大，拿走就真没了。我看还是别动它，咱们搬家吧。"],
      ["tang", "山下河边有块空地，我和鲁大去看过，那条河冬天不结冰。先搭几间棚子住着。"],
      ["narrator", "火塘烧到开春灭了。各家收拾了几天，带不动的东西都留在屋里。"],
      ["narrator", "走到山口，老岑停下来看了一会儿。山顶还在冒热气。"],
    ],
  },
};

/** 结局各配一张画，见 render/ending.ts。 */
export const END_SCENES: Partial<Record<SceneId, EndingId>> = { "end-take": "take", "end-split": "split", "end-empty": "empty" };

/** 这段对话在选择之前要放的话，算上从前选过的、到过的地方。 */
export const linesOf = (id: SceneId, choices: Partial<Record<SceneId, string>>, done: readonly SpotId[] = []): readonly Line[] => {
  const { lines, recall, after = [] } = SCENES[id];
  return [...lines, ...(recall?.lines[choices[recall.of] ?? ""] ?? []), ...after].map(
    ([who, text, when]): Line => [who, when && !when.did.every((spot) => done.includes(spot)) ? when.or : text],
  );
};

/** 阿棠在火塘边随口说的话。 */
export const TANG = {
  first: "灯油带够没有？走不动就回来，下次再去。",
  points: "你比上回能走多了。属性点还没用呢，别忘了加。",
  end: {
    take: "火旺得很，夜里都不用起来添柴。就是洞口冻得死死的，我去看过好几回。",
    split: "灯在我这儿，火好着呢。我隔几天擦一回罩子。",
    empty: "搬是搬下去了，老屋里还有些东西没拿完。你要下洞就下吧，早点回来。",
  } satisfies Record<EndingId, string>,
};
/** 鲁大拆东西时说的话。 */
export const LUDA = {
  idle: "拼好的东西我能拆回原来的两样。吃的，还有用一次就没的，拆不了。",
  none: "现在没什么能拆的，拼出东西了再拿来。",
  done: ["拆好了，两样都没坏。", "拼得挺紧，费了点劲。", "好了，拿走吧。"],
};
/** 全走完以后，火塘页顶上的话。 */
export const FINISHED = (seen: number, all: number) => `故事走完了，看过 ${seen}/${all} 种结局。${seen < all ? "想换个选法，就回到做选择之前，再走一趟第五章。" : ""}`;
