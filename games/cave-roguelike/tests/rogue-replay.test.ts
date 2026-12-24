import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { makeBag } from "../src/data/items";
import { CAVE_IDS } from "../src/data/caves";
import { loadRun } from "../src/save/save";
import { decide } from "../tools/bot";
import { indexOf, replay, trace, type Tape } from "../tools/replay";
import { memory } from "./helpers";

const DIR = "tests/fixtures";
const tape: Tape = JSON.parse(gunzipSync(readFileSync(`${DIR}/rogue-replays.json.gz`)).toString());

// 基准录自故事模式动工之前的 main。对不上就是肉鸽规则被改动了：修代码，不要重录。
describe("肉鸽模式与基准录像逐局一致", () => {
  it("录像够多", () => expect(tape.games.length).toBeGreaterThan(1000));

  it.each(CAVE_IDS)("%s：同样的操作得到同样的过程和结局", (cave) => {
    const wrong = tape.games.filter((g) => g.cave === cave).flatMap((g) => {
      const { path, end } = replay(tape, g, makeBag(tape.packs[g.pack]));
      return path === g.path && end === g.end ? [] : [`${g.pack} #${g.seed} ${JSON.stringify(g.opts)}`];
    });
    expect(wrong).toEqual([]);
  });

  it("机器人在肉鸽里的每个决定也没变", () => {
    const wrong = tape.games.filter((g) => g.seed > 100).flatMap((g) => {
      const { state } = replay(tape, { ...g, moves: "" }, makeBag(tape.packs[g.pack]));
      const { actions } = trace(state, (s, i) => (i < g.moves.length ? decide(s, g.opts) : null));
      const same = actions.every((a, i) => JSON.stringify(a) === JSON.stringify(tape.actions[indexOf(g.moves[i])]));
      return same ? [] : [`${g.cave} ${g.pack} #${g.seed}`];
    });
    expect(wrong).toEqual([]);
  });

  it.each(readdirSync(`${DIR}/saves`).filter((f) => f.startsWith("rogue-")))("旧存档 %s 接着走，结局和当时一样", (file) => {
    const { storage, rest, path, end } = JSON.parse(readFileSync(`${DIR}/saves/${file}`, "utf8"));
    const store = memory();
    for (const [k, v] of Object.entries(storage)) store.setItem(k, v as string);
    const { run, broken } = loadRun(store);
    expect(broken).toBe(false);
    const result = trace(run!, (_, i) => rest[i] ?? null);
    expect([result.path, result.end]).toEqual([path, end]);
  });
});
