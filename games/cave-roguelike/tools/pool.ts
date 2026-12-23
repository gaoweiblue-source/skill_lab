import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import type { CaveId } from "../src/data/caves";
import type { Bag } from "../src/data/items";
import type { BotOptions } from "./bot";
import { simulate, type Summary } from "./simulate";

export interface Job {
  cave: CaveId;
  bag: Bag;
  games: number;
  opts?: BotOptions;
}

/** 把几组模拟分给多个进程同时跑，按原顺序返回。种子固定，结果与单进程一致。 */
export function simulateAll(jobs: readonly Job[]): Promise<Summary[]> {
  const results: Summary[] = [];
  let next = 0;
  let done = 0;
  return new Promise((resolve, reject) => {
    if (!jobs.length) return resolve(results);
    const workers = Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => {
      const worker = fork(fileURLToPath(import.meta.url), ["worker"]);
      const feed = () => (next < jobs.length ? worker.send({ index: next, job: jobs[next++] }) : worker.disconnect());
      worker.on("message", ({ index, summary }: { index: number; summary: Summary }) => {
        results[index] = summary;
        if (++done === jobs.length) resolve(results);
        feed();
      });
      worker.on("exit", (code) => {
        if (!code) return;
        workers.forEach((w) => w.kill());
        reject(new Error(`模拟进程异常退出：${code}`));
      });
      feed();
      return worker;
    });
  });
}

if (process.argv[2] === "worker" && process.argv[1] === fileURLToPath(import.meta.url)) {
  process.on("message", ({ index, job }: { index: number; job: Job }) => {
    process.send!({ index, summary: simulate(job.cave, job.bag, job.games, job.opts) });
  });
}
