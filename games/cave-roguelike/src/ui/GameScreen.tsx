import { useEffect, useRef } from "react";
import { entersHazard } from "../core/dangers";
import { at, xOf, yOf } from "../core/grid";
import { STATS } from "../core/types";
import { BALANCE } from "../data/balance";
import { Renderer, STEP_MS } from "../render/renderer";
import { Hud } from "./Hud";
import { Panels } from "./Panels";
import { useGame, type Panel } from "./store";

const MOVES: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

const PANEL_KEYS: Record<string, Panel> = { KeyC: "camp", KeyB: "bag", KeyH: "help", Escape: "menu" };

function useKeyboard() {
  useEffect(() => {
    let lastMove = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { panel, setPanel, act, interact, run, away } = useGame.getState();
      if (run?.status !== "exploring" || away) return;
      if (panel) {
        if (e.code === "Escape" || PANEL_KEYS[e.code] === panel) {
          e.preventDefault();
          setPanel(null);
        }
        return;
      }
      const move = MOVES[e.code];
      if (move) {
        e.preventDefault();
        // 按住不放时按动画速度走，不受系统键盘重复速度影响。
        if (e.repeat && e.timeStamp - lastMove < STEP_MS) return;
        // 按住不放走到危险边上会停住，重新按一下才踩进去。
        if (e.repeat && entersHazard(run, at(xOf(run.pos) + move[0], yOf(run.pos) + move[1]))) return;
        lastMove = e.timeStamp;
        act({ type: "move", dx: move[0], dy: move[1] });
        return;
      }
      if (e.repeat) return;
      const nextPanel = PANEL_KEYS[e.code];
      if (nextPanel) {
        e.preventDefault();
        setPanel(nextPanel);
      } else if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        interact();
      } else if (e.code === "Digit1") act({ type: "use", item: "ration" });
      else if (e.code === "Digit2") act({ type: "use", item: "water" });
      else if (e.code === "Digit3") act({ type: "use", item: "herb" });
      else if (e.code === "KeyF") act({ type: "flare" });
      else if (e.code === "KeyQ") act({ type: "wait" });
      else if (e.code === "KeyL") act({ type: "toggleLamp" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function GameScreen() {
  const run = useGame((s) => s.run);
  const walkTo = useGame((s) => s.walkTo);
  const hit = useGame((s) => s.hit);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<Renderer | null>(null);
  useKeyboard();

  useEffect(() => {
    const r = new Renderer(canvas.current!);
    renderer.current = r;
    const { run: current, stopWalk } = useGame.getState();
    if (current) r.setState(current);
    const onResize = () => r.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      stopWalk();
      r.dispose();
      renderer.current = null;
    };
  }, []);

  useEffect(() => {
    if (run) renderer.current?.setState(run);
  }, [run]);

  if (!run) return null;
  return (
    <main className={`game${STATS.some((k) => run.stats[k] < BALANCE.warnBelow) ? " faint" : ""}`}>
      <canvas
        ref={canvas}
        className="world"
        aria-label="洞窟"
        onClick={(e) => {
          const target = renderer.current?.cellAt(e.clientX, e.clientY);
          if (target != null) walkTo(target);
        }}
      />
      {run.camps > 0 && <div key={run.camps} className="sleep" />}
      {hit && (
        <div key={hit.id} className="hit">
          <b>{hit.text}</b>
        </div>
      )}
      <Hud run={run} />
      <Panels run={run} />
    </main>
  );
}
