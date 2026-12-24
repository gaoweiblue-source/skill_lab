import { useRef, useState } from "react";
import { bagCells, bagScore, bagSlots, bagWeight, capacity, carried, withItem } from "../core/bag";
import { equip, fitsIn } from "../core/equip";
import { campDelta, canBurn, fuelOf, canCamp, canPitch, canUnroll } from "../core/game";
import { canUse } from "../core/use";
import { beastTooClose } from "../core/dangers";
import { canAfford, effectOf, optionsLeft, siteHere } from "../core/sites";
import { STATS, type GameState } from "../core/types";
import { BALANCE } from "../data/balance";
import { CAVES } from "../data/caves";
import { ITEMS, LOOT_IDS, type ItemId } from "../data/items";
import { isKept } from "../data/recipes";
import { SITES } from "../data/sites";
import { formatSeed } from "../core/seed";
import { Codex } from "./Codex";
import { Equip, Wearing } from "./Equip";
import { EmberBar, UnlockBanner } from "./Embers";
import { press } from "./layout";
import { copyText } from "./seed";
import { HelpText } from "./HelpText";
import { CAUSE_TEXT, effectText, STAT_NAMES } from "./messages";
import { BagGrid, describeItem, Dialog, ItemIcon, Meter, StatIcon } from "./parts";
import { SoundPanel } from "./SoundPanel";
import { CavePanel, SpotPanel, StoryLeave, TripEnd } from "./StoryPanels";
import { easyWeight } from "../core/rules";
import { useGame } from "./store";

function BagPanel({ run, close }: { run: GameState; close: () => void }) {
  const { act, setPanel } = useGame();
  const [picked, setPicked] = useState<ItemId | null>(null);
  const worn = run.story?.worn;
  const shown = carried(run.bag, worn);
  const item = picked && shown[picked] > 0 ? picked : null;
  const mate = item && bagCells(shown).find((c) => c.items.includes(item) && c.items.some((i) => i !== item))?.items.find((i) => i !== item);
  const uses = item === "tent" || item === "warmTent" ? run.tentUses : item === "bedroll" ? run.bedrollUses : item === "tinder" ? run.tinderUses : null;
  return (
    <Dialog title="背包" onClose={close}>
      {worn && <Wearing worn={worn} onOpen={() => setPanel("gear")} />}
      <BagGrid story={!!run.story} bag={shown} max={capacity(worn).slots} selected={item} onSelect={setPicked} />
      <Meter label="负重" value={bagWeight(run.bag, worn)} max={capacity(worn).weight} unit="kg" />
      <Meter label="格子" value={bagSlots(run.bag, worn)} max={capacity(worn).slots} unit="格" />
      <div className="detail">
        {item ? (
          <>
            <ItemIcon item={item} big />
            <div>
              <b>
                {ITEMS[item].name} ×{shown[item]}
                <em>
                  {ITEMS[item].weight}kg{uses !== null && `，还能用 ${uses} 次`}
                </em>
              </b>
              <small>{mate ? `再点一下这格，换成${ITEMS[mate].name}` : describeItem(item, !!run.story)}</small>
            </div>
            <div className="row">
              {canUse(item) && (
                <button className="primary" onClick={() => act({ type: "use", item })}>
                  使用
                </button>
              )}
              <button disabled={!canCamp(run) || isKept(item)} onClick={() => act({ type: "drop", item })}>
                丢下
              </button>
            </div>
          </>
        ) : (
          <p className="dim">点一格查看、使用或丢下。超过 {easyWeight(run)} kg 后，背得越重力量掉得越快。</p>
        )}
      </div>
      {!canCamp(run) && <p className="dim">这里不能丢东西，换一块空地。</p>}
      {run.story && <button onClick={() => setPanel("craft")}>打开拼合台</button>}
    </Dialog>
  );
}

