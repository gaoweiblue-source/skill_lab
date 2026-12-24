import { useEffect, useState } from "react";
import { withItem } from "../core/bag";
import { fitsIn } from "../core/equip";
import { canCamp, floorOf, nearFire } from "../core/game";
import { canPass, endingLacks, pagesOf, spotHere, toolFor } from "../core/spots";
import { STATS, type GameState } from "../core/types";
import { ITEMS } from "../data/items";
import { CHAPTER_IDS, CHAPTERS, ENDING_IDS, ENDINGS, SPOTS, type EndingId, type SpotId } from "../data/story";
import { recipeText } from "../core/craft";
import { RECIPES } from "../data/recipes";
import { Craft } from "./Craft";
import { useLayout } from "./layout";
import { FALL_TEXT, STAT_NAMES } from "./messages";
import { Dialog, ItemIcon } from "./parts";
import { useGame } from "./store";
import { useStory } from "./story";
import { spriteUrl } from "../render/sprite-url";
import { PANEL_ART, SPOT_ART } from "../render/story-art";

export function CavePanel({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const clear = canCamp(run);
  return (
    <Craft
      count={(id) => run.bag[id]}
      known={run.story!.recipes}
      note={clear ? undefined : "这里摆不开，换一块空地再拼。"}
      blocked={(r) =>
        !clear
          ? "这里摆不开，换一块空地再拼。"
          : r.hot && !nearFire(floorOf(run), run.pos)
            ? "这个要用火。先扎营生火，再在火边拼。"
            : fitsIn(run, withItem(withItem(withItem(run.bag, r.a, -1), r.b, -1), r.id, 1))
              ? null
              : "背包装不下，先丢点东西。"
      }
      onCombine={(a, b) => act({ type: "combine", a, b })}
      onClose={close}
    />
  );
}

/** 例如"第一章第 2 层"。 */
function whereIs(id: SpotId): string {
  for (const c of CHAPTER_IDS) {
    const layer = CHAPTERS[c].layers.findIndex((l) => l.spots.some((o) => o.id === id));
    if (layer >= 0) return `${CHAPTERS[c].name}第 ${layer + 1} 层`;
  }
  return "";
}

export function SpotPanel({ run, close }: { run: GameState; close: () => void }) {
  const { act, setPanel } = useGame();
  const touch = useLayout((s) => s.touch);
  const [page, setPage] = useState(0);
  const spot = spotHere(run);
  const def = spot && SPOTS[spot.id];
  const pages = def ? pagesOf(run, def) : [];
  const last = page >= pages.length - 1;
  const choosing = last && !!def?.endings;
  const usable = !!def && canPass(run, def);
  const strong = !def?.effort || run.stats.strength > def.effort;
  const take = () => {
    act({ type: "visit" });
    close();
  };
  // 选完接着看同一处的下一件事。
  const end = (pick: EndingId) => {
    act({ type: "visit", pick });
    setPage(0);
  };
  const go = () => (choosing ? undefined : last ? (usable && strong ? take() : close()) : setPage(page + 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyE" || e.repeat) return;
      e.preventDefault();
      go();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!spot || !def) return null;
  const tool = toolFor(run, def);
  const recipe = def.needs && RECIPES.find((r) => def.needs!.includes(r.id) && run.story!.recipes.includes(r.id));
  const cost = [def.effort && `力量 -${def.effort}`, def.spends && tool && `用掉 1 个${ITEMS[tool].name}`].filter(Boolean).join("，");
  return (
    <Dialog title={def.name} onClose={close}>
      <div className="spot">
        <img src={spriteUrl(PANEL_ART[spot.id] ?? SPOT_ART[spot.id])} alt="" draggable={false} />
        <p aria-live="polite">{pages[page]}</p>
      </div>
      {last && !usable && <p className="hot">{recipe ? `得有${ITEMS[recipe.id].name}才过得去：${recipeText(recipe)}。退到旁边的空地上就能拼。` : def.lack}</p>}
      {last && usable && cost && <p className={strong ? "dim" : "bad"}>{strong ? `${cost}。` : `要花${cost}，你现在撑不住，先歇一歇。`}</p>}
      {last && def.teaches && !run.story!.recipes.includes(def.teaches) && (
        <p className="dim">
          记下就学会拼{ITEMS[def.teaches].name}。{touch ? "点“背包”，再打开拼合台。" : "按 R 打开拼合台。"}
        </p>
      )}
      {choosing && (
        <div className="stack">
          {ENDING_IDS.map((id) => {
            const lacks = endingLacks(run, id);
            return (
              <button key={id} className="option ends" disabled={lacks.length > 0} onClick={() => end(id)}>
                <b>{ENDINGS[id].name}</b>
                <span>{lacks.length ? `还不会。得先带回${lacks.map((o) => `${ITEMS[SPOTS[o].gives!].name}（${whereIs(o)}）`).join("、")}。` : ENDINGS[id].about}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="row end">
        {pages.length > 1 && (
          <span className="dim">
            {page + 1}/{pages.length}
          </span>
        )}
        {last && !usable && (
          <button onClick={() => setPanel("craft")}>打开拼合台</button>
        )}
        {last && usable && strong && <button onClick={close}>{choosing ? "再想想" : "先不动"}</button>}
        {!choosing && (
          <button className="primary" key={`${spot.id}${page}`} autoFocus onClick={go}>
            {!last ? "继续" : !usable || !strong ? "先回去" : (def.act?.replace("{tool}", tool ? ITEMS[tool].name : "") ?? "记下")}
          </button>
        )}
      </div>
    </Dialog>
  );
}

export function StoryLeave({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const { chapter } = run.story!;
  const done = run.story!.done.includes(CHAPTERS[chapter].goal);
  return (
    <Dialog title="回火塘" onClose={close}>
      <p>{done ? "这就回去吗？" : `还没找到${ITEMS[CHAPTERS[chapter].item].name}。`}现在回去也行，捡到的东西都能带走，画过的地图也会留着。</p>
      <div className="row end">
        <button autoFocus onClick={close}>
          再找找
        </button>
        <button className="primary" onClick={() => act({ type: "interact" })}>
          回火塘
        </button>
      </div>
    </Dialog>
  );
}

function Items({ items }: { items: Partial<GameState["bag"]> }) {
  const list = Object.entries(items) as [keyof typeof ITEMS, number][];
  if (!list.length) return <>没有</>;
  return (
    <>
      {list.map(([id, n]) => (
        <span key={id} className="loot" title={ITEMS[id].name}>
          <ItemIcon item={id} /> {ITEMS[id].name} ×{n}
        </span>
      ))}
    </>
  );
}

export function TripEnd({ run }: { run: GameState }) {
  const report = useStory((s) => s.report);
  const { toHub } = useGame();
  if (!report) return null;
  const { chapter } = run.story!;
  const { name, title } = CHAPTERS[chapter];
  const home = run.status === "escaped";
  const dropped = Object.keys(report.dropped).length > 0;
  return (
    <div className="shade end-shade">
      <section className={`panel dialog ending ${home ? "won" : "lost"}`} role="dialog" aria-label="结算">
        <h1>{report.ending ? `结局：${ENDINGS[report.ending].name}` : report.cleared ? `${name}「${title}」完` : home ? "平安回来" : "倒下了"}</h1>
        {home ? <p>{report.ending ? "老岑靠着你，一起走出洞口。火塘边有个人站了起来。" : report.cleared ? "你走出洞口，火塘的光还亮着。" : report.sides.length ? "你走出洞口，手里多了一样要紧的东西。" : "这趟没拿到要找的东西，但人回来了，路也记下了。"}</p> : run.causes.map((c) => <p key={c} className="bad">{FALL_TEXT[c]}</p>)}
        {!home && <p>醒来时已经在火塘边。阿棠把你背了回来，她没说背了多久。</p>}
        {!home && run.story!.ending && <p className="dim">火心还在底下烧着，老岑也还守在那儿。下次重新选。</p>}
        <dl className="tally">
          <dt>{home ? "带回" : "留住"}</dt>
          <dd>
            <Items items={report.gained} />
          </dd>
          {dropped && (
            <>
              <dt>掉在第 {report.layer} 层</dt>
              <dd>
                <Items items={report.dropped} />
              </dd>
            </>
          )}
          <dt>行程</dt>
          <dd>
            {name}，最深第 {run.floors.length} 层，{run.steps} 步，扎营 {run.camps} 次
          </dd>
          {home && (
            <>
              <dt>剩余</dt>
              <dd>{STATS.map((k) => `${STAT_NAMES[k]} ${Math.ceil(run.stats[k])}`).join("　")}</dd>
            </>
          )}
        </dl>
        {dropped && <p className="dim">下次走到倒下的地方，就能把包捡回来。{report.buried && "更早掉的那个包找不到了。"}</p>}
        {!home && !dropped && <p className="dim">装备、配方和地图都还在，没丢什么要紧的。</p>}
        {report.points > 0 && (
          <p className="unlock">
            <b>得到 {report.points} 点属性</b> {[...(report.cleared ? [`${name}主线`] : []), ...report.sides.map((id) => ITEMS[SPOTS[id].gives!].name)].join("、")}
          </p>
        )}
        <div className="row end">
          <button className="primary" autoFocus onClick={toHub}>
            回火塘
          </button>
        </div>
      </section>
    </div>
  );
}
