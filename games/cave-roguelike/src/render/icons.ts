import type { Stat } from "../core/types";
import type { CaveId } from "../data/caves";
import type { ItemId } from "../data/items";
import { art, recolor, type Art } from "./raster";

const WATER = art(`
.....kkk....
.....k3k....
....kk4kk...
...k22222k..
..kbbbbbbBk.
.kbccbbbbB6k
.kbcbbbbbB6k
.kbbbbbbbB6k
.kbbbbbbBB6k
..kBBBBBB6k.
...k66666k..
....kkkkk...`);

/** 12 × 12 物品图标，光从左上来。 */
export const ITEM_ART: Record<ItemId, Art> = {
  tent: art(`
.....kk.....
....kY4k....
....ktt4k...
...kYtk44k..
...kttk44k..
..kYtkkk44k.
..kttk1k44k.
.kYtkk1kk44k
.kttk111k44k
kYtkk111kk34
kttk11111k33
kkkkkkkkkkkk`),
  bedroll: art(`
............
............
..kkkkkkkk..
.kbbbkbbbbk.
kbcckBkccbBk
kbckbBbkcbBk
kbckBkBkcbBk
kbckkbBkcbBk
kbbckkkcbbBk
.kBBBBBBBBk.
.k4k4444k4k.
..kkkkkkkk..`),
  lamp: art(`
....kkkk....
...k4..4k...
...k4..4k...
...kkkkkk...
..kWggggGk..
...kYwwyk...
...kYwwyk...
...kyYYok...
...koyyok...
..kWggggGk..
..kgGGGGKk..
..kkkkkkkk..`),
  oil: art(`
....kkkk....
....k43k....
....kkkk....
...kwWWgk...
...kWWWgk...
..kwYyyyok..
..kYyyyyok..
..kYwyyyok..
..kyyyyook..
..kyyyoo9k..
..kkooo9kk..
...kkkkkk...`),
  tinder: art(`
.....Y......
...y.yY..y..
....yYwY....
...yYwwYy...
.kkkkkkkkkk.
kt44444443k.
k433333332k.
kkkkkykkkkk.
krrrrYrrrRk.
krRRRyRRRRk.
kRRRRRRRR8k.
.kkkkkkkkk..`),
  wood: art(`
............
....kkkkkk..
...k443332k.
..ktsk3222k.
..kstk22kkk.
.kkkkkk4332k
k4433ktsk22k
kt4333stk22k
kkkkkkkkkkk.
k4rrr433ktsk
k3RRR332kstk
.kkkkkkkkkk.`),
  ration: art(`
............
...kkkkkk...
..kYtttt4k..
.kYtYttYt4k.
.ktttYttt4k.
.kt44444443k
.kkeekeekek.
kwWrrrrrrWgk
.kkYkYYkYkk.
.kt4444443k.
..k333333k..
...kkkkkk...`),
  jerky: art(`
............
.kkk........
krrRkkk.....
krsrRrRkk...
kRrRrrsrRk..
.kRrsrRrrRk.
..kRrRrrsrRk
...kkRrrRrRk
.kkk.kkRRRk.
krsrkk.kkk..
kRRrRRk.....
.kkkkk......`),
  water: WATER,
  emptyBag: art(`
............
.....kkk....
.....k3k....
....kk4kk...
...k22222k..
...kWgggGk..
..kWgGggGGk.
..kgGgggGGk.
..kggGgGGKk.
.kgggGGGGKk.
.kGGGKKKKKk.
..kkkkkkkk..`),
  herb: art(`
.....kkk....
.kk.keek.kk.
keekkeEkkeek
keeekeEkeeEk
.keeeeEeeEk.
..kkeeEeEk..
.kkeeeEEkkk.
keeeEkEEeeEk
.kkkkkEkkkk.
....krrrk...
.....kEk....
.....kkk....`),
  tea: art(`
...w..w.....
....w..w....
...w..w.....
............
.kkkkkkkkk..
kWeeeeeeWkk.
kwWEEEEWgk.k
kwwWWWWggk.k
.kwwWWWgk.k.
.kwwWWggkk..
..kwWWgk....
...kkkk.....`),
  cloak: art(`
....kkkk....
...kpvvvk...
..kpvkkvVk..
..kvkkkkVk..
.kkvvYyvVkk.
kpvvvkkvvvVk
kvvVvkkvVvVk
kvvVvkkvVvVk
kvvVvkkvVvVk
kvVVvkkvVVVk
kVVVkkkkVVVk
.kkkk..kkkk.`),
  mantle: art(`
....kkkk....
...kwwWWk...
..kwWkkWgk..
..kWkkkkgk..
.kkwwooWgkk.
kwwWWkkWWggk
kwWcWkkWcWgk
kwWWWkkWWWgk
kwWcWkkWcWgk
kWWWgkkWWggk
kgggkkkkgggk
.kkkk..kkkk.`),
  crystal: art(`
.....kk.....
....kwpk....
....kwpvk...
.kk.kwpvk...
kwpkkwpvkkk.
kwpvkwpvkwpk
kpvvkwpvkpvk
kpvVkppvkpVk
.kvVkpvVkVVk
.kkVvvvVVVk.
..k1VVVV1k..
...kkkkkk...`),
  coin: art(`
............
...kkkkkk...
..kYYYyyok..
.kYyyyyyook.
.kYyykkyoo9k
kYyykyykoo9k
kYyykyykoo9k
.kyyykkyoo9k
.kyyyyyoo99k
..koooo999k.
...kkkkkkk..
............`),
  fossil: art(`
...kkkkkk...
.kkttttt4kk.
kttt4334tt4k
ktt4ttt34t4k
kt4t444t3t4k
kt3t4kt43t3k
kt3t3tt43t3k
ktt3t4433t3k
k4tt33334t3k
.k44tttt433k
..kk333333k.
....kkkkkk..`),
  pearl: art(`
............
....kkkkk...
..kkcCCcbkk.
..kcCwwCcbk.
.kcCwwCCcbBk
.kcCwCCccbBk
.kcCCCcccbBk
.kcccccbbbBk
.kbccbbbbB6k
..kbbbbBB6k.
...kkBB66k..
.....kkkk...`),
  opal: art(`
............
...kkkkkk...
..kYYyoork..
.kYwYyoorrk.
kYYYykoorrRk
kyyykYyorrRk
.kookyoorRk.
..koooorrRk.
...koorrRk..
....korRk...
.....kRk....
......k.....`),
  relic: art(`
..k..kk..k..
.kYkkYykkyk.
.kYyYyyyyok.
kkYyyyyyyokk
kYykkyykkyok
kykCbkkCbkok
.kykkyykkok.
.kyyyookyok.
.kyYkkkkook.
..kyYwYYok..
...koooo9k..
....kkkkk...`),
};

