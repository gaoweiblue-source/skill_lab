import type { Stats } from "../core/types";
import type { ItemId } from "./items";

export const SITE_KINDS = ["pack", "voice", "lake"] as const;
export type SiteKind = (typeof SITE_KINDS)[number];

export type SiteOptionId = "search" | "mourn" | "follow" | "dive" | "fill";

export interface SiteOption {
  id: SiteOptionId;
  label: string;
  desc: string;
  effect: Partial<Stats>;
}

export interface SiteDef {
  name: string;
  text: string;
  options: readonly SiteOption[];
  /** 只能选一项。 */
  exclusive: boolean;
}

export const SITES: Record<SiteKind, SiteDef> = {
  pack: {
    name: "遇难者的背包",
    text: "岩壁下有个旧背包，旁边是它的主人，已经死了很久。",
    options: [
      { id: "search", label: "翻找", desc: "得到 2 件物资和几枚古币", effect: { spirit: -8 } },
      { id: "mourn", label: "默哀", desc: "不动他的东西，恢复一些精神", effect: { spirit: 12 } },
    ],
    exclusive: true,
  },
  voice: {
    name: "岔路怪声",
    text: "岩缝里传来回声，断断续续的，听着像人在说话。",
    options: [{ id: "follow", label: "循声辨路", desc: "看清通往本层目标的路", effect: { spirit: -10 } }],
    exclusive: true,
  },
  lake: {
    name: "地下湖",
    text: "湖水能喝。湖底有东西在反光。",
    options: [
      { id: "fill", label: "取水", desc: "喝足，并灌满所有空袋", effect: { water: 100 } },
      { id: "dive", label: "潜下去", desc: "捞起湖底的宝物", effect: { strength: -14 } },
    ],
    exclusive: false,
  },
};

/** 背包和地面上可能捡到的旧物资。 */
export const SUPPLIES: readonly ItemId[] = ["ration", "ration", "water", "wood", "oil", "herb"];
