import { useEffect, useRef, type MouseEvent } from "react";
import { beastVisible, floorOf } from "../core/game";
import { at, CELLS, distance, inMap, MAP_H, MAP_W, xOf, yOf } from "../core/grid";
import { optionsLeft } from "../core/sites";
import { spotOpen } from "../core/spots";
import { SPOTS } from "../data/story";
import type { GameState } from "../core/types";
import { COLORS, ink } from "../render/palette";

/** 取自主调色板：墙、地、水、上行口、下行口。 */
const TILES: Record<string, string> = { "#": "K", ".": "g", "~": "b", "<": "Y", ">": "o" };
const colorOf = (key: string) => COLORS[ink(key)];
const SNAP = 2.5;

export function MiniMap({ run, onPick }: { run: GameState; onPick: (target: number) => void }) {
  const floor = floorOf(run);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.fillStyle = colorOf("0");
    ctx.fillRect(0, 0, MAP_W, MAP_H);
    const dot = (p: number, key: string) => {
      ctx.fillStyle = colorOf(key);
      ctx.fillRect(xOf(p), yOf(p), 1, 1);
    };
    for (let p = 0; p < CELLS; p++) if (floor.seen[p]) dot(p, TILES[floor.tiles[p]]);
    for (const h of floor.hazards) if (!h.spent) for (const p of h.cells) if (floor.seen[p]) dot(p, "r");
    for (const s of floor.sites) if (floor.seen[s.pos] && optionsLeft(s).length) dot(s.pos, "e");
    for (const pile of floor.piles) if (floor.seen[pile.pos]) dot(pile.pos, pile.item === "relic" ? "y" : "p");
    // 目标、关卡和自己掉的包用最亮的黄，字条和刻痕用青白。
    for (const o of floor.spots ?? []) if (floor.seen[o.pos] && spotOpen(run, o)) dot(o.pos, SPOTS[o.id].gives || SPOTS[o.id].needs?.length || o.id === "lost" ? "y" : "C");
    for (const b of floor.beasts) if (beastVisible(run, b)) dot(b.pos, "r");
    dot(run.pos, "w");
  }, [run, floor]);

  /** 小地图的格子很小，允许点偏一点，吸附到最近的已探索地面。 */
  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * MAP_W);
    const y = Math.floor(((e.clientY - box.top) / box.height) * MAP_H);
    if (!inMap(x, y)) return;
    const target = at(x, y);
    const near = Array.from({ length: CELLS }, (_, p) => p)
      .filter((p) => floor.seen[p] && floor.tiles[p] !== "#" && distance(p, target) <= SNAP)
      .sort((a, b) => rank(a) - rank(b));
    function rank(p: number) {
      // 出入口最常被点，略微优先。
      return distance(p, target) - (floor.tiles[p] === "<" || floor.tiles[p] === ">" ? 1.5 : 0);
    }
    if (near.length) onPick(near[0]);
  };
  return <canvas ref={ref} className="minimap" width={MAP_W} height={MAP_H} onClick={pick} aria-label="小地图，点击可自动行走" />;
}
