import { useEffect } from "react";
import { trimWorn } from "../core/equip";
import { supplyOf, wearAtHub } from "../core/journey";
import { kindOf } from "../data/recipes";
import type { Reject } from "../core/types";
import { Equip } from "./Equip";
import { useStory } from "./story";

const WHY: Partial<Record<Reject, string>> = { tooHeavy: "这样就超重或装不下了，先少带点东西。", noItem: "没有多的了。" };

/** 火塘和备包页上的装备页：没带着的从仓库里拿。 */
export function HubEquip({ onClose }: { onClose: () => void }) {
  const { story, pack, wear, combine } = useStory();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.code === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <Equip
      bag={pack}
      worn={trimWorn(story.worn, pack)}
      owns={(id) => supplyOf(story, id) > 0}
      blocked={(slot, item) => {
        const next = wearAtHub({ ...story, pack }, slot, item);
        return typeof next === "string" ? (WHY[next] ?? null) : null;
      }}
      onWear={wear}
      count={(id) => (kindOf(id) === "supply" ? Infinity : (story.stash[id] ?? 0))}
      blockedMake={() => null}
      onMake={(r, slot) => {
        if (combine(r.a, r.b) && !useStory.getState().story.worn[slot]) wear(slot, r.id);
      }}
      onClose={onClose}
    />
  );
}
