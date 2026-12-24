import { useState } from "react";
import { wornCount } from "../core/bag";
import { partsOf } from "../core/journey";
import { ALL_ITEM_IDS, ITEMS, type Bag, type ItemId } from "../data/items";
import { kindOf } from "../data/recipes";
import type { Worn } from "../data/equipment";
import { LUDA, SPEAKERS } from "../data/scenes";
import { spriteUrl } from "../render/sprite-url";
import { PORTRAITS } from "../render/story-art";
import { Dialog, ItemIcon } from "./parts";
import { playCues } from "./sound";

/** 鲁大把仓库里的装备拆回原来的两件。 */
export function Workshop({ stash, worn, onSplit, onClose }: { stash: Partial<Bag>; worn: Worn; onSplit: (item: ItemId) => boolean; onClose: () => void }) {
  const gear = ALL_ITEM_IDS.filter((id) => stash[id] && partsOf(id));
  const [split, setSplit] = useState<{ item: ItemId; count: number } | null>(null);
  const said = split ? LUDA.done[split.count % LUDA.done.length] : gear.length ? LUDA.idle : LUDA.none;
  const take = (item: ItemId) => {
    if (!onSplit(item)) return;
    playCues([{ id: "split" }]);
    setSplit({ item, count: (split?.count ?? -1) + 1 });
  };
  return (
    <Dialog title="鲁大的手艺" onClose={onClose}>
      <div className="spot luda">
        <img src={spriteUrl(PORTRAITS.lu)} alt="" draggable={false} />
        <p aria-live="polite">
          <b>{SPEAKERS.lu}</b> {said}
          {split && <span className="good"> {ITEMS[split.item].name}拆成了{partsText(split.item)}。</span>}
        </p>
      </div>
      <ul className="recipes split">
        {gear.map((id) => (
          <li key={id}>
            <ItemIcon item={id} />
            <div>
              <b>
                {ITEMS[id].name} ×{stash[id]}
              </b>
              <small>
                拆成{partsText(id)}
                {wornCount(worn, id) > 0 && "。身上有一件"}
              </small>
            </div>
            <button aria-label={`拆开${ITEMS[id].name}`} onClick={() => take(id)}>
              拆开
            </button>
          </li>
        ))}
      </ul>
      {gear.some((id) => [partsOf(id)!.a, partsOf(id)!.b].some((p) => kindOf(p) === "supply")) && <p className="dim">帐篷这类基础物资本来就管够，拆出来不另外记数。</p>}
    </Dialog>
  );
}

function partsText(item: ItemId): string {
  const { a, b } = partsOf(item)!;
  return a === b ? `两件${ITEMS[a].name}` : `${ITEMS[a].name}和${ITEMS[b].name}`;
}
