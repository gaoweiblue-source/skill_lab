import { useState } from "react";
import { bagScore, bagSlots, bagWeight } from "../core/bag";
import { campDelta, canBurn, canCamp, canPitch, USABLE } from "../core/game";
import { STATS, type GameState } from "../core/types";
import { BALANCE } from "../data/balance";
import { CAVES } from "../data/caves";
import { ITEMS, type ItemId } from "../data/items";
import { HelpText } from "./HelpText";
import { CAUSE_TEXT, STAT_NAMES } from "./messages";
import { BagGrid, Dialog, ItemIcon, Meter, StatIcon } from "./parts";
import { useGame } from "./store";

function BagPanel({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const [picked, setPicked] = useState<ItemId | null>(null);
  const item = picked && run.bag[picked] > 0 ? picked : null;
  const uses = item === "tent" ? run.tentUses : item === "tinder" ? run.tinderUses : null;
  return (
    <Dialog title="背包" onClose={close}>
      <BagGrid bag={run.bag} selected={item} onSelect={setPicked} />
      <Meter label="负重" value={bagWeight(run.bag)} max={BALANCE.maxWeight} unit="kg" />
      <Meter label="格子" value={bagSlots(run.bag)} max={BALANCE.maxSlots} unit="格" />
      <div className="detail">
        {item ? (
          <>
            <ItemIcon item={item} big />
            <div>
              <b>
                {ITEMS[item].name} ×{run.bag[item]}
                <em>
                  {ITEMS[item].weight}kg{uses !== null && `，还能用 ${uses} 次`}
                </em>
              </b>
              <small>{ITEMS[item].desc}</small>
            </div>
            <div className="row">
              {USABLE[item] && (
                <button className="primary" onClick={() => act({ type: "use", item })}>
                  使用
                </button>
              )}
              <button disabled={!canCamp(run)} onClick={() => act({ type: "drop", item })}>
                丢下
              </button>
            </div>
          </>
        ) : (
          <p className="dim">点一格查看、使用或丢下。超过 12 kg 后，背得越重力量掉得越快。</p>
        )}
      </div>
      {!canCamp(run) && <p className="dim">出入口和水源处不能丢东西。</p>}
    </Dialog>
  );
}

function CampPanel({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const [tent, setTent] = useState(canPitch(run));
  const [fire, setFire] = useState(canBurn(run));
  const delta = campDelta(run, { tent, fire });
  const after = (k: (typeof STATS)[number]) => Math.min(BALANCE.statMax, run.stats[k] + delta[k]);
  const deadly = STATS.some((k) => after(k) <= 0);
  const spot = canCamp(run);
  return (
    <Dialog title="扎营" onClose={close}>
      <div className="row choices">
        <button aria-pressed={tent} className={tent ? "on" : ""} disabled={!canPitch(run)} onClick={() => setTent(!tent)}>
          <ItemIcon item="tent" /> 帐篷（{canPitch(run) ? `剩 ${run.tentUses} 次` : "没有"}）
        </button>
        <button aria-pressed={fire} className={fire ? "on" : ""} disabled={!canBurn(run)} onClick={() => setFire(!fire)}>
          <ItemIcon item="wood" /> 篝火（{canBurn(run) ? `柴 ${run.bag.wood} 捆` : "没有"}）
        </button>
      </div>
      <ul className="preview">
        {STATS.map((k) => (
          <li key={k}>
            <StatIcon stat={k} />
            <span>{STAT_NAMES[k]}</span>
            <b>{Math.ceil(run.stats[k])}</b>
            <span>→</span>
            <b className={delta[k] < 0 ? "bad" : "good"}>{Math.max(0, Math.ceil(after(k)))}</b>
          </li>
        ))}
      </ul>
      <p className={spot && !deadly ? "dim" : "bad"}>
        {!spot ? "出入口和水源处不能扎营，换个地方。" : deadly ? "这样休息会要了你的命。" : "休息后，走路消耗的力量也会恢复到最低。"}
      </p>
      <div className="row end">
        <button onClick={close}>算了</button>
        <button
          className={deadly ? "danger" : "primary"}
          autoFocus
          disabled={!spot}
          onClick={() => {
            act({ type: "camp", tent, fire });
            close();
          }}
        >
          休息
        </button>
      </div>
    </Dialog>
  );
}

function LeavePanel({ close }: { close: () => void }) {
  const act = useGame((s) => s.act);
  return (
    <Dialog title="离开洞穴" onClose={close}>
      <p>还没拿到遗物。现在离开，这次探险就结束了，手上的收获可以带走。</p>
      <div className="row end">
        <button autoFocus onClick={close}>
          再找找
        </button>
        <button className="primary" onClick={() => act({ type: "interact" })}>
          离开
        </button>
      </div>
    </Dialog>
  );
}

function MenuPanel({ close }: { close: () => void }) {
  const { toTitle, setPanel } = useGame();
  return (
    <Dialog title="菜单" onClose={close}>
      <p className="dim">进度每走一步都会自动保存。</p>
      <div className="stack">
        <button className="primary" autoFocus onClick={close}>
          继续
        </button>
        <button onClick={() => setPanel("help")}>怎么玩</button>
        <button onClick={toTitle}>回到标题</button>
      </div>
    </Dialog>
  );
}

function EndPanel({ run }: { run: GameState }) {
  const { toPrep, toTitle, profile } = useGame();
  const escaped = run.status === "escaped";
  const relic = escaped && run.bag.relic > 0;
  const score = escaped ? bagScore(run.bag) : 0;
  return (
    <div className="shade end-shade">
      <section className={`panel dialog ${escaped ? "won" : "lost"}`} role="dialog" aria-label="结算">
        <h1>{relic ? "带回遗物" : escaped ? "平安撤退" : "探险失败"}</h1>
        {escaped ? (
          <p>{relic ? "你带着遗物走出洞口，重新见到阳光。" : "这次没拿到遗物，但人还在，下次再来。"}</p>
        ) : (
          run.causes.map((c) => (
            <p key={c} className="bad">
              {CAUSE_TEXT[c]}
            </p>
          ))
        )}
        <dl className="tally">
          <dt>{escaped ? "得分" : "最高分"}</dt>
          <dd>{escaped ? score : profile.best}</dd>
          <dt>{escaped ? "带出" : "丢失"}</dt>
          <dd>
            <ItemIcon item="relic" /> ×{run.bag.relic}　<ItemIcon item="crystal" /> ×{run.bag.crystal}
          </dd>
          <dt>行程</dt>
          <dd>
            {CAVES[run.cave].name}，最深第 {run.floors.length} 层，{run.steps} 步，扎营 {run.camps} 次
          </dd>
          <dt>剩余</dt>
          <dd>{STATS.map((k) => `${STAT_NAMES[k]} ${Math.ceil(run.stats[k])}`).join("　")}</dd>
          <dt>种子</dt>
          <dd>{run.seed}</dd>
        </dl>
        <div className="row end">
          <button onClick={toTitle}>回到标题</button>
          <button className="primary" autoFocus onClick={toPrep}>
            再来一局
          </button>
        </div>
      </section>
    </div>
  );
}

export function Panels({ run }: { run: GameState }) {
  const { panel, setPanel } = useGame();
  const close = () => setPanel(null);
  if (run.status !== "exploring") return <EndPanel run={run} />;
  switch (panel) {
    case "bag":
      return <BagPanel run={run} close={close} />;
    case "camp":
      return <CampPanel run={run} close={close} />;
    case "leave":
      return <LeavePanel close={close} />;
    case "menu":
      return <MenuPanel close={close} />;
    case "help":
      return (
        <Dialog title="怎么玩" onClose={close}>
          <HelpText />
        </Dialog>
      );
    case null:
      return null;
  }
}
