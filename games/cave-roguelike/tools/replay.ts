import { createHash } from "node:crypto";
import { newGame, step } from "../src/core/game";
import { DIRS } from "../src/core/grid";
import { Rng } from "../src/core/rng";
import type { Action, GameEvent, GameState } from "../src/core/types";
import type { CaveId } from "../src/data/caves";
import { ITEM_IDS, type Bag } from "../src/data/items";
import type { BotOptions } from "./bot";

/** 一局录像：开局条件、每一步操作，以及整局过程的指纹。 */
export interface Replay {
  cave: CaveId;
  seed: number;
  pack: string;
  opts: BotOptions;
  /** 每个字符是 Tape.actions 里的一种操作。 */
  moves: string;
  /** 每一步的事件和状态（不含地图）的指纹。 */
  path: string;
  /** 结束时完整状态的指纹，含三层地图。 */
  end: string;
}

export interface Tape {
  /** 录制时的提交。 */
  commit: string;
  actions: Action[];
  packs: Record<string, Partial<Bag>>;
  games: Replay[];
}

const FIRST_CHAR = 35;
export const charOf = (index: number): string => String.fromCharCode(FIRST_CHAR + index);
export const indexOf = (char: string): number => char.charCodeAt(0) - FIRST_CHAR;

/** 键按字母排序；背包里 0 件的不写，这样以后新增物品不会改变指纹，其他任何新字段都会。 */
function stable(value: unknown, key = ""): unknown {
  if (Array.isArray(value)) return value.map((v) => stable(v));
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined && !(key === "bag" && v === 0))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, stable(v, k)]),
  );
}

const short = (hash: ReturnType<typeof createHash>): string => hash.digest("hex").slice(0, 16);

export const digest = (value: unknown): string => short(createHash("sha256").update(JSON.stringify(stable(value))));

/** 从头走一遍，记下全程指纹。next 返回 null 就停。 */
export function trace(start: GameState, next: (s: GameState, turn: number) => Action | null): { state: GameState; actions: Action[]; path: string; end: string } {
  const hash = createHash("sha256");
  const actions: Action[] = [];
  let state = start;
  const note = (s: GameState, events: readonly GameEvent[]) => {
    const { floors, ...rest } = s;
    hash.update(JSON.stringify(stable([rest, floors.length, events])));
  };
  note(state, []);
  for (let action = next(state, 0); action; action = next(state, actions.length)) {
    const result = step(state, action);
    actions.push(action);
    state = result.state;
    note(state, result.events);
  }
  return { state, actions, path: short(hash), end: digest(state) };
}

export const replay = (tape: Tape, game: Replay, bag: Bag) =>
  trace(newGame(game.seed, game.cave, bag), (_, i) => (i < game.moves.length ? tape.actions[indexOf(game.moves[i])] : null));

const OPTIONS = ["search", "mourn", "follow", "dive", "fill"] as const;

/** 乱按：包括各种无效操作，用来覆盖机器人不会做的事。 */
export function randomAction(rng: Rng): Action {
  const [dx, dy] = rng.pick(DIRS);
  const roll = rng.int(0, 99);
  if (roll < 70) return { type: "move", dx, dy };
  if (roll < 80) return { type: "interact" };
  if (roll < 84) return { type: "use", item: rng.pick(ITEM_IDS) };
  if (roll < 88) return { type: "drop", item: rng.pick(ITEM_IDS) };
  if (roll < 91) return { type: "choose", option: rng.pick(OPTIONS) };
  if (roll < 94) return { type: "camp", tent: rng.next() < 0.5, fire: rng.next() < 0.5, bedroll: rng.next() < 0.3 };
  if (roll < 96) return { type: "flare" };
  if (roll < 98) return { type: "toggleLamp" };
  return { type: "wait" };
}
