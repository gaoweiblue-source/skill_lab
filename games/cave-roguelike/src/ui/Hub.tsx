import { useEffect, useMemo, useRef, useState } from "react";
import { makeFloor } from "../core/floors";
import { currentChapter, hasSplitter, pointsLeft, type Story } from "../core/journey";
import type { ItemId } from "../data/items";
import { kindOf } from "../data/recipes";
import { CHAPTER_IDS, CHAPTERS, SPOTS, type ChapterId, type SpotId } from "../data/story";
import { SCENE_IDS, SCENES, TANG, TO_BE_CONTINUED } from "../data/scenes";
import { ATTR_IDS, ATTR_MAX, ATTRS } from "../data/story-rules";
import { Screen } from "../render/renderer";
import { TitleScene } from "../render/title";
import { Craft } from "./Craft";
import { HubEquip } from "./HubEquip";
import { listItems } from "./messages";
import { Dialog } from "./parts";
import { useGame } from "./store";
import { useStory } from "./story";
import { Talk } from "./Talk";
import { Workshop } from "./Workshop";

type Open = "attrs" | "craft" | "gear" | "journal" | "split" | "restart" | null;

/** 阿棠此刻想说的一句。 */
function greeting(s: Story): string {
  if (s.lost) return `包掉在${CHAPTERS[s.lost.chapter].name}第 ${s.lost.layer} 层了，里面有${listItems(s.lost.items)}。能捡就捡，人比包要紧。`;
  if (pointsLeft(s)) return TANG.points;
  if (s.cleared.length === CHAPTER_IDS.length) return TANG.end[s.choices["hot-done"] ?? ""] ?? TANG.rest;
  if (s.trips === 0) return TANG.first;
  return CHAPTERS[CHAPTER_IDS.find((id) => !s.cleared.includes(id))!].advice;
}

export function Hub() {
  const { story, notice, scene, combine, split, endScene, restart } = useStory();
  const { toTitle, toStoryPrep } = useGame();
  const [open, setOpen] = useState<Open>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = () => setOpen(null);
  const free = pointsLeft(story);
  const luda = hasSplitter(story);
  const next = CHAPTER_IDS.find((id) => !story.cleared.includes(id));

  useEffect(() => {
    const screen = new Screen(canvas.current!, new TitleScene({ tang: true, luda }));
    return () => screen.dispose();
  }, [luda]);
  useEffect(() => {
    if (!open || scene) return;
    const onKey = (e: KeyboardEvent) => e.code === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, scene]);

  return (
    <main className="title hub">
      <canvas ref={canvas} className="world" aria-hidden />
      <div className="cover">
        <h1>火塘</h1>
        {next ? (
          <p>
            <b className="good">
              {CHAPTERS[next].name}「{CHAPTERS[next].title}」
            </b>
            <br />
            {CHAPTERS[next].aim}。
          </p>
        ) : (
          <p>{TO_BE_CONTINUED}</p>
        )}
        {notice && <p className="bad">{notice}</p>}
        {!scene && (
          <blockquote>
            <b>阿棠</b> {greeting(story)}
          </blockquote>
        )}
        <div className="stack" hidden={!!scene && !scene.replay}>
          <button className="primary" autoFocus={!scene} onClick={toStoryPrep}>
            备包进洞
          </button>
          <div className="row split">
            <button onClick={() => setOpen("craft")}>拼合台</button>
            <button onClick={() => setOpen("gear")}>装备</button>
            {luda && <button onClick={() => setOpen("split")}>鲁大</button>}
          </div>
          <div className="row split">
            <button className={free ? "on" : ""} onClick={() => setOpen("attrs")}>
              属性{free ? `（剩 ${free} 点）` : ""}
            </button>
            <button onClick={() => setOpen("journal")}>手记</button>
          </div>
          <div className="row split">
            <button onClick={toTitle}>回到标题</button>
            <button disabled={!story.scenes.length} onClick={() => setOpen("restart")}>
              从头再来
            </button>
          </div>
        </div>
      </div>
      {open === "attrs" && <AttrPanel onClose={close} />}
      {open === "journal" && <Journal onClose={close} />}
      {open === "craft" && (
        <Craft
          count={(id: ItemId) => (kindOf(id) === "supply" ? Infinity : (story.stash[id] ?? 0))}
          known={story.recipes}
          blocked={() => null}
          onCombine={combine}
          onClose={close}
        />
      )}
      {open === "gear" && <HubEquip onClose={close} />}
      {open === "split" && <Workshop stash={story.stash} worn={story.worn} onSplit={split} onClose={close} />}
      {open === "restart" && (
        <Dialog title="从头再来" onClose={close}>
          <p>会清空故事的全部进度：属性、配方、仓库和地图。肉鸽探险的记录不受影响。</p>
          <div className="row end">
            <button autoFocus onClick={close}>
              算了
            </button>
            <button className="danger" onClick={() => (close(), restart())}>
              清空，从头开始
            </button>
          </div>
        </Dialog>
      )}
      {scene && <Talk key={scene.id} id={scene.id} choices={story.choices} chosen={scene.replay ? story.choices[scene.id] : undefined} onDone={endScene} />}
    </main>
  );
}

