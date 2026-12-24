import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { newGame } from "../src/core/game";
import { Rng } from "../src/core/rng";
import type { Action } from "../src/core/types";
import { CAVE_IDS, type CaveId } from "../src/data/caves";
import { makeBag, type Bag } from "../src/data/items";
import { saveRun } from "../src/save/save";
import { decide, type BotOptions } from "./bot";
import { BEST, NEW_BEST, NEW_PACKS, PACKS, PEAKS } from "./packs";
import { charOf, digest, randomAction, trace, type Replay, type Tape } from "./replay";

// 录下肉鸽模式的基准：改动规则层之前跑一次，之后只比对、不重录。
const dir = "tests/fixtures";
const out = `${dir}/rogue-replays.json.gz`;
if (existsSync(out)) throw new Error(`${out} 已经存在。基准只在肉鸽规则有意改变时才重录，先手动删掉它。`);
const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();

const packs: Record<string, Bag> = { ...PACKS, ...NEW_PACKS, 全都带点: makeBag({ tent: 1, lamp: 1, oil: 2, tinder: 1, wood: 1, ration: 2, jerky: 1, water: 2, herb: 1, tea: 1, cloak: 1 }) };
for (const cave of CAVE_IDS) Object.assign(packs, { [`${cave} 最强初始`]: PEAKS[cave].initial, [`${cave} 最强全开`]: PEAKS[cave].full });

const actions: Action[] = [];
const keys = new Map<string, number>();
const encode = (a: Action): string => {
  const key = JSON.stringify(a);
  if (!keys.has(key)) keys.set(key, actions.push(a) - 1);
  return charOf(keys.get(key)!);
};
const games: Replay[] = [];

function record(cave: CaveId, seed: number, pack: string, opts: BotOptions, limit = 5000): void {
  const { actions: done, path, end } = trace(newGame(seed, cave, packs[pack]), (s, i) => (s.status === "exploring" && i < limit ? decide(s, opts) : null));
  games.push({ cave, seed, pack, opts, moves: done.map(encode).join(""), path, end });
}

for (const cave of CAVE_IDS) {
  for (const pack of Object.keys(packs)) for (let seed = 1; seed <= 20; seed++) record(cave, seed, pack, {});
  for (const pack of [BEST[cave], NEW_BEST[cave]]) {
    for (let seed = 101; seed <= 130; seed++) {
      record(cave, seed, pack, { careless: true });
      record(cave, seed, pack, { loot: true });
    }
    for (let seed = 201; seed <= 210; seed++) record(cave, seed, pack, { neverCamp: true });
  }
  // 乱按的局，操作由种子决定。
  for (let seed = 1; seed <= 60; seed++) {
    const rng = new Rng(seed * 7919);
    const { actions: done, path, end } = trace(newGame(seed, cave, packs.全都带点), (_, i) => (i < 500 ? randomAction(rng) : null));
    games.push({ cave, seed, pack: "全都带点", opts: {}, moves: done.map(encode).join(""), path, end });
  }
}

const tape: Tape = { commit, actions, packs, games };
mkdirSync(`${dir}/saves`, { recursive: true });
writeFileSync(out, gzipSync(JSON.stringify(tape), { level: 9 }));

// 走到一半的真实存档，连同这一局该有的结局，给以后的版本接着走。
for (const cave of CAVE_IDS) {
  const start = newGame(77, cave, packs[NEW_BEST[cave]], `sample-${cave}`);
  const half = trace(start, (_, i) => (i < 170 ? decide(_) : null));
  const rest = trace(half.state, (s) => (s.status === "exploring" ? decide(s) : null));
  const data: Record<string, string> = {};
  saveRun({ getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] }, half.state);
  writeFileSync(`${dir}/saves/rogue-0.4.0-${cave}.json`, JSON.stringify({ commit, storage: data, rest: rest.actions, path: rest.path, end: digest(rest.state) }) + "\n");
}
console.log(`录了 ${games.length} 局，${games.reduce((n, g) => n + g.moves.length, 0)} 步，${actions.length} 种操作。`);
