import { bagWeight } from "../src/core/bag";
import { CAVE_IDS, CAVES } from "../src/data/caves";
import { BEST, NEW_BEST, NEW_PACKS, PACKS, PEAKS } from "./packs";
import { simulateAll, type Job } from "./pool";

const games = Number(process.argv[2] ?? 1000);
const only = process.argv[3];

for (const cave of CAVE_IDS.filter((id) => !only || id === only)) {
  const row = (name: string, bag: Job["bag"], careless = false) => ({ name, cave, bag, games, opts: { careless } });
  const groups = {
    初始物品: [...Object.entries(PACKS).map(([name, bag]) => row(name, bag)), row(`${BEST[cave]}（硬闯）`, PACKS[BEST[cave]], true), row("搜到的最强包", PEAKS[cave].initial)],
    全部解锁: [
      ...Object.entries(NEW_PACKS).map(([name, bag]) => row(name, bag)),
      row(`${NEW_BEST[cave]}（硬闯）`, NEW_PACKS[NEW_BEST[cave]], true),
      row("搜到的最强包", PEAKS[cave].full),
    ],
  };
  const rows = Object.values(groups).flat();
  const results = await simulateAll(rows);
  console.log(`\n${CAVES[cave].name}（每组 ${games} 局）`);
  for (const [title, members] of Object.entries(groups)) {
    console.log(`  ${title}`);
    for (const m of members) {
      const r = results[rows.indexOf(m)];
      console.log(
        `    ${m.name}\t${bagWeight(m.bag)}kg\t生还 ${(r.survival * 100).toFixed(1)}%\t步数中位 ${r.medianSteps}\t每 20 步受伤 ${r.lossPer20.toFixed(1)}\t扎营 ${r.camps.toFixed(1)}\t死因 ${JSON.stringify(r.causes)}`,
      );
    }
  }
}
