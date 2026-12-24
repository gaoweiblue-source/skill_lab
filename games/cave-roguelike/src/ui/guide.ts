import { beastTooClose } from "../core/dangers";
import { beastVisible, canBurn, canCamp, canPitch, floorOf, hasEmber, interactionAt, lampLit, oilLeft } from "../core/game";
import { distance } from "../core/grid";
import type { GameState } from "../core/types";
import { CHAPTERS } from "../data/story";
import { RECIPES } from "../data/recipes";
import { easyWeight, hasLamp } from "../core/rules";
import { press, useLayout } from "./layout";

interface Tip {
  id: string;
  /** 只在一种模式里说；没写就两种都说。 */
  mode?: "rogue" | "story";
  /** 现在用得上吗。 */
  when: (run: GameState) => boolean;
  /** 相对提示出现时的状态，已经照做了吗。没写就过几回合自动收起。 */
  done?: (run: GameState, shown: GameState) => boolean;
  text: (run: GameState) => string;
}

const LINGER = 8;
/** 触屏上，脚下能做的事都在同一个会亮起的大按钮上。 */
const atFeet = () => (useLayout.getState().touch ? "点亮起的大按钮" : "按 E ");
const hasGoal = (run: GameState) => run.bag[CHAPTERS[run.story!.chapter].item] > 0;
const here = (run: GameState) => interactionAt(run)?.type;

