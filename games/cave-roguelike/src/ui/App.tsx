import { useEffect, useLayoutEffect } from "react";
import { ambienceOf } from "../audio/cues";
import { GameScreen } from "./GameScreen";
import { watchLayout } from "./layout";
import { connectSound, setAmbience } from "./sound";
import { PrepScreen } from "./PrepScreen";
import { useGame } from "./store";
import { TitleScreen } from "./TitleScreen";

export function App() {
  const { screen, run, cave } = useGame();
  useLayoutEffect(watchLayout, []);
  useEffect(connectSound, []);
  const heard = run ? JSON.stringify(ambienceOf(run)) : screen === "title" ? '{"limestone":0.35,"fire":0.7}' : `{"${cave}":0.5}`;
  useEffect(() => setAmbience(JSON.parse(heard)), [heard]);
  if (screen === "game") return <GameScreen />;
  return screen === "prep" ? <PrepScreen /> : <TitleScreen />;
}
