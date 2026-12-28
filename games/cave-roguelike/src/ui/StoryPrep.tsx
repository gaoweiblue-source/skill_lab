import { useState } from "react";
import { bagSlots, bagWeight, capacity, carried, withItem, wornCount } from "../core/bag";
import { trimWorn } from "../core/equip";
import { estimateFor } from "../core/estimate";
import { isOpen, repack, supplyOf, trimPack } from "../core/journey";
import { HANDS } from "../data/equipment";
import { rulesFor } from "../core/rules";
import { STATS } from "../core/types";
import { ALL_ITEM_IDS, emptyBag, ITEMS, STANDARD_PACK, type ItemId } from "../data/items";
import { kindOf, type Kind } from "../data/recipes";
import { CHAPTER_IDS, CHAPTERS, endsIn } from "../data/story";
import { Wearing } from "./Equip";
import { HubEquip } from "./HubEquip";
import { listItems, STAT_NAMES } from "./messages";
import { BagGrid, describeItem, ItemIcon, Meter, StatIcon } from "./parts";
import { useGame } from "./store";
import { useStory } from "./story";

/** 仓库里先列要带的，素材放最后。 */
const SHELVES: readonly Kind[] = ["supply", "gear", "made", "raw"];

export function StoryPrep() {
  const { story, chapter, pack, setChapter, setPack } = useStory();
  const { startTrip, toHub } = useGame();
  const { layers, aim, advice, steps } = CHAPTERS[chapter];
  const [gear, setGear] = useState(false);
  const worn = trimWorn(story.worn, pack);
  const range = estimateFor(layers, pack, rulesFor(story.attrs, pack, worn), worn);
  const goods = SHELVES.flatMap((kind) => ALL_ITEM_IDS.filter((id) => kindOf(id) === kind && supplyOf(story, id) > 0));
  const lost = story.lost?.chapter === chapter ? story.lost : null;
  const standard = trimPack(story, STANDARD_PACK);
  const change = (item: ItemId, delta: number) => setPack(withItem(pack, item, delta));
  const takes = (next: typeof pack) => !!repack({ ...story, pack }, pack, next);
  const all = layers.flatMap((l) => [l.temp, l.tempTo ?? l.temp]);
  const temps = [...new Set([Math.min(...all), Math.max(...all)])].join(" 到 ");
  return (
    <main className="screen prep story-prep">
      <section className="panel col-cave">
        <h2>去哪一章</h2>
        {CHAPTER_IDS.map((id) => {
          const open = isOpen(story, id);
          return (
            <button key={id} className={`cave ${CHAPTERS[id].cave}${id === chapter ? " on" : ""}`} aria-pressed={id === chapter} disabled={!open} onClick={() => setChapter(id)}>
              <b>
                {CHAPTERS[id].name}「{CHAPTERS[id].title}」
              </b>
              <span>{story.cleared.includes(id) ? "走完了" : open ? `${CHAPTERS[id].layers.length} 层` : "未开放"}</span>
            </button>
          );
        })}
        <p>{story.cleared.includes(chapter) ? (endsIn(chapter) ? "可以回到做选择之前，再走一趟，换个选法。" : "目标已经完成，可以回去捡东西。") : `${aim}。`}</p>
        <p className="dim">
          {advice}气温 {temps}°C。
        </p>
        {lost && (
          <p className="bad">
            掉的包在第 {lost.layer} 层：{listItems(lost.items)}
          </p>
        )}
        <h2>
          预计能走 <span className="dim">来回约 {steps} 步</span>
        </h2>
        <ul className="range">
          {STATS.map((k) => (
            <li key={k} className={range[k] < steps ? "bad" : ""}>
              <StatIcon stat={k} />
              <span>{STAT_NAMES[k]}</span>
              <b>{range[k]} 步</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel col-store">
        <h2>火塘的仓库</h2>
        <ul className="store">
          {goods.map((id) => (
            <li key={id}>
              <ItemIcon item={id} big />
              <div>
                <b>
                  {ITEMS[id].name} <em>{ITEMS[id].weight}kg</em>
                  {story.stash[id] ? <em>有 {story.stash[id]} 件</em> : null}
                  {wornCount(worn, id) > 0 && <em className="good">{worn.hook === id ? "挂着" : HANDS.some((hand) => worn[hand] === id) ? "拿着" : "穿着"}</em>}
                </b>
                <small>{describeItem(id, true)}</small>
              </div>
              <button aria-label={`少带${ITEMS[id].name}`} disabled={!pack[id]} onClick={() => change(id, -1)}>
                −
              </button>
              <output>{pack[id]}</output>
              <button aria-label={`多带${ITEMS[id].name}`} disabled={!takes(withItem(pack, id, 1))} onClick={() => change(id, 1)}>
                +
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel col-bag">
        <h2>背包</h2>
        <Wearing worn={worn} onOpen={() => setGear(true)} />
        <BagGrid story bag={carried(pack, worn)} max={capacity(worn).slots} onSelect={(id) => change(id, -1)} />
        <Meter label="负重" value={bagWeight(pack, worn)} max={capacity(worn).weight} unit="kg" />
        <Meter label="格子" value={bagSlots(pack, worn)} max={capacity(worn).slots} unit="格" />
        <p className="dim">点格子可放回。留一两格，路上捡的东西能拼成新的。</p>
        <div className="row">
          <button disabled={!takes(standard)} onClick={() => setPack(standard)}>
            标准包
          </button>
          <button onClick={() => setPack(emptyBag())}>清空</button>
        </div>
        <div className="go">
          <div className="row end">
            <button onClick={toHub}>返回</button>
            <button className="primary" autoFocus onClick={startTrip}>
              进洞
            </button>
          </div>
        </div>
      </section>
      {gear && <HubEquip onClose={() => setGear(false)} />}
    </main>
  );
}
