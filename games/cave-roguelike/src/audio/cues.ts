import { ventPhase } from "../core/dangers";
import { beastVisible, caveOf, floorOf } from "../core/game";
import { distance } from "../core/grid";
import type { GameEvent, GameState } from "../core/types";
import { BALANCE } from "../data/balance";
import type { CaveId } from "../data/caves";
import { VENT_ERUPTS, VENT_WARNING, type BeastKind, type HazardKind } from "../data/dangers";
import { LOOT_IDS, type ItemId } from "../data/items";
import { SPOTS, type SpotKind } from "../data/story";
import type { Cue } from "./engine";
import type { AmbienceId, SoundId } from "./sounds";

const STEPS: Record<CaveId, SoundId> = { limestone: "stepLimestone", ice: "stepIce", hot: "stepHot" };
const HURTS: Record<HazardKind | BeastKind, SoundId> = { rockfall: "rockfall", thinIce: "iceBreak", vent: "steam", crawler: "bite", bats: "bats" };
const USES: Partial<Record<ItemId, SoundId>> = { ration: "eat", jerky: "eat", tea: "drink", water: "drink", herb: "herb", salve: "herb", soup: "drink", stew: "eat", coldWater: "drink", clearTea: "drink" };
const GATES: Partial<Record<SpotKind, SoundId>> = { cliff: "hook", ice: "chip", room: "chip", rubble: "blast", wind: "lampOn", gate: "steam" };
/** 听得见喷口和野兽的距离，格。 */
const EARSHOT = 7;

/** 一个事件对应的声音。没有声音的返回 null，画面和日志仍会说明发生了什么。 */
function soundOf(event: GameEvent): SoundId | null {
  switch (event.type) {
    case "rejected":
      return event.reason === "wall" ? "bump" : event.reason === "over" || event.reason === "choose" ? null : "denied";
    case "picked":
      return event.item === "relic" ? "relic" : LOOT_IDS.includes(event.item) ? "treasure" : "pick";
    case "used":
      return USES[event.item] ?? null;
    case "dropped":
      return "drop";
    case "equipped":
      return "pick";
    case "filled":
      return "fill";
    case "drank":
      return "drink";
    case "lamp":
      return event.on ? "lampOn" : "lampOff";
    case "oilAdded":
      return "oil";
    case "oilOut":
      return "oilOut";
    case "camped":
      return "camp";
    case "found":
      return "found";
    case "hazardSeen":
    case "spotted":
      return "warning";
    case "low":
      return "low";
    case "roused":
      return "roused";
    case "shaken":
      return "shaken";
    case "flared":
      return "flare";
    case "hurt":
      return HURTS[event.by];
    case "iceHeld":
      return "creak";
    case "chose":
      return { search: "pick", mourn: "shaken", follow: "voice", fill: "fill", dive: "treasure" }[event.option] as SoundId;
    case "phantom":
      return event.kind === "steps" ? "phantomSteps" : "phantomLight";
    case "phantomGone":
      return "phantomLight";
    case "died":
      return "died";
    case "escaped":
      return "escaped";
    case "combined":
      return "craft";
    case "spotSeen":
      return "found";
    case "visited":
      return SPOTS[event.id].gives ? "relic" : (GATES[SPOTS[event.id].kind] ?? (event.learned ? "treasure" : "page"));
    case "ended":
      return event.id === "take" ? "iceBreak" : event.id === "split" ? "lampOn" : "hush";
    case "smoked":
      return "smoke";
    case "hushed":
      return "hush";
    case "recovered":
      return "treasure";
    case "wornOut":
      return "denied";
    case "layer":
    case "moved":
      return null;
  }
}

/** 一个回合该响哪些声音。只读状态，不影响规则。 */
export function cuesOf(prev: GameState, next: GameState, events: readonly GameEvent[]): Cue[] {
  const cues: Cue[] = [];
  const add = (id: SoundId, gain = 1, delay = 0) => {
    if (!cues.some((c) => c.id === id)) cues.push({ id, gain, delay });
  };
  const climbed = next.layer !== prev.layer;
  if (climbed) add(next.layer > prev.layer ? "descend" : "ascend");
  else if (next.pos !== prev.pos) add(STEPS[caveOf(next)], 0.8);
  for (const event of events) {
    const id = soundOf(event);
    const ending = event.type === "died" || event.type === "escaped";
    if (id) add(id, 1, ending ? 0.5 : climbed ? 0.5 : id === "found" || id === "warning" ? 0.08 : 0);
  }
  if (events.some((e) => e.type === "flared" || e.type === "smoked")) add("yelp", 0.8);
  if (next === prev || next.status !== "exploring") return cues;

  const floor = floorOf(next);
  for (const h of floor.hazards) {
    if (h.kind !== "vent") continue;
    const near = Math.min(...h.cells.map((p) => distance(p, next.pos)));
    const phase = ventPhase(next, h);
    // 只为已经看见的喷口出声，声音不会提前泄露没发现的危险。
    if (near > EARSHOT || !h.cells.some((p) => floor.seen[p])) continue;
    const gain = 0.75 * (1 - near / (EARSHOT + 1));
    if (phase === VENT_WARNING) add("bubble", gain);
    if (phase === VENT_ERUPTS) add("steam", gain);
  }
  if (!climbed) {
    const before = floorOf(prev).beasts;
    floor.beasts.forEach((b, i) => {
      if (b.pos === before[i]?.pos || !beastVisible(next, b)) return;
      add(b.kind === "bats" ? "bats" : "scuttle", 0.6 * (1 - distance(b.pos, next.pos) / (EARSHOT + 1)), 0.04);
    });
  }
  return cues;
}

/** 当前该有的环境声：洞窟底噪，加上离得近的篝火。 */
export function ambienceOf(run: GameState): Partial<Record<AmbienceId, number>> {
  const near = Math.min(Infinity, ...floorOf(run).fires.map((f) => distance(f, run.pos)));
  const fire = Math.max(0, 1 - near / (BALANCE.fireRadius * 2 + 1));
  return { [caveOf(run)]: run.status === "exploring" ? 1 : 0.5, ...(fire > 0 ? { fire } : {}) };
}
