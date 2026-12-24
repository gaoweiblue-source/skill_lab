import { useState } from "react";
import { bagSlots, bagWeight, gearWarmth, wornCount } from "../core/bag";
import { BALANCE } from "../data/balance";
import { fitsSlot, HANDS, LAMP_IDS, SLOT_ABOUT, SLOT_NAMES, SLOTS, type Slot, type Worn } from "../data/equipment";
import { ALL_ITEM_IDS, ITEMS, type Bag, type ItemId } from "../data/items";
import { describeItem, Dialog, ItemIcon, Meter } from "./parts";
import { playCues } from "./sound";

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
  onClose: () => void;
}

/** 只看冷热两头，数字不随眼下的气温变。 */
const COLD = BALANCE.coldBelow - 10;
const HOT = BALANCE.hotAbove + 10;
const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

export function Equip({ bag, worn, owns, blocked, note, onWear, onClose }: Props) {
  const [slot, setSlot] = useState<Slot>("left");
  const current = worn[slot];
  const options = ALL_ITEM_IDS.filter((id) => fitsSlot(id, slot) && (owns(id) || id === current));
  const dark = !HANDS.some((hand) => LAMP_IDS.includes(worn[hand]!)) && LAMP_IDS.some(owns);

  const verb = (item: ItemId) => {
    if (item === current) return "卸下";
    if (!HANDS.includes(slot)) return "穿上";
    return HANDS.some((hand) => hand !== slot && worn[hand] === item) && bag[item] <= wornCount(worn, item) ? "换过来" : "拿着";
  };

  return (
    <Dialog title="装备" onClose={onClose} wide>
      {note && <p className="bad">{note}</p>}
      <div className="equip">
        <section>
          <div className="doll" role="group" aria-label="身上的装备">
            {SLOTS.map((id) => (
              <button key={id} data-slot={id} className={id === slot ? "slot on" : "slot"} aria-pressed={id === slot} aria-label={`${SLOT_NAMES[id]}：${worn[id] ? ITEMS[worn[id]].name : "空"}`} autoFocus={id === "left"} onClick={() => setSlot(id)}>
                <span>{SLOT_NAMES[id]}</span>
                {worn[id] ? <ItemIcon item={worn[id]} big /> : <i />}
              </button>
            ))}
          </div>
          <p className="line">
            <span>
              体感：冷处 {signed(gearWarmth(bag, COLD, true, worn))}°C，热处 {signed(gearWarmth(bag, HOT, true, worn))}°C
            </span>
          </p>
          <Meter label="负重" value={bagWeight(bag, worn)} max={BALANCE.maxWeight} unit="kg" />
          <Meter label="格子" value={bagSlots(bag, worn)} max={BALANCE.maxSlots} unit="格" />
          {dark && <p className="bad">灯没拿在手上，不会亮。</p>}
        </section>
        <section>
          <h3>
            {SLOT_NAMES[slot]} <span className="dim">{SLOT_ABOUT[slot]}</span>
          </h3>
          <ul className="recipes gear-options">
            {options.map((id) => {
              const target = id === current ? null : id;
              const why = note ? null : blocked(slot, target);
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
                    aria-label={`${target ? "换上" : "卸下"}${ITEMS[id].name}`}
                    disabled={!!note || !!why}
                    onClick={() => {
                      playCues([{ id: "pick" }]);
                      onWear(slot, target);
                    }}
                  >
                    {verb(id)}
                  </button>
                </li>
              );
            })}
          </ul>
          {!options.length && <p className="dim">还没有能放在这一格的东西。</p>}
          <p className="dim">穿戴的都不占背包格。身上穿的算一半重，手里拿的算全重。</p>
        </section>
      </div>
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
