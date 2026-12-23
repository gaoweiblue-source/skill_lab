import { create } from "zustand";
import { beastAt, entersHazard, walkCost } from "../core/dangers";
import { interactionAt, newGame, step } from "../core/game";
import { pathTo, route, xOf, yOf } from "../core/grid";
import type { Action, GameEvent, GameState } from "../core/types";
import type { CaveId } from "../data/caves";
import { HAZARDS } from "../data/dangers";
import type { Bag } from "../data/items";
import { STEP_MS } from "../render/renderer";
import { claim, finishRun, loadPrep, loadProfile, loadRun, OWNER_KEY, owns, savePrep, saveRun, type Profile } from "../save/save";
import { cuesOf } from "../audio/cues";
import { playCues } from "./sound";
import { describe, effectText, type Message } from "./messages";

export type Panel = "bag" | "camp" | "help" | "leave" | "menu" | "site" | "sound" | null;

interface Ui {
  screen: "title" | "prep" | "game";
  run: GameState | null;
  /** 走到 run 这个状态的那一回合里发生的事，供动画使用。 */
  events: readonly GameEvent[];
  /** 标题页"继续探险"用的存档。 */
  saved: GameState | null;
  profile: Profile;
  notice: string | null;
  cave: CaveId;
  pack: Bag;
  panel: Panel;
  /** 这一局正在另一个标签页里进行，这里暂停。 */
  away: boolean;
  /** 最近一次受伤，用来播放飘字和闪红。 */
  hit: { id: number; text: string } | null;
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

const LOG_SIZE = 4;
const storage = window.localStorage;
const TAB = crypto.randomUUID();
/** 自动行走时不值得停下来的事。 */
const TRIVIAL = new Set(["moved", "oilAdded", "phantom", "phantomGone", "iceHeld"]);

let walkTimer = 0;
let messageId = 0;

/** ?seed=123 固定种子，供复现和自动化测试使用。 */
function pickSeed(): number {
  const fixed = Number(new URLSearchParams(window.location.search).get("seed") ?? NaN);
  return Number.isInteger(fixed) ? fixed : crypto.getRandomValues(new Uint32Array(1))[0];
}

const boot = loadRun(storage);
const prep = loadPrep(storage);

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
    if (!owns(storage, TAB)) {
      clearWalk();
      set({ away: true, panel: null });
      return true;
    }
    const result = step(run, action);
    say(result.events.map(describe).filter((m) => m !== null));
    playCues(cuesOf(run, result.state, result.events));
    if (result.state === run) return true;
    set({ run: result.state, events: result.events });
    const hurt = result.events.filter((e) => e.type === "hurt");
    if (hurt.length) set({ hit: { id: ++messageId, text: hurt.map((e) => effectText(e.damage)).join("　") } });
    if (result.state.status !== "exploring") {
      set({ profile: finishRun(storage, result.state), saved: null, panel: null });
    } else if (!saveRun(storage, result.state) && !get().notice) {
      set({ notice: "浏览器不允许保存，刷新后无法续玩。" });
    }
    return result.events.some((e) => !TRIVIAL.has(e.type));
  };

  /** 存储里最新的一局；存储不可用时退回内存里的。 */
  const latest = (fallback: GameState | null): GameState | null => {
    const { run, broken } = loadRun(storage);
    return broken ? fallback : run;
  };

  const enter = (run: GameState, text: string) => {
    claim(storage, TAB);
    set({ screen: "game", run, events: [], saved: null, panel: null, notice: null, away: false, hit: null, log: [] });
    say([{ text, tone: "plain" }]);
  };

  const goTitle = (notice: string | null) => {
    clearWalk();
    const { run, away } = get();
    const kept = away || run?.status !== "exploring" ? null : run;
    set({ screen: "title", saved: latest(kept), profile: loadProfile(storage), run: null, panel: null, away: false, notice });
  };

  window.addEventListener("storage", (e) => {
    const { screen, run, away } = get();
    if (screen !== "game") set({ saved: latest(null), profile: loadProfile(storage) });
    else if (!away && run?.status === "exploring" && e.key === OWNER_KEY && !owns(storage, TAB)) {
      clearWalk();
      set({ away: true, panel: null });
    }
  });

  return {
    screen: "title",
    run: null,
    events: [],
    saved: boot.run,
    profile: loadProfile(storage),
    notice: boot.broken ? "上次的存档已损坏，只能重新开始。" : null,
    cave: prep.cave,
    pack: prep.pack,
    panel: null,
    away: false,
    hit: null,
    log: [],
    setCave: (cave) => {
      set({ cave });
      savePrep(storage, { cave, pack: get().pack });
    },
    setPack: (pack) => {
      set({ pack });
      savePrep(storage, { cave: get().cave, pack });
    },
    setPanel: (panel) => {
      clearWalk();
      set({ panel });
    },
    toTitle: () => goTitle(null),
    toPrep: () => set({ screen: "prep", run: null, panel: null, notice: null }),
    start: () => {
      const { cave, pack } = get();
      // 开新局等于放弃旧局，旧局按失败记一次。
      const old = latest(get().saved);
      if (old) set({ profile: finishRun(storage, { ...old, status: "dead" }) });
      const run = newGame(pickSeed(), cave, pack, crypto.randomUUID());
      saveRun(storage, run);
      enter(run, "找到第 3 层的遗物，再活着回到洞口。");
    },
    resume: () => {
      const run = latest(get().saved);
      if (run) enter(run, "接着上次的脚步继续走。");
      else goTitle("那次探险已经在另一个标签页结束了。");
    },
    act: (action) => {
      clearWalk();
      advance(action);
    },
    interact: () => {
      clearWalk();
      const { run } = get();
      if (!run) return;
      const target = interactionAt(run)?.type;
      if (target === "site") set({ panel: "site" });
      else if (target === "exit" && run.bag.relic === 0) set({ panel: "leave" });
      else advance({ type: "interact" });
    },
    walkTo: (target) => {
      clearWalk();
      const { run, panel, away } = get();
      if (!run || run.status !== "exploring" || panel || away) return;
      const path = pathTo(route(run.pos, walkCost(run)), target);
      let first = true;
      const next = () => {
        const cell = path.shift();
        const now = get().run!;
        if (cell === undefined) return clearWalk();
        // 走到危险边上先停下，再点一次才踩进去。
        const danger = entersHazard(now, cell);
        if (!first && (danger || beastAt(now, cell))) {
          if (danger) say([{ text: `前面就是${HAZARDS[danger.kind].name}，想过去就再点一次。`, tone: "bad" }]);
          return clearWalk();
        }
        first = false;
        if (advance({ type: "move", dx: xOf(cell) - xOf(now.pos), dy: yOf(cell) - yOf(now.pos) })) clearWalk();
      };
      if (!path.length) return;
      walkTimer = window.setInterval(next, STEP_MS);
      next();
    },
    stopWalk: clearWalk,
  };
});
