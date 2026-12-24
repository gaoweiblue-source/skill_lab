import { LAYERS, rogueLayer, type LayerSpec } from "../data/caves";
import { CHAPTERS } from "../data/story";
import { dress } from "../gen/dress";
import { buildFloor } from "../gen/floor";
import { CELLS } from "./grid";
import { Rng } from "./rng";
import type { Floor, GameState } from "./types";

type Place = Pick<GameState, "cave" | "seed" | "story">;

export const depthOf = (s: Place): number => (s.story ? CHAPTERS[s.story.chapter].layers.length : LAYERS);

export const layerOf = (s: Place, layer: number): LayerSpec => (s.story ? CHAPTERS[s.story.chapter].layers[layer - 1] : rogueLayer(s.cave, layer));

/** 每层地图各用一个由种子推出的随机数，和玩家怎么走无关。 */
const floorRng = (seed: number, layer: number): Rng => new Rng(Math.imul(seed ^ (layer * 0x9e3779b1), 0x85ebca6b));

/** 把一层的已探索区域压成十六进制，四格一位。 */
export function packSeen(seen: readonly number[]): string {
  let out = "";
  for (let i = 0; i < seen.length; i += 4) out += (seen[i] * 8 + seen[i + 1] * 4 + seen[i + 2] * 2 + seen[i + 3]).toString(16);
  return out;
}

export function unpackSeen(text: string | undefined): number[] {
  if (text?.length !== CELLS / 4 || /[^0-9a-f]/.test(text)) return new Array(CELLS).fill(0);
  return [...text].flatMap((c) => {
    const n = parseInt(c, 16);
    return [n >> 3, (n >> 2) & 1, (n >> 1) & 1, n & 1];
  });
}

export function makeFloor(s: Place, layer: number): Floor {
  const { story } = s;
  if (!story) return buildFloor(floorRng(s.seed, layer), rogueLayer(s.cave, layer));
  const spec = CHAPTERS[story.chapter].layers[layer - 1];
  // 最底层没有下行口，目标的位置靠遗物标出来，再把遗物拿走。
  const raw = buildFloor(floorRng(s.seed, layer), { ...spec, relic: true });
  const goal = raw.down ?? raw.piles.find((p) => p.item === "relic")!.pos;
  const floor = dress({ ...raw, piles: raw.piles.filter((p) => p.item !== "relic") }, spec, floorRng(s.seed ^ 0x5bd1e995, layer), goal);
  const lost = story.lost?.chapter === story.chapter && story.lost.layer === layer ? [{ id: "lost" as const, pos: story.lost.pos }] : [];
  return { ...floor, seen: unpackSeen(story.maps[layer - 1]), spots: [...lost, ...floor.spots!] };
}
