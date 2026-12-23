import { contextOf, feltTemp, interactionAt, isLit, lampLit } from "../core/game";
import { bagWeight } from "../core/bag";
import { canFlare } from "../core/dangers";
import { stepCost } from "../core/survival";
import { STATS, type GameState } from "../core/types";
import { BALANCE } from "../data/balance";
import { CAVES, LAYERS } from "../data/caves";
import { ITEMS, type ItemId } from "../data/items";
import { SITES } from "../data/sites";
import { dangerHint } from "./hints";
import { STAT_NAMES } from "./messages";
import { MiniMap } from "./MiniMap";
import { ItemIcon, StatIcon } from "./parts";
import { MuteButton } from "./SoundPanel";
import { useGame } from "./store";

function promptText(run: GameState): string | null {
  const target = interactionAt(run);
  if (!target) return null;
  switch (target.type) {
    case "pick": {
      const { name, weight } = ITEMS[target.item];
      return target.fits ? `拾取${name}（${weight} kg）` : `${name}（${weight} kg）装不下，先按 B 丢东西`;
    }
    case "site":
      return `查看${SITES[target.kind].name}`;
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

export function Hud({ run }: { run: GameState }) {
  const { act, interact, setPanel, walkTo, log, notice } = useGame();
  const cost = stepCost(contextOf(run));
  const temp = Math.round(feltTemp(run));
  const mood = temp < BALANCE.coldBelow ? "cold" : temp > BALANCE.hotAbove ? "hot" : "mild";
  const prompt = promptText(run);
  const hint = dangerHint(run);
  const oil = run.lampFuel + run.bag.oil * BALANCE.oilSteps;
  return (
    // 按下时不夺走焦点，否则之后的空格和回车会重复触发按钮。
    <div className="hud" onMouseDown={(e) => e.preventDefault()}>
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

      <section className="panel info">
        <div className="line">
          <b>
            {CAVES[run.cave].name} {run.layer}/{LAYERS} 层
          </b>
          <span className={mood}>
            {temp}°C {{ cold: "寒冷", hot: "炎热", mild: "舒适" }[mood]}
          </span>
        </div>
        <MiniMap run={run} onPick={walkTo} />
        <div className="line">
          <span className={isLit(run) ? "" : "bad"}>{lampLit(run) ? `灯油 ${oil}` : isLit(run) ? "篝火照明" : "没有光"}</span>
          <span>距休息 {run.sinceRest} 步</span>
        </div>
      </section>

      <div className="log" aria-live="polite">
        {notice && <p className="bad">{notice}</p>}
        {log.map((m) => (
          <p key={m.id} className={m.tone}>
            {m.text}
          </p>
        ))}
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
          {QUICK.map(({ key, item, label }) => (
            <button key={key} title={`${label}：${ITEMS[item].desc}`} disabled={!run.bag[item]} onClick={() => act({ type: "use", item })}>
              <kbd>{key}</kbd>
              <ItemIcon item={item} />
              <b>{run.bag[item]}</b>
            </button>
          ))}
          <button title="开关油灯" disabled={!run.bag.lamp} className={lampLit(run) ? "on" : ""} onClick={() => act({ type: "toggleLamp" })}>
            <kbd>L</kbd>
            <ItemIcon item="lamp" />
            <b>{lampLit(run) ? "开" : "关"}</b>
          </button>
          <button title="举火吓退附近的野兽，耗 40 步灯油" disabled={!canFlare(run)} onClick={() => act({ type: "flare" })}>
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
            <b>{bagWeight(run.bag)}kg</b>
          </button>
          <MuteButton />
          <button title="菜单" onClick={() => setPanel("menu")}>
            <kbd>Esc</kbd>
            <b>菜单</b>
          </button>
        </nav>
      </div>
    </div>
  );
}
