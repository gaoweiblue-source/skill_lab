import { nextUnlock, type Progress } from "../core/meta";
import { CAVES } from "../data/caves";
import { ITEMS } from "../data/items";
import { UNLOCKS, type Unlock } from "../data/unlocks";
import { CAVE_ART, ITEM_ART } from "../render/icons";
import { spriteUrl } from "../render/sprite-url";

export const unlockName = (u: Unlock): string => (u.item ? ITEMS[u.item].name : CAVES[u.cave!].name);
export const unlockArt = (u: Unlock) => (u.item ? ITEM_ART[u.item] : CAVE_ART[u.cave!]);

/** 离下一样解锁还差多少。 */
export function EmberBar({ progress }: { progress: Progress }) {
  const next = nextUnlock(progress);
  const from = Math.max(0, ...UNLOCKS.filter((u) => u.at <= progress.embers).map((u) => u.at));
  return (
    <div className="embers">
      <span>
        余火 <b>{progress.embers}</b>
      </span>
      <div className="track">
        <i style={{ width: next ? `${((progress.embers - from) / (next.at - from)) * 100}%` : "100%" }} />
      </div>
      <span className="dim">{next ? `再攒 ${next.at - progress.embers} 点，解锁${unlockName(next)}` : "全部解锁"}</span>
    </div>
  );
}

export const UnlockBanner = ({ unlock }: { unlock: Unlock }) => (
  <div className="unlock">
    <img className="icon big" src={spriteUrl(unlockArt(unlock))} alt="" draggable={false} />
    <div>
      <b>解锁{unlock.item ? "新物品" : "新洞窟"}：{unlockName(unlock)}</b>
      <small>{unlock.item ? ITEMS[unlock.item].desc : CAVES[unlock.cave!].desc}</small>
    </div>
  </div>
);
