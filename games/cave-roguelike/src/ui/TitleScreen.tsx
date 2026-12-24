import { useEffect, useRef, useState } from "react";
import { CAVES } from "../data/caves";
import { Screen } from "../render/renderer";
import { TitleScene } from "../render/title";
import { Codex } from "./Codex";
import { EmberBar } from "./Embers";
import { HelpText } from "./HelpText";
import { Dialog } from "./parts";
import { SoundPanel } from "./SoundPanel";
import { useGame } from "./store";
import { useStory } from "./story";
import { CHAPTERS } from "../data/story";

export function TitleScreen() {
  const { saved, profile, progress, notice, resume, toPrep, toStory } = useGame();
  const { story, saved: trip, issue, notice: storyNotice } = useStory();
  const [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState<"codex" | "help" | "sound" | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = () => setOpen(null);

  useEffect(() => {
    const screen = new Screen(canvas.current!, new TitleScene());
    return () => screen.dispose();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.code === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <main className="title">
      <canvas ref={canvas} className="world" aria-hidden />
      <div className="cover">
        <h1>深洞余火</h1>
        <p>备好背包，下到第 3 层取回遗物，再活着走出来。</p>
        {notice && <p className="bad">{notice}</p>}
        {issue && <p className="bad">{storyNotice}</p>}
        <div className="stack">
          {saved && (
            <button className="primary" autoFocus onClick={resume}>
              继续探险（{CAVES[saved.cave].name} 第 {saved.layer} 层，{saved.steps} 步）
            </button>
          )}
          {saved && !confirming ? (
            <button onClick={() => setConfirming(true)}>新的探险</button>
          ) : (
            <button className={saved ? "danger" : "primary"} autoFocus={!saved} onClick={() => toPrep()}>
              {saved ? "出发后会放弃当前探险，确定？" : "新的探险"}
            </button>
          )}
          <button className="story-entry" disabled={issue === "newer"} onClick={toStory}>
            {trip ? `继续故事（${CHAPTERS[trip.story!.chapter].name} 第 ${trip.layer} 层，${trip.steps} 步）` : story.scenes.length ? "故事模式（回到火塘）" : "故事模式"}
          </button>
          <div className="row split">
            <button onClick={() => setOpen("codex")}>图鉴</button>
            <button onClick={() => setOpen("help")}>怎么玩</button>
            <button onClick={() => setOpen("sound")}>声音</button>
          </div>
        </div>
        <p className="dim">
          {profile.runs
            ? `探险 ${profile.runs} 次，生还 ${profile.escapes} 次，带回遗物 ${profile.relics} 件，最高 ${profile.best} 分`
            : "还没有探险记录"}
        </p>
        <EmberBar progress={progress} />
      </div>
      {open === "codex" && <Codex onClose={close} />}
      {open === "help" && (
        <Dialog title="怎么玩" onClose={close}>
          <HelpText />
        </Dialog>
      )}
      {open === "sound" && <SoundPanel onClose={close} />}
    </main>
  );
}
