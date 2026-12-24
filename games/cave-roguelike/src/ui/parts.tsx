import { useEffect, useRef, useState, type ReactNode } from "react";
import { bagCells } from "../core/bag";
import type { Stat } from "../core/types";
import { BALANCE } from "../data/balance";
import { ITEMS, STORY_DESC, type Bag, type ItemId } from "../data/items";
import { ITEM_ART, STAT_ART } from "../render/icons";
import { spriteUrl } from "../render/sprite-url";

export const ItemIcon = ({ item, big }: { item: ItemId; big?: boolean }) => (
  <img className={big ? "icon big" : "icon"} src={spriteUrl(ITEM_ART[item])} alt="" draggable={false} />
);

export const StatIcon = ({ stat }: { stat: Stat }) => (
  <img className="icon" src={spriteUrl(STAT_ART[stat])} alt="" draggable={false} />
);

export const describeItem = (item: ItemId, story = false): string => (story && STORY_DESC[item]) || ITEMS[item].desc;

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

export function BagGrid({ bag, selected, onSelect, story, max = BALANCE.maxSlots }: { bag: Bag; story?: boolean; selected?: ItemId | null; onSelect: (item: ItemId) => void; max?: number }) {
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
      {Array.from({ length: Math.max(0, max - used) }, (_, i) => (
        <span key={`empty-${i}`} className="cell empty" />
      ))}
    </div>
  );
}

export function Dialog({ title, children, onClose, wide, className }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean; className?: string }) {
  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <section className={["panel dialog", wide && "broad", className].filter(Boolean).join(" ")} role="dialog" aria-label={title}>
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

/** 放在能滚动的面板最后：下面还有没露出来的内容时，贴着底边提示一下。 */
export function MoreBelow() {
  const mark = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const box = mark.current!.parentElement!;
    const check = () => setMore(box.scrollHeight - box.clientHeight - box.scrollTop > 4);
    const resize = new ResizeObserver(check);
    const watch = () => {
      for (const child of [box, ...box.children]) resize.observe(child);
      check();
    };
    const change = new MutationObserver(watch);
    change.observe(box, { childList: true, subtree: true });
    box.addEventListener("scroll", check, { passive: true });
    watch();
    return () => {
      resize.disconnect();
      change.disconnect();
      box.removeEventListener("scroll", check);
    };
  }, []);
  return (
    <div ref={mark} className="more" data-more={more} aria-hidden>
      {more && <span>▼ 下面还有</span>}
    </div>
  );
}
