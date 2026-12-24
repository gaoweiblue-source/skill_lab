import { useEffect, useState } from "react";
import { SPEAKERS, type Line } from "../data/story";
import { PORTRAITS } from "../render/story-art";
import { spriteUrl } from "../render/sprite-url";

/** 底部的对话框。点哪里都是继续，随时能跳过。 */
export function Talk({ lines, onDone }: { lines: readonly Line[]; onDone: () => void }) {
  const [page, setPage] = useState(0);
  const [who, text] = lines[page];
  const next = () => (page + 1 < lines.length ? setPage(page + 1) : onDone());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Escape") onDone();
      else if (e.code === "KeyE") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="talk-shade" onClick={next}>
      <section className="panel talk" role="dialog" aria-label="对话" onClick={(e) => e.stopPropagation()}>
        {who !== "narrator" && <img src={spriteUrl(PORTRAITS[who])} alt="" draggable={false} />}
        <div className="words" aria-live="polite" onClick={next}>
          {SPEAKERS[who] && <b>{SPEAKERS[who]}</b>}
          <p>{text}</p>
        </div>
        <div className="row end">
          <span className="dim">
            {page + 1}/{lines.length}
          </span>
          <button onClick={onDone}>跳过</button>
          <button className="primary" key={page} autoFocus onClick={next}>
            {page + 1 < lines.length ? "继续" : "好"}
          </button>
        </div>
      </section>
    </div>
  );
}
