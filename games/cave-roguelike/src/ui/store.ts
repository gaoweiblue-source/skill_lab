import { create } from "zustand";
import { floorOf, interactionAt, newGame, step } from "../core/game";
import { flood, pathTo, xOf, yOf } from "../core/grid";
import type { Action, GameState } from "../core/types";
import type { CaveId } from "../data/caves";
import { STANDARD_PACK, type Bag } from "../data/items";
import { STEP_MS } from "../render/renderer";
import { finishRun, loadProfile, loadRun, saveRun, type Profile } from "../save/save";
import { describe, type Message } from "./messages";

export type Panel = "bag" | "camp" | "help" | "leave" | "menu" | null;

interface Ui {
  screen: "title" | "prep" | "game";
  run: GameState | null;
  /** 标题页"继续探险"用的存档。 */
  saved: GameState | null;
  profile: Profile;
  notice: string | null;
  cave: CaveId;
  pack: Bag;
  panel: Panel;
  log: (Message & { id: number })[];
  setCave: (cave: CaveId) => void;
  setPack: (pack: Bag) => void;
  setPanel: (panel: Panel) => void;
  toTitle: () => void;
  toPrep: () => void;
  start: () => void;
  resume: () => void;
  act: (action: Action) => void;
  /** 走到脚下能互动就互动；没拿遗物就出洞时先确认。 */
  interact: () => void;
  walkTo: (target: number) => void;
  stopWalk: () => void;
}

const LOG_SIZE = 3;
const storage = window.localStorage;

let walkTimer = 0;
let messageId = 0;

/** ?seed=123 固定种子，供复现和自动化测试使用。 */
function pickSeed(): number {
  const fixed = Number(new URLSearchParams(window.location.search).get("seed") ?? NaN);
  return Number.isInteger(fixed) ? fixed : crypto.getRandomValues(new Uint32Array(1))[0];
}

const boot = loadRun(storage);

export const useGame = create<Ui>()((set, get) => {
  const clearWalk = () => {
    window.clearInterval(walkTimer);
    walkTimer = 0;
  };

  const say = (messages: Message[]) => {
    if (messages.length) {
      set((s) => ({ log: [...s.log, ...messages.map((m) => ({ ...m, id: ++messageId }))].slice(-LOG_SIZE) }));
    }
  };

  /** 执行一个回合并存档，返回是否应该打断自动行走。 */
  const advance = (action: Action): boolean => {
    const { run } = get();
    if (!run || run.status !== "exploring") return true;
    const result = step(run, action);
    say(result.events.map(describe).filter((m) => m !== null));
    if (result.state === run) return true;
    set({ run: result.state });
    if (result.state.status !== "exploring") {
      set({ profile: finishRun(storage, result.state), saved: null, panel: null });
    } else if (!saveRun(storage, result.state) && !get().notice) {
      set({ notice: "浏览器不允许保存，刷新后无法续玩。" });
    }
    return result.events.some((e) => e.type !== "moved" && e.type !== "oilAdded");
  };

  return {
    screen: "title",
    run: null,
    saved: boot.run,
    profile: loadProfile(storage),
    notice: boot.broken ? "上次的存档已损坏，只能重新开始。" : null,
    cave: "limestone",
    pack: STANDARD_PACK,
    panel: null,
    log: [],
    setCave: (cave) => set({ cave }),
    setPack: (pack) => set({ pack }),
    setPanel: (panel) => {
      clearWalk();
      set({ panel });
    },
    toTitle: () => {
      clearWalk();
      const { run } = get();
      set({ screen: "title", saved: run?.status === "exploring" ? run : null, run: null, panel: null });
    },
    toPrep: () => set({ screen: "prep", run: null, panel: null, notice: null }),
    start: () => {
      const { cave, pack, saved } = get();
      // 开新局等于放弃旧局，旧局按失败记一次。
      if (saved) set({ profile: finishRun(storage, { ...saved, status: "dead" }) });
      const run = newGame(pickSeed(), cave, pack, crypto.randomUUID());
      saveRun(storage, run);
      set({ screen: "game", run, saved: null, panel: null, notice: null, log: [] });
      say([{ text: "找到第 3 层的遗物，再活着回到洞口。", tone: "plain" }]);
    },
    resume: () => {
      const { saved } = get();
      if (!saved) return;
      set({ screen: "game", run: saved, saved: null, notice: null, log: [] });
      say([{ text: "接着上次的脚步继续走。", tone: "plain" }]);
    },
    act: (action) => {
      clearWalk();
      advance(action);
    },
    interact: () => {
      clearWalk();
      const { run } = get();
      if (!run) return;
      if (interactionAt(run)?.type === "exit" && run.bag.relic === 0) set({ panel: "leave" });
      else advance({ type: "interact" });
    },
    walkTo: (target) => {
      clearWalk();
      const { run } = get();
      if (!run || run.status !== "exploring" || get().panel) return;
      const floor = floorOf(run);
      const path = pathTo(
        flood(run.pos, (p) => floor.seen[p] === 1 && floor.tiles[p] !== "#"),
        target,
      );
      const next = () => {
        const cell = path.shift();
        const pos = get().run!.pos;
        if (cell === undefined || advance({ type: "move", dx: xOf(cell) - xOf(pos), dy: yOf(cell) - yOf(pos) })) clearWalk();
      };
      if (!path.length) return;
      walkTimer = window.setInterval(next, STEP_MS);
      next();
    },
    stopWalk: clearWalk,
  };
});
