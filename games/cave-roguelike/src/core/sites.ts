import { CHAPTERS } from "../data/story";
import { SITES, type SiteOption, type SiteOptionId } from "../data/sites";
import { fits, withItem } from "./bag";
import { at, flood, inMap, pathTo, xOf, yOf } from "./grid";
import { applyStats, floorOf, withFloor } from "./state";
import { STATS, type GameEvent, type GameState, type Pile, type Reject, type Site } from "./types";

export const optionsLeft = (site: Site): readonly SiteOption[] => {
  const { options, exclusive } = SITES[site.kind];
  if (exclusive && site.done.length) return [];
  return options.filter((o) => !site.done.includes(o.id));
};

export const siteHere = (s: GameState): Site | undefined =>
  floorOf(s).sites.find((site) => site.pos === s.pos && optionsLeft(site).length > 0);

/** 代价会把某项耗光时不让选，免得一次误点送命。 */
export const canAfford = (s: GameState, option: SiteOption): boolean =>
  STATS.every((k) => s.stats[k] + (option.effect[k] ?? 0) > 0);

/** 本层的目标：下行口，或最底层的遗物；故事里是章节目标。 */
function goalOf(s: GameState): number | null {
  const floor = floorOf(s);
  return floor.down ?? floor.piles.find((p) => p.item === "relic")?.pos ?? floor.spots?.find((o) => o.id === CHAPTERS[s.story!.chapter].goal)?.pos ?? null;
}

function revealPath(s: GameState): GameState {
  const floor = floorOf(s);
  const goal = goalOf(s) ?? floor.up;
  const seen = floor.seen.slice();
  for (const p of pathTo(flood(s.pos, (n) => floor.tiles[n] !== "#"), goal)) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) if (inMap(xOf(p) + dx, yOf(p) + dy)) seen[at(xOf(p) + dx, yOf(p) + dy)] = 1;
    }
  }
  return withFloor(s, { seen });
}

/** 收下战利品，装不下的留在脚边。 */
function collect(s: GameState, loot: Site["loot"]): GameState {
  let { bag } = s;
  const piles: Pile[] = [...floorOf(s).piles];
  for (const { item, count } of loot) {
    let left = count;
    while (left > 0 && fits(withItem(bag, item, 1))) {
      bag = withItem(bag, item, 1);
      left--;
    }
    if (left) piles.push({ pos: s.pos, item, count: left });
  }
  return withFloor({ ...s, bag }, { piles });
}

function fillBags(s: GameState): GameState {
  let { bag } = s;
  while (bag.emptyBag > 0) {
    const next = withItem(withItem(bag, "emptyBag", -1), "water", 1);
    if (!fits(next)) break;
    bag = next;
  }
  return { ...s, bag };
}

export function choose(s: GameState, id: SiteOptionId, events: GameEvent[]): GameState | Reject {
  const site = siteHere(s);
  const option = site && optionsLeft(site).find((o) => o.id === id);
  if (!site || !option) return "nothing";
  if (!canAfford(s, option)) return "tooWeak";
  const gained = id === "search" || id === "dive" ? site.loot : [];
  events.push({ type: "chose", option: id, gained });
  let next = withFloor(s, { sites: floorOf(s).sites.map((o) => (o === site ? { ...o, done: [...o.done, id] } : o)) });
  if (gained.length) next = collect(next, gained);
  if (id === "follow") next = revealPath(next);
  if (id === "fill") next = fillBags(next);
  return applyStats(next, option.effect, events);
}
