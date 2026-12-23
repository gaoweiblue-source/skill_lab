import { useEffect } from "react";
import { ambienceOf } from "../audio/cues";
import { GameScreen } from "./GameScreen";
import { connectSound, setAmbience } from "./sound";
import { PrepScreen } from "./PrepScreen";
import { useGame } from "./store";
import { TitleScreen } from "./TitleScreen";

/** 界面按 600 × 300 的最小版面设计，再按物理像素整数倍放大，像素字体才不会发糊。 */
function applyScale() {
  const ratio = window.devicePixelRatio || 1;
  const unit = Math.max(1, Math.floor(Math.min(window.innerWidth / 600, window.innerHeight / 300) * ratio)) / ratio;
  document.documentElement.style.setProperty("--u", `${unit}px`);
}

export function App() {
  const { screen, run, cave } = useGame();
  useEffect(() => {
    applyScale();
    window.addEventListener("resize", applyScale);
    return () => window.removeEventListener("resize", applyScale);
  }, []);
  useEffect(connectSound, []);
  const heard = run ? JSON.stringify(ambienceOf(run)) : screen === "title" ? '{"limestone":0.35,"fire":0.7}' : `{"${cave}":0.5}`;
  useEffect(() => setAmbience(JSON.parse(heard)), [heard]);
  if (screen === "game") return <GameScreen />;
  return screen === "prep" ? <PrepScreen /> : <TitleScreen />;
}
