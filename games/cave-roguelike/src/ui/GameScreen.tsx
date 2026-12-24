import { useEffect, useRef } from "react";
import { STATS } from "../core/types";
import { BALANCE } from "../data/balance";
import type { ItemId } from "../data/items";
import { Renderer } from "../render/renderer";
import { stride } from "./controls";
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

const PANEL_KEYS: Record<string, Panel> = { KeyC: "camp", KeyB: "bag", KeyH: "help", KeyJ: "codex", KeyV: "gear", Escape: "menu" };
const USE_KEYS: Record<string, ItemId> = { Digit1: "ration", Digit2: "water", Digit3: "herb", Digit4: "tea", Digit5: "jerky", Digit6: "salve", Digit7: "soup", Digit8: "stew", Digit9: "coldWater", Digit0: "clearTea", KeyT: "smoke", KeyG: "incense" };

const STORY_ONLY: readonly ItemId[] = ["salve", "soup", "stew", "coldWater", "clearTea", "smoke", "incense"];

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { panel, setPanel, act, interact, run, away } = useGame.getState();
      if (run?.status !== "exploring" || away) return;
      if (panel) {
        if (e.code === "Escape" || PANEL_KEYS[e.code] === panel || (panel === "craft" && e.code === "KeyR")) {
          e.preventDefault();
          setPanel(null);
        }
        return;
      }
      const move = MOVES[e.code];
      if (move) {
        e.preventDefault();
        stride(move[0], move[1], e.repeat);
        return;
      }
      if (e.repeat) return;
      const nextPanel = PANEL_KEYS[e.code];
      if (nextPanel && !(nextPanel === (run.story ? "codex" : "gear"))) {
        e.preventDefault();
        setPanel(nextPanel);
      } else if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        interact();
      } else if (USE_KEYS[e.code] && (run.story || !STORY_ONLY.includes(USE_KEYS[e.code]))) act({ type: "use", item: USE_KEYS[e.code] });
      else if (e.code === "KeyR" && run.story) setPanel("craft");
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
    // 直接跟着状态走，一回合的事件不会因为界面合并刷新而漏掉。
    const unsubscribe = useGame.subscribe((next, prev) => {
      if (next.run && next.run !== prev.run) r.setState(next.run, next.events);
    });
    return () => {
      unsubscribe();
      stopWalk();
      r.dispose();
      renderer.current = null;
    };
  }, []);

  if (!run) return null;
  return (
    <main className={`game${STATS.some((k) => run.stats[k] < BALANCE.warnBelow) ? " faint" : ""}`}>
      <div className="view">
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
      </div>
      <Hud run={run} />
      <Panels run={run} />
    </main>
  );
}
