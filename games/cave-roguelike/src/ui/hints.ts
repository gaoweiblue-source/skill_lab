import { canFlare, hazardAt, hazardDamage, iceHolds, ventPhase } from "../core/dangers";
import { rulesOf } from "../core/rules";
import { bagWeight } from "../core/bag";
import { beastVisible, floorOf, hasEmber } from "../core/game";
import { distance } from "../core/grid";
import type { GameState } from "../core/types";
import { BEAST, HAZARDS, VENT_CYCLE, VENT_ERUPTS } from "../data/dangers";
import { press } from "./layout";
import { effectText } from "./messages";

export interface Hint {
  text: string;
  urgent: boolean;
}

const NEAR = 1.5;

/** 眼前最要紧的一条危险提示，只说玩家看得到的事。 */
export function dangerHint(run: GameState): Hint | null {
  const floor = floorOf(run);
  const beasts = (floor.hushed ? [] : floor.beasts).filter((b) => b.mood !== "scared" && beastVisible(run, b));
  const chaser = beasts.find((b) => b.mood === "alert");
  const fire = canFlare(run);
  if (chaser) return { text: `穴居兽追来了！${run.bag.smoke ? `跑开，或${press("T", "背包里的熏包")}熏走它` : fire ? `跑开，或${press("F", "举火")}吓退${hasEmber(run) ? "" : `（灯油 ${BEAST.flareOil}）`}` : "快跑，它跑不过你"}`, urgent: true };

  const hazard =
    hazardAt(run, run.pos) ??
    floor.hazards.find((h) => !h.spent && h.cells.some((p) => floor.seen[p] && distance(p, run.pos) <= NEAR));
  if (hazard?.kind === "vent") {
    const safe = (VENT_ERUPTS - ventPhase(run, hazard) - 1 + VENT_CYCLE) % VENT_CYCLE;
    return safe
      ? { text: `喷口平静，接下来 ${safe} 步是安全的`, urgent: false }
      : { text: `喷口在冒泡，下一步就喷！${press("Q", "等一下")}等一回合（${effectText(hazardDamage(run, "vent"))}）`, urgent: true };
  }
  if (hazard?.kind === "thinIce") {
    return iceHolds(run)
      ? { text: "薄冰：你够轻，踩得住", urgent: false }
      : { text: `薄冰：负重 ${bagWeight(run.bag, run.story?.worn)} kg，踩上去会破（${effectText(HAZARDS.thinIce.damage)}）`, urgent: true };
  }
  if (hazard) return { text: `岩顶松动，踩上去会落石（${effectText(hazardDamage(run, "rockfall"))}）`, urgent: true };

  const crawler = beasts.find((b) => b.kind === "crawler");
  if (crawler) return { text: `穴居兽在睡觉，离它 ${rulesOf(run).wakeRange} 格内会惊醒`, urgent: false };
  if (beasts.length) return { text: `蝙蝠群在乱飞，绕开它${fire ? `，或${press("F", "举火")}驱散` : ""}`, urgent: false };
  return null;
}
