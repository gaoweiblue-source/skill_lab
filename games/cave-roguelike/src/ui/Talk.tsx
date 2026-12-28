import { useEffect, useState } from "react";
import { linesOf, SCENES, SPEAKERS, type Line, type Option, type SceneId } from "../data/scenes";
import type { SpotId } from "../data/story";
import { PORTRAITS } from "../render/story-art";
import { spriteUrl } from "../render/sprite-url";

/** 底部的对话框。点哪里都是继续，随时能跳过；有选择的地方，跳过会停下来等玩家选。chosen：重看时直接放当时选的那一段。choices 和 done：从前的选择和到过的地方，有些话跟着它们变。 */
export function Talk({ id, chosen, choices, done, onDone }: { id: SceneId; chosen?: string; choices: Partial<Record<SceneId, string>>; done: readonly SpotId[]; onDone: (picked?: string) => void }) {
  const { choice } = SCENES[id];
  const opening = linesOf(id, choices, done);
  const [picked, setPicked] = useState<Option | undefined>(() => choice?.options.find((o) => o.id === chosen));
  const [page, setPage] = useState(0);
  const lines: readonly Line[] = picked ? [...opening, ...picked.lines, ...choice!.coda] : opening;
  const [who, text] = lines[page];
  const last = page + 1 >= lines.length;
  const asking = last && !!choice && !picked;
  const next = () => (asking ? undefined : last ? onDone(picked?.id) : setPage(page + 1));
  const skip = () => (choice && !picked ? setPage(lines.length - 1) : onDone(picked?.id));
  const pick = (o: Option) => {
    setPicked(o);
    setPage(page + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Escape") skip();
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
          {asking && <p className="hot">{choice.ask}</p>}
        </div>
        <div className="row end">
          <span className="dim">
            {page + 1}/{lines.length}
          </span>
          {asking ? (
            choice.options.map((o) => (
              <button key={o.id} onClick={() => pick(o)}>
                {o.label}
              </button>
            ))
          ) : (
            <>
              <button onClick={skip}>跳过</button>
              <button className="primary" key={page} autoFocus onClick={next}>
                {last ? "好" : "继续"}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
