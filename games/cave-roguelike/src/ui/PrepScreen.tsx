import { bagSlots, bagWeight, canPack, withItem } from "../core/bag";
import { estimateRange } from "../core/estimate";
import { STATS } from "../core/types";
import { BALANCE } from "../data/balance";
import { CAVE_IDS, CAVES, LAYERS, layerTemp, TYPICAL_STEPS } from "../data/caves";
import { emptyBag, ITEM_IDS, ITEMS, STANDARD_PACK, type ItemId } from "../data/items";
import { STAT_NAMES } from "./messages";
import { BagGrid, ItemIcon, Meter, StatIcon } from "./parts";
import { useGame } from "./store";

const PACKABLE = ITEM_IDS.filter((id) => ITEMS[id].packMax > 0);

export function PrepScreen() {
  const { cave, pack, saved, setCave, setPack, start, toTitle } = useGame();
  const range = estimateRange(cave, pack);
  const change = (item: ItemId, delta: number) => {
    const next = withItem(pack, item, delta);
    if (canPack(next)) setPack(next);
  };
  return (
    <main className="screen prep">
      <section className="panel col-cave">
        <h2>目的地</h2>
        {CAVE_IDS.map((id) => (
          <button key={id} className={`cave ${id}${id === cave ? " on" : ""}`} aria-pressed={id === cave} onClick={() => setCave(id)}>
            <b>{CAVES[id].name}</b>
            <span>
              {layerTemp(id, 1)}°C 到 {layerTemp(id, LAYERS)}°C
            </span>
          </button>
        ))}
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
        <h2>仓库</h2>
        <ul className="store">
          {PACKABLE.map((id) => (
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
        <p className="dim">点格子可放回。遗物重 {ITEMS.relic.weight} kg，占 1 格，记得留余地。</p>
        <div className="row">
          <button onClick={() => setPack(STANDARD_PACK)}>标准包</button>
          <button onClick={() => setPack(emptyBag())}>清空</button>
        </div>
        {saved && <p className="bad">进洞会放弃还没走完的那次探险。</p>}
        <div className="row end">
          <button onClick={toTitle}>返回</button>
          <button className="primary" onClick={start}>
            进洞
          </button>
        </div>
      </section>
    </main>
  );
}
