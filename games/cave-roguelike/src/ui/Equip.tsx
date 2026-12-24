import { useState } from "react";
import { bagSlots, bagWeight, capacity, gearWarmth, wornCount } from "../core/bag";
import { nextTiers } from "../core/equip";
import { BALANCE } from "../data/balance";
import { DOLL, fitsSlot, HELD, HOOK_HELMET, LAMP_IDS, SLOT_ABOUT, SLOT_NAMES, SLOTS, type Slot, type Worn } from "../data/equipment";
import { ALL_ITEM_IDS, ITEMS, type Bag, type ItemId } from "../data/items";
import type { Recipe } from "../data/recipes";
import { describeItem, Dialog, ItemIcon, Meter, MoreBelow } from "./parts";
import { playCues } from "./sound";
import { ITEM_ART } from "../render/icons";
import { spriteUrl } from "../render/sprite-url";

interface Props {
  /** 带着的全部东西，穿在身上的也算在里面。 */
  bag: Bag;
  worn: Worn;
  /** 手边有没有这件，带没带着都算。 */
  owns: (item: ItemId) => boolean;
  /** 现在为什么不能这样换；能换返回 null。 */
  blocked: (slot: Slot, item: ItemId | null) => string | null;
  /** 这个地方根本换不了装备。 */
  note?: string;
  onWear: (slot: Slot, item: ItemId | null) => void;
  /** 拼下一档用得上的原料各有几件；不限量的写 Infinity。 */
  count: (item: ItemId) => number;
  /** 现在为什么不能拼；能拼返回 null。 */
  blockedMake: (r: Recipe) => string | null;
  onMake: (r: Recipe, slot: Slot) => void;
  onClose: () => void;
}

/** 只看冷热两头，数字不随眼下的气温变。 */
const COLD = BALANCE.coldBelow - 20;
const HOT = BALANCE.hotAbove + 15;
const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

/** 下一档要两样什么，缺哪样。 */
function needs({ a, b }: Recipe, count: (item: ItemId) => number) {
  const parts: [ItemId, number][] = a === b ? [[a, 2]] : [[a, 1], [b, 1]];
  return {
    text: parts.map(([id, n]) => (n > 1 ? `两件${ITEMS[id].name}` : ITEMS[id].name)).join("＋"),
    missing: parts.filter(([id, n]) => count(id) < n).map(([id]) => ITEMS[id].name),
  };
}

