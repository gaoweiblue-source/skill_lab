import { bagWeight } from "../src/core/bag";
import { CAVE_IDS, CAVES } from "../src/data/caves";
import { BEST, PACKS } from "./packs";
import { simulate } from "./simulate";

const games = Number(process.argv[2] ?? 1000);
const only = process.argv[3];
for (const cave of CAVE_IDS.filter((id) => !only || id === only)) {
  console.log(`\n${CAVES[cave].name}（每组 ${games} 局）`);
  const rows = Object.entries(PACKS).flatMap(([name, bag]) =>
    BEST[cave] === name ? [{ name, bag, careless: false }, { name: `${name}（硬闯）`, bag, careless: true }] : [{ name, bag, careless: false }],
  );
  for (const { name, bag, careless } of rows) {
    const r = simulate(cave, bag, games, { careless });
    console.log(
      `${name}\t${bagWeight(bag)}kg\t生还 ${(r.survival * 100).toFixed(1)}%\t步数中位 ${r.medianSteps}\t每 20 步受伤 ${r.lossPer20.toFixed(1)}\t扎营 ${r.camps.toFixed(1)}\t死因 ${JSON.stringify(r.causes)}`,
    );
  }
}
