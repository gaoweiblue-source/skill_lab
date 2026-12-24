import { entersHazard } from "../core/dangers";
import { at, xOf, yOf } from "../core/grid";
import { STEP_MS } from "../render/renderer";
import { useGame } from "./store";

let lastMove = 0;

/** 朝一个方向走一步。按住不放（repeat）时按动画速度走，到危险边上会停住，重新按一下才踩进去。 */
export function stride(dx: number, dy: number, repeat: boolean): void {
  const { run, away, panel, act } = useGame.getState();
  if (run?.status !== "exploring" || away || panel) return;
  const now = performance.now();
  if (repeat && now - lastMove < STEP_MS) return;
  if (repeat && entersHazard(run, at(xOf(run.pos) + dx, yOf(run.pos) + dy))) return;
  lastMove = now;
  act({ type: "move", dx, dy });
}
