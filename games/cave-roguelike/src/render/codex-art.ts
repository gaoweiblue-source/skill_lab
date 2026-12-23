import type { CodexId } from "../data/codex";
import { HAZARD_KINDS, type HazardKind } from "../data/dangers";
import type { ItemId } from "../data/items";
import type { SiteKind } from "../data/sites";
import { at } from "../core/grid";
import { paintHazard } from "./hazards";
import { ITEM_ART } from "./icons";
import { COLORS, ink } from "./palette";
import { bitmapOf, Frame, type Art } from "./raster";
import { BAT_ART, CRAWLER_ART, SITE_ART } from "./sprites";
import { pixelsUrl } from "./sprite-url";
import { TILE } from "./terrain";

const SHADE = ink("G");
const GROUND: Record<HazardKind, string> = { rockfall: "2", thinIce: "B", vent: "R" };
const isHazard = (id: CodexId): id is HazardKind => (HAZARD_KINDS as readonly string[]).includes(id);

const artOf = (id: Exclude<CodexId, HazardKind>): Art =>
  id === "bats" ? BAT_ART[0] : id === "crawler" ? CRAWLER_ART.walk[0] : id in SITE_ART ? SITE_ART[id as SiteKind][0] : ITEM_ART[id as ItemId];

function hazardPixels(kind: HazardKind): { w: number; h: number; px: Uint8Array } {
  const cell = at(1, 1);
  const frame = new Frame(TILE, TILE);
  const ground = ink(GROUND[kind]);
  frame.px.fill(ground);
  paintHazard(frame, 0, 0, { kind, cells: [cell], spent: false, offset: 0 }, cell, { phase: 0, now: 0, since: 9999, still: true });
  return frame;
}

export interface Picture {
  url: string;
  w: number;
  h: number;
}

const pictures = new Map<string, Picture>();

/** 图鉴里的一格画面；没见过的只剩剪影。 */
export function codexPicture(id: CodexId, known: boolean): Picture {
  const key = `${id}/${known}`;
  let picture = pictures.get(key);
  if (!picture) {
    const { w, h, px } = isHazard(id) ? hazardPixels(id) : bitmapOf(artOf(id));
    // 危险地形整格都有颜色，剪影只留下和地面不同的部分。
    const blank = isHazard(id) ? ink(GROUND[id]) : -1;
    picture = { w, h, url: pixelsUrl(w, h, known ? px : px.map((c) => (COLORS[c] && c !== blank ? SHADE : 255))) };
    pictures.set(key, picture);
  }
  return picture;
}