function AttrPanel({ onClose }: { onClose: () => void }) {
  const { story, allot } = useStory();
  const free = pointsLeft(story);
  const tip = CHAPTERS[currentChapter(story)].attrTip;
  return (
    <Dialog title="属性" onClose={onClose}>
      <p>
        {free ? <b className="good">还有 {free} 点可以分配。</b> : story.points ? "点数都分完了。" : "带回序章的手记，就能得到第一点。"}
        <span className="dim">主线和支线的目标各得 1 点，随时能重新分。</span>
      </p>
      {tip && <p className="dim">{tip}</p>}
      <ul className="attrs">
        {ATTR_IDS.map((id) => {
          const { name, about, effect } = ATTRS[id];
          const level = story.attrs[id];
          return (
            <li key={id}>
              <div>
                <b>{name}</b> <span className="dim">{about}</span>
                <span className="pips" aria-label={`${level} 级，最高 ${ATTR_MAX} 级`}>
                  {Array.from({ length: ATTR_MAX }, (_, i) => (
                    <i key={i} className={i < level ? "on" : ""} />
                  ))}
                </span>
                <small className={level ? "" : "dim"}>{level ? `现在：${effect(level)}` : `1 级：${effect(1)}`}</small>
                {level > 0 && level < ATTR_MAX && <small className="dim">下一级：{effect(level + 1)}</small>}
              </div>
              <button aria-label={`减一点${name}`} disabled={!level} onClick={() => allot(id, -1)}>
                −
              </button>
              <output>{level}</output>
              <button aria-label={`加一点${name}`} disabled={!free || level >= ATTR_MAX} onClick={() => allot(id, 1)}>
                +
              </button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

/** 走到过、但现在还过不去的地方。 */
function pending(story: Story): { chapter: ChapterId; layer: number; id: SpotId }[] {
  return CHAPTER_IDS.flatMap((chapter) =>
    (story.maps[chapter] ?? []).flatMap((map, i) => {
      if (!map) return [];
      const { seed, layers } = CHAPTERS[chapter];
      const floor = makeFloor({ seed, cave: layers[i].cave, story: { chapter, attrs: story.attrs, taken: {}, recipes: [], done: [], maps: story.maps[chapter]!, lost: null, worn: {} } }, i + 1);
      return floor.spots!.filter((o) => SPOTS[o.id].needs && !story.done.includes(o.id) && floor.seen[o.pos]).map((o) => ({ chapter, layer: i + 1, id: o.id }));
    }),
  );
}

function Journal({ onClose }: { onClose: () => void }) {
  const { story, play } = useStory();
  const [read, setRead] = useState<SpotId | null>(null);
  const waiting = useMemo(() => pending(story), [story]);
  const found = story.done.filter((id) => !SPOTS[id].needs);
  return (
    <Dialog title="手记" onClose={onClose} wide>
      <div className="journal">
        <section>
          <h3>说过的话</h3>
          <div className="stack">
            {SCENE_IDS.filter((id) => story.scenes.includes(id)).map((id) => (
              <button key={id} onClick={() => play(id)}>
                {SCENES[id].title}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>洞里的见闻</h3>
          <div className="stack">
            {found.map((id) => (
              <button key={id} className={read === id ? "on" : ""} aria-pressed={read === id} onClick={() => setRead(id)}>
                {SPOTS[id].name}
              </button>
            ))}
            {!found.length && <p className="dim">还什么都没记。</p>}
          </div>
        </section>
      </div>
      {read && (
        <div className="quote">
          {SPOTS[read].pages.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
      {waiting.map(({ chapter, layer, id }) => (
        <p key={id} className="hot">
          还没解决：{CHAPTERS[chapter].name}第 {layer} 层，{SPOTS[id].name}
        </p>
      ))}
      <p className="dim">
        进洞 {story.trips} 次，倒下 {story.falls} 次。
        {Object.keys(story.stash).length > 0 && `仓库里有${listItems(story.stash)}。`}
      </p>
    </Dialog>
  );
}

