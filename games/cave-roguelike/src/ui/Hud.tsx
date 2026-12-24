import { caveOf, contextOf, feltTemp, hasEmber, interactionAt, isLit, lampLit, oilLeft } from "../core/game";
import { depthOf } from "../core/floors";
import { hasLamp } from "../core/rules";
import { bagWeight } from "../core/bag";
import { canFlare } from "../core/dangers";
import { stepCost } from "../core/survival";
import { STATS, type GameState } from "../core/types";
import { BALANCE } from "../data/balance";
import { CAVES } from "../data/caves";
import { BEAST } from "../data/dangers";
import { HELD, LAMP_IDS } from "../data/equipment";
import { ITEMS, type ItemId } from "../data/items";
import { SITES } from "../data/sites";
import { CHAPTERS, SPOTS } from "../data/story";
import { dangerHint } from "./hints";
import { press, useLayout } from "./layout";
import { STAT_NAMES } from "./messages";
import { MiniMap } from "./MiniMap";
import { MovePad } from "./MovePad";
import { ItemIcon, StatIcon } from "./parts";
import { MuteButton } from "./SoundPanel";
import { hasGoal, useGame } from "./store";

function promptText(run: GameState): string | null {
  const target = interactionAt(run);
  if (!target) return null;
  switch (target.type) {
    case "pick": {
      const { name, weight } = ITEMS[target.item];
      return target.fits ? `拾取${name}（${weight} kg）` : `${name}（${weight} kg）装不下，先${press("B", "背包")}丢东西`;
    }
    case "site":
      return `查看${SITES[target.kind].name}`;
    case "spot":
      return target.id === "lost" ? `捡回${SPOTS.lost.name}` : `查看${SPOTS[target.id].name}`;
    case "fill":
      return `灌满空水袋（还能取 ${target.left} 次）`;
    case "drink":
      return `喝水（还能取 ${target.left} 次）`;
    case "down":
      return `下到第 ${run.layer + 1} 层`;
    case "up":
      return `回到第 ${run.layer - 1} 层`;
    case "exit":
      return "离开洞穴";
  }
}

const QUICK: { key: string; item: ItemId; label: string }[] = [
  { key: "1", item: "ration", label: "吃口粮" },
  { key: "2", item: "water", label: "喝水" },
  { key: "3", item: "herb", label: "用草药" },
];
/** 后来解锁的，带了才占快捷栏的位置。 */
const EXTRA: typeof QUICK = [
  { key: "4", item: "tea", label: "喝苦茶" },
  { key: "5", item: "jerky", label: "吃肉干" },
  { key: "6", item: "salve", label: "抹药膏" },
  { key: "7", item: "soup", label: "喝热菌汤" },
  { key: "8", item: "stew", label: "吃炖锅" },
  { key: "9", item: "coldWater", label: "喝冰镇水" },
  { key: "0", item: "clearTea", label: "喝清心茶" },
  { key: "T", item: "smoke", label: "点熏包" },
  { key: "G", item: "incense", label: "点安魂香" },
];

/** 快捷栏上画手里那盏灯。 */
function lampOf(run: GameState): ItemId {
  const worn = run.story?.worn;
  const held = worn && HELD.map((slot) => worn[slot]).find((id) => id && LAMP_IDS.includes(id));
  return held ?? (run.bag.everLamp ? "everLamp" : run.bag.minerLamp ? "minerLamp" : "lamp");
}

function Stats({ run }: { run: GameState }) {
  const cost = stepCost(contextOf(run));
  return (
    <section className="panel stats" aria-label="四要素">
      {STATS.map((k) => (
        <div key={k} className={`stat ${k}${run.stats[k] < BALANCE.warnBelow ? " low" : ""}`}>
          <StatIcon stat={k} />
          <span>{STAT_NAMES[k]}</span>
          <div className="track">
            <i style={{ width: `${run.stats[k]}%` }} />
          </div>
          <b data-stat={k}>{Math.ceil(run.stats[k])}</b>
          <small>-{cost[k].toFixed(1)}</small>
        </div>
      ))}
    </section>
  );
}

const placeOf = (run: GameState): string => (run.story ? CHAPTERS[run.story.chapter].name : CAVES[caveOf(run)].name);

function Temp({ run }: { run: GameState }) {
  const temp = Math.round(feltTemp(run));
  const mood = temp < BALANCE.coldBelow ? "cold" : temp > BALANCE.hotAbove ? "hot" : "mild";
  return (
    <span className={mood}>
      {temp}°C {{ cold: "寒冷", hot: "炎热", mild: "舒适" }[mood]}
    </span>
  );
}

const Light = ({ run }: { run: GameState }) => (
  <span className={isLit(run) ? "" : "bad"}>{lampLit(run) ? (hasEmber(run) ? "灯里有火种" : `灯油 ${oilLeft(run)}`) : isLit(run) ? "篝火照明" : "没有光"}</span>
);

function Tip() {
  const { tip, dismissTip } = useGame();
  if (!tip) return null;
  return (
    <aside className="tip" aria-live="polite">
      <p>{tip.text}</p>
      <div>
        <button onClick={() => dismissTip(false)}>知道了</button>
        <button className="ghost" onClick={() => dismissTip(true)}>
          跳过引导
        </button>
      </div>
    </aside>
  );
}

function Log({ size }: { size: number }) {
  const { log, notice } = useGame();
  return (
    <div className="log" aria-live="polite">
      {notice && <p className="bad">{notice}</p>}
      {log.slice(-size).map((m) => (
        <p key={m.id} className={m.tone}>
          {m.text}
        </p>
      ))}
    </div>
  );
}

