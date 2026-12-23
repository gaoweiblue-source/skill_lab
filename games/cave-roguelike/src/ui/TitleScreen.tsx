import { useState } from "react";
import { CAVES } from "../data/caves";
import { HERO_ART, FIRE_ART, spriteUrl } from "../render/sprites";
import { HelpText } from "./HelpText";
import { useGame } from "./store";

export function TitleScreen() {
  const { saved, profile, notice, resume, toPrep } = useGame();
  const [confirming, setConfirming] = useState(false);
  return (
    <main className="screen title">
      <div className="hero" aria-hidden>
        <img src={spriteUrl(HERO_ART.right[0])} alt="" />
        <img src={spriteUrl(FIRE_ART[0])} alt="" />
      </div>
      <h1>深洞余火</h1>
      <p className="dim">备好背包，下到第 3 层取回遗物，再活着走出来。</p>
      {notice && <p className="bad">{notice}</p>}
      <div className="stack">
        {saved && (
          <button className="primary" autoFocus onClick={resume}>
            继续探险（{CAVES[saved.cave].name} 第 {saved.layer} 层，{saved.steps} 步）
          </button>
        )}
        {saved && !confirming ? (
          <button onClick={() => setConfirming(true)}>新的探险</button>
        ) : (
          <button className={saved ? "danger" : "primary"} autoFocus={!saved} onClick={toPrep}>
            {saved ? "出发后会放弃当前探险，确定？" : "新的探险"}
          </button>
        )}
      </div>
      <section className="panel how">
        <HelpText />
      </section>
      <p className="dim">
        {profile.runs
          ? `探险 ${profile.runs} 次，生还 ${profile.escapes} 次，带回遗物 ${profile.relics} 件，最高 ${profile.best} 分`
          : "还没有探险记录"}
      </p>
    </main>
  );
}
