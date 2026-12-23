import { useEffect, useRef, type PointerEvent } from "react";
import { STEP_MS } from "../render/renderer";
import { stride } from "./controls";

const HOLD_MS = 280;
const ARROWS = [
  { name: "up", label: "向上走", dx: 0, dy: -1 },
  { name: "left", label: "向左走", dx: -1, dy: 0 },
  { name: "right", label: "向右走", dx: 1, dy: 0 },
  { name: "down", label: "向下走", dx: 0, dy: 1 },
] as const;

/** 触屏方向键。点一下走一格，按住连走；手指滑到另一个方向就跟着转。 */
export function MovePad() {
  const timer = useRef(0);
  const heading = useRef<(typeof ARROWS)[number] | null>(null);
  const stop = () => {
    window.clearInterval(timer.current);
    window.clearTimeout(timer.current);
    heading.current = null;
  };
  useEffect(() => stop, []);

  const turn = (e: PointerEvent, first: boolean) => {
    const name = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-move]")?.dataset.move;
    const next = ARROWS.find((a) => a.name === name);
    if (!next || next === heading.current) return;
    stop();
    heading.current = next;
    stride(next.dx, next.dy, !first);
    timer.current = window.setTimeout(() => {
      timer.current = window.setInterval(() => stride(next.dx, next.dy, true), STEP_MS + 10);
    }, HOLD_MS);
  };

  return (
    <div
      className="pad"
      role="group"
      aria-label="方向键"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        turn(e, true);
      }}
      onPointerMove={(e) => heading.current && turn(e, false)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      {ARROWS.map((a) => (
        // 真正的手势由外层处理；这里的点击只响应键盘和读屏软件。
        <button key={a.name} data-move={a.name} aria-label={a.label} tabIndex={-1} onClick={(e) => e.detail === 0 && stride(a.dx, a.dy, false)} />
      ))}
    </div>
  );
}