function WideHud({ run }: { run: GameState }) {
  const { act, interact, setPanel, walkTo, tip } = useGame();
  const prompt = promptText(run);
  const hint = dangerHint(run);
  return (
    <>
      <Stats run={run} />
      <section className="panel info">
        <div className="line">
          <b>
            {placeOf(run)} {run.layer}/{depthOf(run)}{!run.story && " 层"}
          </b>
          <Temp run={run} />
        </div>
        <MiniMap run={run} onPick={walkTo} />
        <div className="line">
          <Light run={run} />
          <span>距休息 {run.sinceRest} 步</span>
        </div>
      </section>

      <div className="say">
        <Tip />
        <Log size={tip ? 2 : 4} />
      </div>

      <div className="bottom">
        {hint && (
          <p className={hint.urgent ? "hint urgent" : "hint"} role="status">
            {hint.text}
          </p>
        )}
        {prompt && (
          <button className="prompt" onClick={interact}>
            <kbd>E</kbd> {prompt}
          </button>
        )}
        <nav className="panel quick" aria-label="快捷栏">
          {[...QUICK, ...EXTRA.filter(({ item }) => run.bag[item])].map(({ key, item, label }) => (
            <button key={key} title={`${label}：${ITEMS[item].desc}`} disabled={!run.bag[item]} onClick={() => act({ type: "use", item })}>
              <kbd>{key}</kbd>
              <ItemIcon item={item} />
              <b>{run.bag[item]}</b>
            </button>
          ))}
          <button title="开关油灯" disabled={!hasLamp(run.bag, run.story?.worn)} className={lampLit(run) ? "on" : ""} onClick={() => act({ type: "toggleLamp" })}>
            <kbd>L</kbd>
            <ItemIcon item={lampOf(run)} />
            <b>{lampLit(run) ? "开" : "关"}</b>
          </button>
          <button title={`举火吓退附近的野兽，耗 ${BEAST.flareOil} 步灯油`} disabled={!canFlare(run)} onClick={() => act({ type: "flare" })}>
            <kbd>F</kbd>
            <b>举火</b>
          </button>
          <button title="原地等一回合" onClick={() => act({ type: "wait" })}>
            <kbd>Q</kbd>
            <b>等</b>
          </button>
          <button title="扎营恢复力量和精神" onClick={() => setPanel("camp")}>
            <kbd>C</kbd>
            <ItemIcon item="tent" />
            <b>扎营</b>
          </button>
          <button title="查看背包" onClick={() => setPanel("bag")}>
            <kbd>B</kbd>
            <b>{bagWeight(run.bag, run.story?.worn)}kg</b>
          </button>
          {run.story && (
            <button title="把两样东西拼成一样" onClick={() => setPanel("craft")}>
              <kbd>R</kbd>
              <b>拼合</b>
            </button>
          )}
          <MuteButton />
          <button title="菜单" onClick={() => setPanel("menu")}>
            <kbd>Esc</kbd>
            <b>菜单</b>
          </button>
        </nav>
      </div>
    </>
  );
}

/** 触屏和窄屏：地图单独占一块，按钮排在拇指够得着的下方。 */
function CompactHud({ run }: { run: GameState }) {
  const { act, interact, setPanel, walkTo, tip } = useGame();
  const prompt = promptText(run);
  const hint = dangerHint(run);
  // 刚进洞就站在洞口，别把“离开”做得太显眼。
  const quiet = interactionAt(run)?.type === "exit" && !hasGoal(run);
  return (
    <>
      <Stats run={run} />
      <section className="panel map">
        <MiniMap run={run} onPick={walkTo} />
        <b>
          {placeOf(run)} {run.layer}/{depthOf(run)}{!run.story && " 层"}
        </b>
      </section>
      <p className="line info">
        <Temp run={run} />
        <Light run={run} />
        <span>距休息 {run.sinceRest} 步</span>
      </p>

      <div className="say">
        {hint && (
          <p className={hint.urgent ? "hint urgent" : "hint"} role="status">
            {hint.text}
          </p>
        )}
        {tip && !hint ? <Tip /> : <Log size={hint ? 1 : 3} />}
      </div>

      <MovePad />
      <nav className="acts" aria-label="操作">
        <button className={quiet ? "prompt quiet" : "prompt"} disabled={!prompt} onClick={interact}>
          {prompt ?? "脚下没有东西"}
        </button>
        {QUICK.map(({ item, label }) => (
          <button key={item} aria-label={`${label}，还有 ${run.bag[item]} 份`} disabled={!run.bag[item]} onClick={() => act({ type: "use", item })}>
            <ItemIcon item={item} />
            {ITEMS[item].name}
            <b>{run.bag[item]}</b>
          </button>
        ))}
        <button disabled={!hasLamp(run.bag, run.story?.worn)} aria-pressed={lampLit(run)} className={lampLit(run) ? "on" : ""} onClick={() => act({ type: "toggleLamp" })}>
          油灯{lampLit(run) ? "开" : "关"}
        </button>
        <button disabled={!canFlare(run)} onClick={() => act({ type: "flare" })}>
          举火
        </button>
        <button onClick={() => act({ type: "wait" })}>等一下</button>
        <button onClick={() => setPanel("camp")}>扎营</button>
        <button onClick={() => setPanel("bag")}>背包</button>
        <button onClick={() => setPanel("menu")}>菜单</button>
      </nav>
    </>
  );
}

export function Hud({ run }: { run: GameState }) {
  const layout = useLayout((s) => s.layout);
  return (
    // 按下时不夺走焦点，否则之后的空格和回车会重复触发按钮。
    <div className="hud" onMouseDown={(e) => e.preventDefault()}>
      {layout === "wide" ? <WideHud run={run} /> : <CompactHud run={run} />}
    </div>
  );
}