/** 排在前面的更要紧。危险本身由提示条负责，这里只教怎么应对。 */
const TIPS: readonly Tip[] = [
  {
    id: "drink",
    when: (s) => s.stats.water <= 60 && s.bag.water > 0,
    done: (s, shown) => s.stats.water > shown.stats.water,
    text: () => `水少了。${press("2", "水袋")}喝一袋，补 35。喝空的袋子留着，遇到水源能再灌满。`,
  },
  {
    id: "eat",
    when: (s) => s.stats.food <= 60 && s.bag.ration > 0,
    done: (s, shown) => s.stats.food > shown.stats.food,
    text: () => `饿了。${press("1", "口粮")}吃一份，食物补 30。`,
  },
  {
    id: "camp",
    when: (s) => (s.stats.strength <= 45 || s.stats.spirit <= 45 || s.sinceRest >= 110) && canCamp(s) && !beastTooClose(s) && (canPitch(s) || canBurn(s)),
    done: (s, shown) => s.camps > shown.camps,
    text: () => `累了，也心慌了。${press("C", "扎营")}休息，能找回力量和精神。越久不休息，走路越费力。`,
  },
  {
    id: "beast",
    when: (s) => floorOf(s).beasts.some((b) => b.mood !== "scared" && beastVisible(s, b)),
    text: () => `野兽打不了，绕远点走。躲不开就${press("F", "举火")}吓退它，要多烧些灯油。`,
  },
  {
    id: "hazard",
    when: (s) => floorOf(s).hazards.some((h) => !h.spent && h.cells.some((p) => floorOf(s).seen[p] && distance(p, s.pos) <= 4)),
    text: () => "看见危险地形了。点远处的地面，会自动绕开它走。走近时，提示条会写明后果。",
  },
  {
    id: "relic",
    mode: "rogue",
    when: (s) => s.bag.relic > 0,
    done: (s, shown) => s.layer < shown.layer,
    text: () => "遗物到手，现在原路走回洞口。点小地图上最亮的黄点，直接去上一层的出口。",
  },
  {
    id: "heavy",
    when: (s) => {
      const target = interactionAt(s);
      return target?.type === "pick" && !target.fits;
    },
    text: (s) => `背包满了。${press("B", "背包")}挑一件丢下，才能再拿。超过 ${easyWeight(s)} kg 后，越重越累。`,
  },
  { id: "pick", mode: "rogue", when: (s) => here(s) === "pick", done: (s) => here(s) !== "pick", text: () => `脚下有东西。${atFeet()}捡起来。带出洞口才算分。` },
  {
    id: "spring",
    when: (s) => here(s) === "fill" || here(s) === "drink",
    text: () => `这是水源。${atFeet()}就能喝，或灌满空袋。每处只能取几次。`,
  },
  { id: "site", when: (s) => here(s) === "site", done: (s) => here(s) !== "site", text: () => `这里有点特别。${atFeet()}看看，再决定。选之前会写明代价。` },
  {
    id: "down",
    mode: "rogue",
    when: (s) => here(s) === "down",
    done: (s, shown) => s.layer !== shown.layer,
    text: () => `找到下去的路了，${atFeet()}就能下去。遗物在第 3 层，记得留够回来的食水。`,
  },
  {
    id: "story-goal",
    mode: "story",
    when: hasGoal,
    done: (s, shown) => s.layer < shown.layer,
    text: () => "要找的东西到手了，现在原路走回洞口。点小地图上最亮的黄点，直接去出口。",
  },
  {
    id: "story-craft",
    mode: "story",
    when: (s) => canCamp(s) && RECIPES.some((r) => s.story!.recipes.includes(r.id) && s.bag[r.a] > 0 && s.bag[r.b] > 0),
    done: (s, shown) => RECIPES.some((r) => s.bag[r.id] > shown.bag[r.id]),
    text: () => `手上的东西能拼了。${useLayout.getState().touch ? "点“背包”，再打开拼合台" : "按 R 打开拼合台"}，会拼的列在一边，点一下就行。`,
  },
  { id: "story-spot", mode: "story", when: (s) => here(s) === "spot", done: (s) => here(s) !== "spot", text: () => `${atFeet()}看看。看过的都会记进手记，回火塘能重读。` },
  { id: "story-pick", mode: "story", when: (s) => here(s) === "pick", done: (s) => here(s) !== "pick", text: () => `脚下有东西。${atFeet()}捡起来。零碎别急着丢，两样能拼成一样。` },
  {
    id: "story-dark",
    mode: "story",
    when: (s) => !hasLamp(s.bag, s.story!.worn) && hasLamp(s.bag) && canCamp(s),
    done: (s) => hasLamp(s.bag, s.story!.worn),
    text: () => `灯没拿在手上，不会亮。${useLayout.getState().touch ? "点“背包”，再点“换装备”" : "按 V 打开装备"}，换到手里。`,
  },
  { id: "oil", when: (s) => lampLit(s) && !hasEmber(s) && oilLeft(s) <= 60, text: () => "灯油快没了。没有光，精神掉得快三倍，该往回走了。" },
  {
    id: "stats",
    when: (s) => s.steps >= 6,
    text: (s) => `每走一步都会消耗这四样：食物、水、力量、精神。哪一样归零${s.story ? "都会倒下" : "都会死"}。`,
  },
  {
    id: "move",
    // 总是用得上：开局第一条就是它，中途重开引导时也能立刻看到。
    when: () => true,
    done: (s, shown) => s.steps - shown.steps >= 3,
    text: (s) =>
      (useLayout.getState().touch ? "点地面走过去，或用方向键一格格走。" : "按方向键或 WASD 走，也可以直接点地面。") + (s.story ? "发亮的地方都值得看看。" : "先找到通往下一层的路。"),
  },
];

export const TIP_IDS = TIPS.map((t) => t.id);

export interface ShownTip {
  id: string;
  text: string;
  /** 提示出现时的状态。 */
  since: GameState;
}

/** 当前这条提示该收起了吗。 */
export function tipDone(tip: ShownTip, run: GameState): boolean {
  const def = TIPS.find((t) => t.id === tip.id)!;
  return def.done ? def.done(run, tip.since) : run.turns - tip.since.turns >= LINGER;
}

export function nextTip(run: GameState, done: readonly string[]): ShownTip | null {
  const def = TIPS.find((t) => !done.includes(t.id) && (!t.mode || (t.mode === "story") === !!run.story) && t.when(run));
  return def ? { id: def.id, text: def.text(run), since: run } : null;
}