function GearPanel({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const { worn } = run.story!;
  return (
    <Equip
      bag={run.bag}
      worn={worn}
      owns={(id) => run.bag[id] > 0}
      note={canCamp(run) ? undefined : "这里腾不开手，换一块空地再换装备。"}
      blocked={(slot, item) => (equip(run.bag, worn, slot, item) === "tooHeavy" ? "换下来的背包装不下，先丢点东西。" : null)}
      onWear={(slot, item) => act({ type: "equip", slot, item })}
      count={(id) => run.bag[id]}
      blockedMake={(r) => (fitsIn(run, withItem(withItem(withItem(run.bag, r.a, -1), r.b, -1), r.id, 1)) ? null : "拼好了也装不下，先丢点东西。")}
      onMake={(r) => act({ type: "combine", a: r.a, b: r.b })}
      onClose={close}
    />
  );
}

function CampPanel({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const [tent, setTent] = useState(canPitch(run));
  const [fire, setFire] = useState(canBurn(run));
  const [brick, setBrick] = useState(false);
  const fuel = fuelOf(run, brick);
  const [bedroll, setBedroll] = useState(!canPitch(run) && canUnroll(run));
  const delta = campDelta(run, { tent, fire, bedroll, brick });
  const after = (k: (typeof STATS)[number]) => Math.min(BALANCE.statMax, run.stats[k] + delta[k]);
  const deadly = STATS.some((k) => after(k) <= 0);
  const chased = beastTooClose(run);
  const spot = canCamp(run) && !chased;
  return (
    <Dialog title="扎营" onClose={close}>
      <div className="row choices">
        <button aria-pressed={tent} className={tent ? "on" : ""} disabled={!canPitch(run)} onClick={() => (setTent(!tent), setBedroll(false))}>
          <ItemIcon item={run.bag.warmTent ? "warmTent" : "tent"} /> {run.bag.warmTent ? "双层帐" : "帐篷"}（{canPitch(run) ? `剩 ${run.tentUses} 次` : run.bag.warmTent ? "这趟用完了" : "没有"}）
        </button>
        {run.bag.bedroll > 0 && (
          <button aria-pressed={bedroll} className={bedroll ? "on" : ""} disabled={!canUnroll(run)} onClick={() => (setBedroll(!bedroll), setTent(false))}>
            <ItemIcon item="bedroll" /> 睡袋（剩 {run.bedrollUses} 次）
          </button>
        )}
        <button aria-pressed={fire} className={fire ? "on" : ""} disabled={!canBurn(run)} onClick={() => setFire(!fire)}>
          <ItemIcon item={fuel} /> 篝火（{canBurn(run) ? (fuel === "wood" ? `柴 ${run.bag.wood} 捆` : `苔蜡块 ${run.bag.waxBrick} 块`) : "没有"}）
        </button>
        {run.bag.waxBrick > 0 && run.bag.wood > 0 && (
          <button aria-pressed={brick} className={brick ? "on" : ""} disabled={!canBurn(run) || !fire} onClick={() => setBrick(!brick)}>
            <ItemIcon item="waxBrick" /> 只烧苔蜡块
          </button>
        )}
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
        {chased ? `野兽正在追你，没法休息。先甩掉它，或${press("F", "举火")}吓退。` : !spot ? "这里不能扎营，换一块空地。" : deadly ? "这样休息会要了你的命。" : "休息后，走路消耗的力量也会恢复到最低。"}
      </p>
      <div className="row end">
        <button onClick={close}>算了</button>
        <button
          className={deadly ? "danger" : "primary"}
          autoFocus
          disabled={!spot}
          onClick={() => {
            act({ type: "camp", tent, fire, bedroll, ...(brick && { brick }) });
            close();
          }}
        >
          休息
        </button>
      </div>
    </Dialog>
  );
}

function SitePanel({ run, close }: { run: GameState; close: () => void }) {
  const act = useGame((s) => s.act);
  const site = siteHere(run);
  if (!site) return null;
  const { name, text, exclusive } = SITES[site.kind];
  const options = optionsLeft(site);
  return (
    <Dialog title={name} onClose={close}>
      <p>{text}</p>
      <div className="stack">
        {options.map((o, i) => (
          <button
            key={o.id}
            className="option"
            autoFocus={i === 0}
            disabled={!canAfford(run, o)}
            onClick={() => {
              act({ type: "choose", option: o.id });
              close();
            }}
          >
            <b>{o.label}</b>
            <span>{o.desc}</span>
            <em>{canAfford(run, o) ? (o.effect.water === 100 ? "水 全满" : effectText(effectOf(run, o)) || "没有代价") : "撑不住"}</em>
          </button>
        ))}
        <button onClick={close}>先不动</button>
      </div>
      {exclusive && options.length > 1 && <p className="dim">只能选一样。</p>}
    </Dialog>
  );
}

function AwayPanel() {
  const { run, resume, toStory, toTitle } = useGame();
  return (
    <Dialog title="已在另一个标签页继续">
      <p>这次探险正在另一个标签页里进行，这里先暂停，免得互相覆盖进度。</p>
      <div className="row end">
        <button onClick={toTitle}>回到标题</button>
        <button className="primary" autoFocus onClick={run?.story ? toStory : resume}>
          在这里继续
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

function MenuPanel({ run, close }: { run: GameState; close: () => void }) {
  const { toTitle, setPanel } = useGame();
  return (
    <Dialog title="菜单" onClose={close}>
      <p className="dim">进度每走一步都会自动保存。</p>
      <div className="stack">
        <button className="primary" autoFocus onClick={close}>
          继续
        </button>
        <button onClick={() => setPanel("help")}>怎么玩</button>
        {run.story ? (
          <>
            <button onClick={() => setPanel("gear")}>装备</button>
            <button onClick={() => setPanel("craft")}>拼合台</button>
          </>
        ) : (
          <button onClick={() => setPanel("codex")}>图鉴</button>
        )}
        <button onClick={() => setPanel("sound")}>声音</button>
        <button onClick={toTitle}>回到标题</button>
      </div>
    </Dialog>
  );
}

/** 种子可以一键复制；复制不了就选中，让玩家自己复制。 */
function SeedCode({ code }: { code: string }) {
  const field = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const copy = async () => setState((await copyText(code, field.current!)) ? "copied" : "manual");
  return (
    <>
      <div className="seed">
        <input ref={field} readOnly type="text" value={code} aria-label="种子" onFocus={(e) => e.target.select()} />
        <button onClick={copy}>{state === "copied" ? "已复制" : "复制"}</button>
      </div>
      {state === "manual" && <small className="bad">浏览器不让自动复制。文字已选中，请手动复制。</small>}
    </>
  );
}

function EndPanel({ run }: { run: GameState }) {
  const { toPrep, toTitle, profile, progress, reward } = useGame();
  const seed = formatSeed(run.cave, run.seed);
  const escaped = run.status === "escaped";
  const relic = escaped && run.bag.relic > 0;
  const score = escaped ? bagScore(run.bag) : 0;
  return (
    <div className="shade end-shade">
      <section className={`panel dialog ending ${escaped ? "won" : "lost"}`} role="dialog" aria-label="结算">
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
            {LOOT_IDS.some((id) => run.bag[id])
              ? LOOT_IDS.filter((id) => run.bag[id]).map((id) => (
                  <span key={id} className="loot" title={ITEMS[id].name}>
                    <ItemIcon item={id} /> ×{run.bag[id]}
                  </span>
                ))
              : "没有战利品"}
          </dd>
          <dt>行程</dt>
          <dd>
            {CAVES[run.cave].name}，最深第 {run.floors.length} 层，{run.steps} 步，扎营 {run.camps} 次
          </dd>
          <dt>剩余</dt>
          <dd>{STATS.map((k) => `${STAT_NAMES[k]} ${Math.ceil(run.stats[k])}`).join("　")}</dd>
          <dt>种子</dt>
          <dd>
            <SeedCode code={seed} />
          </dd>
        </dl>
        {reward && (
          <div className="reward">
            <p>{reward.gains.length ? `带回余火：${reward.gains.map((g) => `${g.label} +${g.count}`).join("，")}` : "走得太近，这次没带回余火。"}</p>
            <EmberBar progress={progress} />
            {reward.unlocks.map((u) => (
              <UnlockBanner key={u.at} unlock={u} />
            ))}
          </div>
        )}
        <div className="row end">
          <button onClick={toTitle}>回到标题</button>
          <button onClick={() => toPrep(seed)}>同图再来</button>
          <button className="primary" autoFocus onClick={() => toPrep()}>
            再来一局
          </button>
        </div>
      </section>
    </div>
  );
}

export function Panels({ run }: { run: GameState }) {
  const { panel, setPanel, away } = useGame();
  const close = () => setPanel(null);
  if (run.status !== "exploring") return run.story ? <TripEnd run={run} /> : <EndPanel run={run} />;
  if (away) return <AwayPanel />;
  switch (panel) {
    case "bag":
      return <BagPanel run={run} close={close} />;
    case "camp":
      return <CampPanel run={run} close={close} />;
    case "site":
      return <SitePanel run={run} close={close} />;
    case "leave":
      return run.story ? <StoryLeave run={run} close={close} /> : <LeavePanel close={close} />;
    case "gear":
      return <GearPanel run={run} close={close} />;
    case "craft":
      return <CavePanel run={run} close={close} />;
    case "spot":
      return <SpotPanel run={run} close={close} />;
    case "menu":
      return <MenuPanel run={run} close={close} />;
    case "codex":
      return <Codex onClose={close} />;
    case "sound":
      return <SoundPanel onClose={close} />;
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
