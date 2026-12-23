import { create } from "zustand";

/** wide：桌面；portrait：上下分块的竖屏；side：控件分列两侧的横屏触控。 */
export type Layout = "wide" | "portrait" | "side";

const NARROW = 560;
/** 触控按钮的最小边长，CSS 像素；手机横屏很矮时略小，免得挤在一起。 */
const TAP = 44;
const TAP_SHORT = 40;
const SHORT = 400;

export const layoutOf = (width: number, height: number, touch: boolean): Layout =>
  width < height || width < NARROW ? "portrait" : touch ? "side" : "wide";

/** 每种版面至少要放下多少个界面单位；一个汉字宽 12 个单位。 */
const ROOM: Record<Layout, readonly [width: number, height: number]> = { wide: [600, 300], portrait: [236, 330], side: [440, 260] };
const MAX_UNIT: Record<Layout, number> = { wide: Infinity, portrait: 2, side: 2 };

export const useLayout = create<{ layout: Layout; touch: boolean }>()(() => ({ layout: "wide", touch: typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches }));

/** 界面单位按物理像素取整，像素字体才不会发糊。 */
function apply(): void {
  const { innerWidth: w, innerHeight: h } = window;
  const ratio = window.devicePixelRatio || 1;
  const { touch } = useLayout.getState();
  const layout = layoutOf(w, h, touch);
  const [roomW, roomH] = ROOM[layout];
  const unit = Math.max(1, Math.floor(Math.min(w / roomW, h / roomH, MAX_UNIT[layout]) * ratio)) / ratio;
  const root = document.documentElement;
  root.style.setProperty("--u", `${unit}px`);
  root.style.setProperty("--tap", `${Math.ceil((layout === "side" && h < SHORT ? TAP_SHORT : TAP) * ratio) / ratio}px`);
  root.dataset.layout = layout;
  root.dataset.touch = String(touch);
  if (useLayout.getState().layout !== layout) useLayout.setState({ layout });
}

/** 跟着窗口大小和最近一次的输入方式切换版面。返回清理函数。 */
export function watchLayout(): () => void {
  const onPointer = (e: PointerEvent) => {
    const touch = e.pointerType !== "mouse";
    if (touch === useLayout.getState().touch) return;
    useLayout.setState({ touch });
    apply();
  };
  apply();
  window.addEventListener("resize", apply);
  window.addEventListener("pointerdown", onPointer, true);
  return () => {
    window.removeEventListener("resize", apply);
    window.removeEventListener("pointerdown", onPointer, true);
  };
}

/** 提示里怎么称呼一个操作：键盘说按键，触屏说按钮。 */
export const press = (key: string, name: string): string => (useLayout.getState().touch ? `点“${name}”` : `按 ${key} `);
