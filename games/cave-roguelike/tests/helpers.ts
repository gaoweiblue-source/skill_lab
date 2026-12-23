import { at, CELLS, MAP_W } from "../src/core/grid";
import type { Floor, GameState, Tile } from "../src/core/types";
import { makeBag, type Bag } from "../src/data/items";
import type { Store } from "../src/save/save";

/** 一间空旷的 20 × 10 房间，方便精确控制位置。 */
export function room(patch: Partial<Floor> = {}, tiles: Record<number, Tile> = {}): Floor {
  const cells: Tile[] = Array.from({ length: CELLS }, (_, p) => {
    const x = p % MAP_W;
    const y = Math.floor(p / MAP_W);
    return x >= 1 && x <= 20 && y >= 1 && y <= 10 ? "." : "#";
  });
  cells[at(1, 1)] = "<";
  for (const [p, t] of Object.entries(tiles)) cells[Number(p)] = t;
  return {
    tiles: cells.join(""),
    temps: new Array(CELLS).fill(14),
    seen: new Array(CELLS).fill(0),
    up: at(1, 1),
    down: null,
    springs: [],
    piles: [],
    fires: [],
    hazards: [],
    beasts: [],
    sites: [],
    ...patch,
  };
}

export function stateIn(floor: Floor, bag: Partial<Bag> = {}, patch: Partial<GameState> = {}): GameState {
  return {
    id: "test",
    seed: 1,
    cave: "limestone",
    status: "exploring",
    causes: [],
    rng: 1,
    layer: 1,
    floors: [floor],
    pos: at(5, 5),
    stats: { food: 100, water: 100, strength: 100, spirit: 100 },
    bag: makeBag(bag),
    tentUses: 3,
    bedrollUses: 3,
    tinderUses: 5,
    lampOn: true,
    lampFuel: 0,
    phantoms: [],
    turns: 0,
    steps: 0,
    sinceRest: 0,
    camps: 0,
    ...patch,
  };
}

export function memory(): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}
