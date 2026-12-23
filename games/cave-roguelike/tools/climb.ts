import { canPack, withItem } from "../src/core/bag";
import { isUnlocked } from "../src/core/meta";
import { CAVE_IDS, CAVES, type CaveId } from "../src/data/caves";
import { ITEM_IDS, ITEMS, type Bag, type ItemId } from "../src/data/items";
import { BEST, PACKS, PEAKS } from "./packs";
import { simulateAll } from "./pool";

// 从给定背包出发，每轮试着加减、替换一两件东西，换到生还率最高的那包，直到没有更好的。
// 用法：npx tsx tools/climb.ts [洞窟] [initial|full]。结果抄进 packs.ts 的 PEAKS。
const GAMES = 120;
const ROUNDS = 7;
const TRIES = 60;
const [onlyCave, onlySet] = process.argv.slice(2);
const START = { embers: 0, granted: [], seen: [], lastRunId: null };

async function climb(cave: CaveId, ids: ItemId[], from: Bag): Promise<Bag> {
  const scores = new Map<string, number>();
  const score = (bag: Bag) => scores.get(JSON.stringify(bag))!;
  const measure = async (bags: Bag[]) => {
    const fresh = bags.filter((b) => !scores.has(JSON.stringify(b)));
    const results = await simulateAll(fresh.map((bag) => ({ cave, bag, games: GAMES })));
    fresh.forEach((b, i) => scores.set(JSON.stringify(b), results[i].survival));
  };
  let best = from;
  await measure([best]);
  for (let round = 0; round < ROUNDS; round++) {
    const near = ids.flatMap((a) => {
      const less = withItem(best, a, -1);
      return [withItem(best, a, 1), less, ...ids.filter((b) => b !== a).flatMap((b) => [withItem(less, b, 1), withItem(less, b, 2)])];
    });
    const legal = near.filter(canPack);
    const tried = legal.filter((_, i) => (i * 7 + round) % Math.ceil(legal.length / TRIES) === 0);
    await measure(tried);
    const next = tried.reduce((top, b) => (score(b) > score(top) ? b : top), best);
    if (next === best) break;
    best = next;
  }
  return best;
}

for (const cave of CAVE_IDS.filter((id) => !onlyCave || id === onlyCave)) {
  for (const set of (["initial", "full"] as const).filter((s) => !onlySet || s === onlySet)) {
    const ids = ITEM_IDS.filter((id) => ITEMS[id].packMax > 0 && (set === "full" || isUnlocked(START, id)));
    const bag = await climb(cave, ids, set === "full" ? PEAKS[cave].initial : PACKS[BEST[cave]]);
    const [{ survival }] = await simulateAll([{ cave, bag, games: 1000 }]);
    console.log(`${CAVES[cave].name} ${set}\t${(survival * 100).toFixed(1)}%\t${ids.filter((id) => bag[id]).map((id) => `${id}: ${bag[id]}`).join(", ")}`);
  }
}