const SPEAKER = art(`
............
.....kk.....
....kwk..k..
...kwWk.k.k.
kkkwWWk..k.k
kwwWWWk.k.kk
kWWWWgk.k.kk
kkkWWgk..k.k
...kWgk.k.k.
....kgk..k..
.....kk.....
............`);

export const SOUND_ART = {
  on: SPEAKER.map((row) => row.slice(0, 7) + row.slice(7).replace(/k/g, "y")),
  off: art(`
............
.....kk.....
....kgk.....
...kgGk.....
kkkgGGkr...r
kggGGGk.r.r.
kGGGGGk..r..
kkkGGGk.r.r.
...kGGkr...r
....kGk.....
.....kk.....
............`),
};

export const STAT_ART: Record<Stat, Art> = {
  food: art(`
......kkkk..
.....k4ts4k.
....k4tss43k
....k44t443k
....k344433k
.....k3333k.
....kkkkkk..
...kwWk.....
.kkwWk......
kwwWk.......
kWwk........
.kk.........`),
  water: art(`
.....kk.....
.....kk.....
....kcbk....
....kbbk....
...kcbbBk...
...kcbbBk...
..kcbbbbBk..
.kbcbbbbB6k.
.kbcbbbbB6k.
.kbbbbbBB6k.
..kBBBB66k..
...kkkkkk...`),
  strength: art(`
..kkkk......
.krrrrk.....
kr4kkkk.....
krsssk......
kssssk......
.kss4k.kkk..
.kss4kksssk.
.kssssssss4k
.kssssssss4k
.k4sssss44k.
..k444444k..
...kkkkkk...`),
  spirit: art(`
............
...kkkkkk...
..kwwwwwwk..
.kwwvvvvwwk.
kwwvpkkvVwwk
kwwvkkwkVwwk
kWwvkkkkVwWk
kWwvvkkVVwWk
.kWWVVVVWWk.
..kgWWWWgk..
...kkkkkk...
............`),
};

const CAVE = art(`
....kkkkk...
..kk34443kk.
.k344433343k
.k443kkk344k
k443k000k343
k43k00000k34
k43k00000k34
k33k00000k33
k34k00000k43
k43k00000k34
k3kk00000kk3
kkkkkkkkkkkk`);

/** 洞口图标，各用本洞的岩石颜色。 */
export const CAVE_ART: Record<CaveId, Art> = {
  limestone: CAVE,
  ice: recolor(CAVE, { "3": "B", "4": "c" }),
  hot: recolor(CAVE, { "3": "R", "4": "o" }),
};
