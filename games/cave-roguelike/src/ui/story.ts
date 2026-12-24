import { create } from "zustand";
import { allot, combineAtHub, currentChapter, depart, hear, nextScene, NEW_STORY, reportOf, splitAtHub, repack, trimPack, wearAtHub, type Report, type Story } from "../core/journey";
import type { Slot } from "../data/equipment";
import type { Reject } from "../core/types";
import type { GameState } from "../core/types";
import type { Bag, ItemId } from "../data/items";
import type { SceneId } from "../data/scenes";
import type { ChapterId } from "../data/story";
import type { AttrId } from "../data/story-rules";
import { eraseStory, finishTrip, loadStory, saveStory, saveTrip, type StoryIssue } from "../save/story";

const ISSUES: Record<Exclude<StoryIssue, null>, string> = {
  newer: "这份故事存档来自更新的版本，请用新版打开。存档没有改动。",
  broken: "上次的故事存档读不出来，只能从头开始。原文件另存了一份，没有删除。",
  brokenRun: "上一趟的进度读不出来，只好当作没去过。火塘里的东西一件没少。",
};

interface StoryUi {
  story: Story;
  /** 还没走完的那一趟。 */
  saved: GameState | null;
  issue: StoryIssue;
  notice: string | null;
  chapter: ChapterId;
  pack: Bag;
  /** 刚结束那一趟的结算。 */
  report: Report | null;
  /** 正在放的对话；手记里重看时不算新的。 */
  scene: { id: SceneId; replay: boolean } | null;
  /** 从存储重新读一遍，拿到别的标签页的改动。 */
  refresh: () => void;
  /** 回到火塘，有没放过的对话就放。 */
  arrive: () => void;
  setChapter: (chapter: ChapterId) => void;
  setPack: (pack: Bag) => void;
  /** 在火塘换一格；换不了返回原因。 */
  wear: (slot: Slot, item: ItemId | null) => Reject | null;
  allot: (id: AttrId, delta: 1 | -1) => void;
  /** 拼成了返回 true。 */
  combine: (a: ItemId, b: ItemId) => boolean;
  /** 请鲁大拆开一件；拆成了返回 true。 */
  split: (item: ItemId) => boolean;
  play: (id: SceneId) => void;
  /** picked：对话里选了哪一样。 */
  endScene: (picked?: string) => void;
  /** 备好包出发；已经有一趟没走完时返回 null。 */
  leave: () => GameState | null;
  settle: (run: GameState) => void;
  restart: () => void;
}

const storage = window.localStorage;
const boot = loadStory(storage);

const prepOf = (story: Story) => ({ chapter: currentChapter(story), pack: trimPack(story, story.pack) });

export const useStory = create<StoryUi>()((set, get) => {
  /** 以存储里最新的一份为准再改。存不进去时，改动只在这次打开期间有效。 */
  const change = (edit: (story: Story) => Story) => {
    const loaded = loadStory(storage);
    if (loaded.issue === "newer") return set({ issue: "newer", notice: ISSUES.newer });
    const base = loaded.issue === null && loaded.story !== NEW_STORY ? loaded.story : get().story;
    const story = edit(base);
    if (story === base) return;
    set({ story, notice: saveStory(storage, story) ? null : "浏览器不允许保存，关掉页面后故事进度会丢。" });
  };

  /** 动了仓库里的东西，备包的选择也要跟着修。改成了返回 true。 */
  const atHub = (edit: (story: Story) => Story): boolean => {
    let done = false;
    change((s) => {
      const next = edit(s);
      done = next !== s;
      return next;
    });
    if (done) set({ pack: trimPack(get().story, get().story.pack) });
    return done;
  };

  return {
    story: boot.story,
    saved: boot.run,
    issue: boot.issue,
    notice: boot.issue && ISSUES[boot.issue],
    ...prepOf(boot.story),
    report: null,
    scene: null,
    refresh: () => {
      const { story, run, issue } = loadStory(storage);
      if (issue === null && story === NEW_STORY && !run) return set({ saved: null });
      set({ story, saved: run, issue, ...(issue && { notice: ISSUES[issue] }) });
    },
    arrive: () => {
      const { story } = get();
      const id = nextScene(story);
      set({ report: null, scene: id && { id, replay: false }, ...prepOf(story) });
    },
    setChapter: (chapter) => set({ chapter }),
    setPack: (next) => {
      const from = get().pack;
      const packed = repack({ ...get().story, pack: from }, from, next);
      if (!packed) return;
      set({ pack: packed.pack });
      change((s) => ({ ...s, ...packed }));
    },
    wear: (slot, item) => {
      let why: Reject | null = null;
      change((s) => {
        const next = wearAtHub({ ...s, pack: get().pack }, slot, item);
        if (typeof next !== "string") return next;
        why = next;
        return s;
      });
      if (!why) set({ pack: get().story.pack });
      return why;
    },
    allot: (id, delta) => change((s) => allot(s, id, delta)),
    combine: (a, b) => atHub((s) => {
      const result = combineAtHub(s, a, b);
      return typeof result === "string" ? s : result.story;
    }),
    split: (item) => atHub((s) => {
      const result = splitAtHub(s, item);
      return typeof result === "string" ? s : result;
    }),
    play: (id) => set({ scene: { id, replay: true } }),
    endScene: (picked) => {
      const { scene } = get();
      if (!scene) return;
      if (scene.replay) return set({ scene: null });
      change((s) => hear(s, scene.id, picked));
      const id = nextScene(get().story);
      set({ scene: id && id !== scene.id ? { id, replay: false } : null });
    },
    leave: () => {
      get().refresh();
      const { story, chapter, pack, saved, issue } = get();
      if (saved || issue === "newer") return null;
      const run = depart(story, chapter, trimPack(story, pack), crypto.randomUUID(), crypto.getRandomValues(new Uint32Array(1))[0], story.worn);
      set({ notice: null, report: null, issue: null });
      saveTrip(storage, run);
      return run;
    },
    settle: (run) => {
      const loaded = loadStory(storage);
      const base = loaded.issue === null && loaded.story !== NEW_STORY ? loaded.story : get().story;
      set({ report: reportOf(base, run), story: finishTrip(storage, base, run), saved: null });
    },
    restart: () => {
      eraseStory(storage);
      set({ story: NEW_STORY, saved: null, issue: null, notice: null, report: null, ...prepOf(NEW_STORY) });
      get().arrive();
    },
  };
});
