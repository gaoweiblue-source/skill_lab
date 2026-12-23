import { useEffect } from "react";
import { GameScreen } from "./GameScreen";
import { PrepScreen } from "./PrepScreen";
import { useGame } from "./store";
import { TitleScreen } from "./TitleScreen";

/** 界面按 600 × 300 的最小版面设计，再整数倍放大，像素字体才不会发糊。 */
function applyScale() {
  const unit = Math.max(1, Math.floor(Math.min(window.innerWidth / 600, window.innerHeight / 300)));
  document.documentElement.style.setProperty("--u", `${unit}px`);
}

export function App() {
  const screen = useGame((s) => s.screen);
  useEffect(() => {
    applyScale();
    window.addEventListener("resize", applyScale);
    return () => window.removeEventListener("resize", applyScale);
  }, []);
  if (screen === "game") return <GameScreen />;
  return screen === "prep" ? <PrepScreen /> : <TitleScreen />;
}
