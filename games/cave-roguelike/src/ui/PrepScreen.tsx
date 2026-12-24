import { bagSlots, bagWeight, canPack, withItem } from "../core/bag";
import { estimateRange } from "../core/estimate";
import { isUnlocked, lockOf } from "../core/meta";
import { STATS } from "../core/types";
import { BALANCE } from "../data/balance";
import type { CodexId } from "../data/codex";
import { CAVE_IDS, CAVES, LAYERS, layerTemp, TYPICAL_STEPS } from "../data/caves";
import { emptyBag, ITEM_IDS, ITEMS, STANDARD_PACK, type ItemId } from "../data/items";
import { Picture } from "./Codex";
import { EmberBar } from "./Embers";
import { STAT_NAMES } from "./messages";
import { BagGrid, ItemIcon, Meter, StatIcon } from "./parts";
import { seedNote } from "./seed";
import { useGame } from "./store";

const PACKABLE = ITEM_IDS.filter((id) => ITEMS[id].packMax > 0);

export function PrepScreen() {
  const { cave, pack, saved, seedText, progress, profile, guide, setCave, setPack, setSeedText, start, toTitle } = useGame();
  const range = estimateRange(cave, pack);
  const open = PACKABLE.filter((id) => isUnlocked(progress, id));
  const locked = PACKABLE.filter((id) => !isUnlocked(progress, id));
  const note = seedNote(seedText, progress);
  const change = (item: ItemId, delta: number) => {
    const next = withItem(pack, item, delta);
    if (canPack(next)) setPack(next);
  };
  return (
    <main className="screen prep">
      <section className="panel col-cave">
        <h2>目的地</h2>
        {CAVE_IDS.map((id) => {
          const shut = !isUnlocked(progress, id);
          return (
            <button key={id} className={`cave ${id}${id === cave ? " on" : ""}`} aria-pressed={id === cave} disabled={shut} onClick={() => setCave(id)}>
              <b>{CAVES[id].name}</b>
              <span>{shut ? `还差 ${lockOf(id)!.at - progress.embers} 点余火` : `${layerTemp(id, 1)}°C 到 ${layerTemp(id, LAYERS)}°C`}</span>
            </button>
          );
        })}
        <p className="dim">{CAVES[cave].desc}</p>
        <h2>预计能走</h2>
        <ul className="range">
          {STATS.map((k) => (
            <li key={k} className={range[k] < TYPICAL_STEPS ? "bad" : ""}>
              <StatIcon stat={k} />
              <span>{STAT_NAMES[k]}</span>
              <b>{range[k]} 步</b>
            </li>
          ))}
        </ul>
        <p className="dim">来回一趟约 {TYPICAL_STEPS} 步。力量和精神不够的部分要靠扎营补。</p>
      </section>

      <section className="panel col-store">
        <div className="store-head">
          <h2>仓库</h2>
          {locked.map((id) => (
            <Picture key={id} id={id as CodexId} known={false} />
          ))}
          {locked.length > 0 && <EmberBar progress={progress} />}
        </div>
        <ul className="store">
          {open.map((id) => (
            <li key={id}>
              <ItemIcon item={id} big />
              <div>
                <b>
                  {ITEMS[id].name} <em>{ITEMS[id].weight}kg</em>
                </b>
                <small>{ITEMS[id].desc}</small>
              </div>
              <button aria-label={`少带${ITEMS[id].name}`} disabled={!pack[id]} onClick={() => change(id, -1)}>
                −
              </button>
              <output>{pack[id]}</output>
              <button aria-label={`多带${ITEMS[id].name}`} disabled={!canPack(withItem(pack, id, 1))} onClick={() => change(id, 1)}>
                +
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel col-bag">
        <h2>背包</h2>
        <BagGrid bag={pack} onSelect={(id) => change(id, -1)} />
        <Meter label="负重" value={bagWeight(pack)} max={BALANCE.maxWeight} unit="kg" />
        <Meter label="格子" value={bagSlots(pack)} max={BALANCE.maxSlots} unit="格" />
        {!guide.off && !profile.runs ? (
          <p className="tip-line">第一次探险？标准包够用，直接进洞吧。</p>
        ) : (
          <p className="dim">点格子可放回。遗物重 {ITEMS.relic.weight} kg，占 1 格，记得留余地。</p>
        )}
        <div className="row">
          <button onClick={() => setPack(STANDARD_PACK)}>标准包</button>
          <button onClick={() => setPack(emptyBag())}>清空</button>
        </div>
        <label className="seed">
          <span>种子</span>
          <input
            type="text"
            value={seedText}
            placeholder="随机"
            maxLength={24}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={note.bad}
            aria-describedby="seed-note"
            onChange={(e) => setSeedText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && !note.bad && start()}
          />
        </label>
        <p id="seed-note" className={note.bad ? "bad" : "dim"} role={note.bad ? "alert" : undefined}>
          {note.text}
        </p>
        <div className="go">
          {saved && <p className="bad">进洞会放弃还没走完的那次探险。</p>}
          <div className="row end">
            <button onClick={toTitle}>返回</button>
            <button className="primary" disabled={note.bad} onClick={start}>
              进洞
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
