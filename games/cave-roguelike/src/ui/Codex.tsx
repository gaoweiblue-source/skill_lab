import { useState } from "react";
import { isKnown, isUnlocked, lockOf } from "../core/meta";
import { BEASTS, HAZARDS } from "../data/dangers";
import { CODEX, SECTION_NAMES, type CodexEntry, type CodexId, type CodexSection } from "../data/codex";
import { ITEMS, type ItemId } from "../data/items";
import { SITES } from "../data/sites";
import { codexPicture } from "../render/codex-art";
import { Dialog } from "./parts";
import { useGame } from "./store";

const nameOf = (id: CodexId): string => ({ ...ITEMS, ...BEASTS, ...HAZARDS, ...SITES })[id].name;
/** 每张图大小不一，都按界面单位整数倍放大。 */
export function Picture({ id, known, zoom = 1 }: { id: CodexId; known: boolean; zoom?: number }) {
  const { url, w, h } = codexPicture(id, known);
  return <img src={url} style={{ width: `calc(${w * zoom} * var(--u))`, height: `calc(${h * zoom} * var(--u))` }} alt="" draggable={false} />;
}

const SECTIONS = Object.keys(SECTION_NAMES) as CodexSection[];

export function Codex({ onClose }: { onClose: () => void }) {
  const progress = useGame((s) => s.progress);
  const [picked, setPicked] = useState<CodexEntry | null>(null);
  const known = (e: CodexEntry) => isKnown(progress, e.id);
  const clueOf = ({ id, clue }: CodexEntry) => {
    const lock = lockOf(id as ItemId);
    return lock && !isUnlocked(progress, id as ItemId) ? `再攒 ${lock.at - progress.embers} 点余火，就能在仓库里见到它。` : clue;
  };
  return (
    <Dialog title={`图鉴 ${CODEX.filter(known).length}/${CODEX.length}`} onClose={onClose} wide>
      <div className="codex">
        {SECTIONS.map((section) => (
          <section key={section} className={section}>
            <h3>{SECTION_NAMES[section]}</h3>
            <div>
              {CODEX.filter((e) => e.section === section).map((e) => (
                <button
                  key={e.id}
                  className={`cell${known(e) ? "" : " unknown"}${picked === e ? " on" : ""}`}
                  aria-label={known(e) ? nameOf(e.id) : `${SECTION_NAMES[section]}，还没见过`}
                  aria-pressed={picked === e}
                  onClick={() => setPicked(e)}
                >
                  <Picture id={e.id} known={known(e)} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="detail entry" aria-live="polite">
        {picked ? (
          <>
            <Picture id={picked.id} known={known(picked)} zoom={2} />
            <div>
              <b>{known(picked) ? nameOf(picked.id) : "？？？"}</b>
              <p className={known(picked) ? "" : "dim"}>{known(picked) ? picked.text : clueOf(picked)}</p>
            </div>
          </>
        ) : (
          <p className="dim">见过的东西会记在这里。点一格看看。</p>
        )}
      </div>
    </Dialog>
  );
}
