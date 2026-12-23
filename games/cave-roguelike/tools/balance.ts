import { bagWeight } from "../src/core/bag";
import { CAVE_IDS, CAVES } from "../src/data/caves";
import { PACKS } from "./packs";
import { simulate } from "./simulate";

const games = Number(process.argv[2] ?? 1000);
for (const cave of CAVE_IDS) {
  console.log(`\n${CAVES[cave].name}（每组 ${games} 局）`);
  for (const [name, bag] of Object.entries(PACKS)) {
    const r = simulate(cave, bag, games);
    console.log(
      `${name}\t${bagWeight(bag)}kg\t生还 ${(r.survival * 100).toFixed(1)}%\t步数中位 ${r.medianSteps}\t扎营 ${r.camps.toFixed(1)}\t死因 ${JSON.stringify(r.causes)}`,
    );
  }
}
