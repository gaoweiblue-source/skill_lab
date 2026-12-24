import type { ReactNode } from "react";
import { bagCells } from "../core/bag";
import type { Stat } from "../core/types";
import { BALANCE } from "../data/balance";
import { ITEMS, type Bag, type ItemId } from "../data/items";
import { ITEM_ART, STAT_ART } from "../render/icons";
import { spriteUrl } from "../render/sprite-url";

export const ItemIcon = ({ item, big }: { item: ItemId; big?: boolean }) => (
  <img className={big ? "icon big" : "icon"} src={spriteUrl(ITEM_ART[item])} alt="" draggable={false} />
);

export const StatIcon = ({ stat }: { stat: Stat }) => (
  <img className="icon" src={spriteUrl(STAT_ART[stat])} alt="" draggable={false} />
);

const RAW: Partial<Record<ItemId, string>> = {
  crystal: "素材。透亮，磨平了能聚光",
  coin: "素材。眼下还用不上，先收着",
  fossil: "素材。很沉，眼下还用不上",
};
/** 换分的战利品在故事里是素材，说明不一样。 */
export const describeItem = (item: ItemId, story = false): string => (story && RAW[item]) || ITEMS[item].desc;

export function Meter({ label, value, max, unit }: { label: string; value: number; max: number; unit: string }) {
  const over = value > max;
  return (
    <div className={over ? "meter over" : "meter"}>
      <span>{label}</span>
      <div className="track">
        <i style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </div>
      <b>
        {value}/{max} {unit}
      </b>
    </div>
  );
}

export function BagGrid({ bag, selected, onSelect, story }: { bag: Bag; story?: boolean; selected?: ItemId | null; onSelect: (item: ItemId) => void }) {
  const cells = bagCells(bag);
  const used = cells.reduce((sum, c) => sum + c.slots, 0);
  return (
    <div className="bag-grid">
      {cells.map((cell, i) => {
        const kinds = [...new Set(cell.items)];
        // 水袋和空水袋可能同格，重复点击轮流选中。
        const next = kinds[(kinds.indexOf(selected!) + 1) % kinds.length];
        return (
          <button
            key={i}
            className={`cell${cell.slots > 1 ? " wide" : ""}${cell.items.includes(selected!) ? " on" : ""}`}
            title={kinds.map((id) => `${ITEMS[id].name}：${describeItem(id, story)}`).join("\n")}
            aria-label={kinds.map((id) => `${ITEMS[id].name} ×${cell.items.filter((i) => i === id).length}`).join("、")}
            onClick={() => onSelect(next)}
          >
            {cell.items.map((id, n) => (
              <ItemIcon key={n} item={id} />
            ))}
          </button>
        );
      })}
      {Array.from({ length: Math.max(0, BALANCE.maxSlots - used) }, (_, i) => (
        <span key={`empty-${i}`} className="cell empty" />
      ))}
    </div>
  );
}

export function Dialog({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <section className={wide ? "panel dialog broad" : "panel dialog"} role="dialog" aria-label={title}>
        <h2>
          {title}
          {onClose && (
            <button className="ghost" onClick={onClose} aria-label="关闭">
              <kbd>Esc</kbd> 关闭
            </button>
          )}
        </h2>
        {children}
      </section>
    </div>
  );
}