export function Equip({ bag, worn, owns, blocked, note, onWear, count, blockedMake, onMake, onClose }: Props) {
  const [slot, setSlot] = useState<Slot>("left");
  const [made, setMade] = useState<{ item: ItemId; slot: Slot } | null>(null);
  const dark = !HELD.some((held) => LAMP_IDS.includes(worn[held]!)) && LAMP_IDS.some(owns);
  const hooked = slot === "head" && worn.head === HOOK_HELMET;
  const upgrades = nextTiers(slot, owns);

  const verb = (at: Slot, item: ItemId) => {
    if (item === worn[at]) return at === "hook" ? "摘下" : "卸下";
    if (!HELD.includes(at)) return "穿上";
    if (HELD.some((other) => other !== at && worn[other] === item) && bag[item] <= wornCount(worn, item)) return "换过来";
    return at === "hook" ? "挂上" : "拿着";
  };

  const options = (at: Slot) => ALL_ITEM_IDS.filter((id) => fitsSlot(id, at) && (owns(id) || id === worn[at]));

  const list = (at: Slot) => (
    <ul className="recipes gear-options">
      {options(at).map((id) => {
        const target = id === worn[at] ? null : id;
        const why = note ? null : blocked(at, target);
        const action = at === "hook" ? (target ? "挂上" : "摘下") : target ? "换上" : "卸下";
        return (
          <li key={id}>
            <ItemIcon item={id} big />
            <div>
              <b>
                {ITEMS[id].name} <em>{ITEMS[id].weight}kg</em>
              </b>
              <small>{describeItem(id, true)}</small>
              {why && <small className="bad">{why}</small>}
            </div>
            <button
              aria-label={`${action}${ITEMS[id].name}`}
              disabled={!!note || !!why}
              onClick={() => {
                playCues([{ id: "pick" }]);
                onWear(at, target);
              }}
            >
              {verb(at, id)}
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Dialog title="装备" onClose={onClose} wide className="equip-dialog">
      {note && <p className="bad">{note}</p>}
      <div className="equip">
        <section>
          <div className="doll" role="group" aria-label="身上的装备">
            {DOLL.map((id) => {
              const hung = id === "head" ? worn.hook : undefined;
              return (
                <button key={id} data-slot={id} className={id === slot ? "slot on" : "slot"} aria-pressed={id === slot} aria-label={`${SLOT_NAMES[id]}：${worn[id] ? ITEMS[worn[id]].name : "空"}${hung ? `（挂着${ITEMS[hung].name}）` : ""}`} autoFocus={id === "left"} onClick={() => setSlot(id)}>
                  <span>{SLOT_NAMES[id]}</span>
                  {worn[id] ? <ItemIcon item={worn[id]} big /> : <i />}
                  {hung && <img className="hung" src={spriteUrl(ITEM_ART[hung])} alt="" draggable={false} />}
                </button>
              );
            })}
          </div>
          <p className="line">
            <span>
              体感：冷处 {signed(gearWarmth(bag, COLD, true, worn))}°C，热处 {signed(gearWarmth(bag, HOT, true, worn))}°C
            </span>
          </p>
          <Meter label="负重" value={bagWeight(bag, worn)} max={capacity(worn).weight} unit="kg" />
          <Meter label="格子" value={bagSlots(bag, worn)} max={capacity(worn).slots} unit="格" />
          {dark && <p className="bad">灯没拿在手上，不会亮。</p>}
        </section>
        <section>
          <h3>
            {SLOT_NAMES[slot]} <span className="dim">{SLOT_ABOUT[slot]}</span>
          </h3>
          {list(slot)}
          {!options(slot).length && <p className="dim">还没有能放在这一格的东西。</p>}
          {hooked && (
            <>
              <h4>
                {SLOT_NAMES.hook} <span className="dim">{SLOT_ABOUT.hook}，照得近 1 格</span>
              </h4>
              {list("hook")}
            </>
          )}
          <p className="good" aria-live="polite" hidden={made?.slot !== slot}>
            {made && `拼成了${ITEMS[made.item].name}。`}
          </p>
          {upgrades.length > 0 && (
            <>
              <h4>下一档</h4>
              <ul className="recipes gear-options next">
                {upgrades.map((r) => {
                  const { text, missing } = needs(r, count);
                  const why = note || missing.length ? null : blockedMake(r);
                  return (
                    <li key={r.id}>
                      <ItemIcon item={r.id} big />
                      <div>
                        <b>
                          {ITEMS[r.id].name} <em>{ITEMS[r.id].weight}kg</em>
                        </b>
                        <small>{describeItem(r.id, true)}</small>
                        <small>
                          要{text}
                          {missing.length > 0 && <span className="bad missing">，缺{missing.join("、")}</span>}
                        </small>
                        {why && <small className="bad">{why}</small>}
                      </div>
                      <button
                        aria-label={`拼${ITEMS[r.id].name}`}
                        disabled={!!note || !!why || missing.length > 0}
                        onClick={() => {
                          playCues([{ id: "craft" }]);
                          setMade({ item: r.id, slot });
                          onMake(r, slot);
                        }}
                      >
                        拼
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <p className="dim">穿戴的都不占背包格。身上穿的算一半重，手里拿的算全重。</p>
        </section>
      </div>
      <MoreBelow />
    </Dialog>
  );
}

/** 身上这几件的小图标，点开就是装备页。 */
export function Wearing({ worn, onOpen }: { worn: Worn; onOpen: () => void }) {
  const items = SLOTS.flatMap((slot) => (worn[slot] ? [{ slot, item: worn[slot] }] : []));
  return (
    <button className="wearing" aria-label={`身上：${items.map((w) => ITEMS[w.item].name).join("、") || "什么都没有"}。换装备`} onClick={onOpen}>
      <span>身上</span>
      {items.map(({ slot, item }) => (
        <ItemIcon key={slot} item={item} />
      ))}
      <b>换装备</b>
    </button>
  );
}
