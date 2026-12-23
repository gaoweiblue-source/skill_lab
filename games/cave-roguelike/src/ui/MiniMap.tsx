import { useEffect, useRef, type MouseEvent } from "react";
import { at, CELLS, distance, inMap, MAP_H, MAP_W, xOf, yOf } from "../core/grid";
import type { Floor } from "../core/types";

const COLORS = { "#": "#3a3135", ".": "#8a7a6c", "~": "#4f8fd0", "<": "#ffe08a", ">": "#e06a2b" } as const;
const SNAP = 2.5;

export function MiniMap({ floor, pos, onPick }: { floor: Floor; pos: number; onPick: (target: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.fillStyle = "#0d0b12";
    ctx.fillRect(0, 0, MAP_W, MAP_H);
    const dot = (p: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(xOf(p), yOf(p), 1, 1);
    };
    for (let p = 0; p < CELLS; p++) if (floor.seen[p]) dot(p, COLORS[floor.tiles[p] as keyof typeof COLORS]);
    for (const pile of floor.piles) if (floor.seen[pile.pos]) dot(pile.pos, pile.item === "relic" ? "#f2a541" : "#d3b8f5");
    dot(pos, "#ffffff");
  }, [floor, pos]);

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
