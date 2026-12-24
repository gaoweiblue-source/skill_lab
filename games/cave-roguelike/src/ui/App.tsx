import { useEffect, useLayoutEffect } from "react";
import { ambienceOf } from "../audio/cues";
import { GameScreen } from "./GameScreen";
import { watchLayout } from "./layout";
import { connectSound, setAmbience } from "./sound";
import { Hub } from "./Hub";
import { PrepScreen } from "./PrepScreen";
import { StoryPrep } from "./StoryPrep";
import { CHAPTERS } from "../data/story";
import { useStory } from "./story";
import { useGame } from "./store";
import { TitleScreen } from "./TitleScreen";

export function App() {
  const { screen, run, cave } = useGame();
  const chapter = useStory((s) => s.chapter);
  useLayoutEffect(watchLayout, []);
  useEffect(connectSound, []);
  const heard = run ? JSON.stringify(ambienceOf(run)) : screen === "title" || screen === "hub" ? '{"limestone":0.35,"fire":0.7}' : `{"${screen === "storyPrep" ? CHAPTERS[chapter].cave : cave}":0.5}`;
  useEffect(() => setAmbience(JSON.parse(heard)), [heard]);
  if (screen === "game") return <GameScreen />;
  if (screen === "hub") return <Hub />;
  if (screen === "storyPrep") return <StoryPrep />;
  return screen === "prep" ? <PrepScreen /> : <TitleScreen />;
}
