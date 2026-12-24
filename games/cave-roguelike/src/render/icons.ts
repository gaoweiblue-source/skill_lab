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

const MINER_LAMP = art(`
....kkkk....
...k4..4k...
...kkkkkk...
..kWggggGkk.
..kYwwykCck.
.kkYwwyCwwck
.kkyYYoCwwck
..koyyokCck.
..kWggggGkk.
..kgGGGGKk..
..kgGGGGKk..
..kkkkkkkk..`);

const TENT = art(`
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
kkkkkkkkkkkk`);

const TEA = art(`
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
...kkkk.....`);

const PAGE = art(`
..kkkkkkk...
.ktttttttk..
.kt44444tk..
.kttttrttkk.
.kt4ttrrttk.
.kttroyrttk.
.kt4royrt4k.
.kttkrrkttk.
.ktttkkttk..
.kt444tkk...
.ktttk.k....
..kkkk......`);

const HAT = art(`
............
............
....kkkk....
..kk4444kk..
.k44ttt433k.
.k4tt444333k
k4444443333k
kkkkkkkkkkkk
kttttttttttk
.kk3kkkk3kk.
..kk....kk..
............`);

const LAMP_HELM = art(`
....kkkk....
...kyYYyk...
...kyYwok...
..kkkkkkkk..
.kk4WggG4kk.
.k4tkGGk33k.
k44ttkk4333k
kkkkkkkkkkkk
kGgggggggGGk
.kk3kkkk3kk.
..kk....kk..
............`);

const LINEN = art(`
............
..kkk..kkk..
.ktwwkkwwtk.
ktwwwkkwwwtk
kttwwwwwwttk
kkkkwwwwkkkk
...kwttwk...
...kwwwwk...
...kwwwwk...
...ktwwtk...
...kkkkkk...
............`);

const FUR = art(`
............
..kkkkkkkk..
.ktwtkktwtk.
k4ttwttwtt4k
k444ktwk4443
k43k4tw4k34k
kkkk4tw4kkkk
...k4tw4k...
...k3tw3k...
..kwtttttk..
..kkkkkkkk..
............`);

const WRAPS = art(`
............
.kkkk..kkkk.
.ktwtk.ktwtk
.kWttk.kWttk
.ktwtk.ktwtk
.kttWk.kttWk
.kwttk.kwttk
.ktwtk.ktwtk
.kWttk.kWttk
.k4ttk.k4ttk
.kkkkk.kkkkk
............`);

const GREAVES = art(`
............
.kkkk..kkkk.
.k44k..k44k.
kgWggkkgWggk
k4tt3kk4tt3k
k4t43kk4t43k
kgGGGkkgGGGk
k4t43kk4t43k
k4433kk4433k
kgGGGkkgGGGk
.kkkk..kkkk.
............`);

const STAFF = art(`
.........kk.
........kwtk
.......ktttk
.......k4tk.
......k4tk..
.....k43k...
....kk3kk...
...k4tk.....
...k3k......
..k43k......
.k3k........
.kk.........`);

const IRON_STAFF = art(`
........kkk.
.......kWwgk
.......kgWGk
.......kgGk.
......k4tk..
.....k43k...
....kk3kk...
...k4tk.....
...k3k......
..kgGk......
.kWgk.......
.kkk........`);

const WARMER = art(`
............
....kkkk....
...k4..4k...
...k....k...
..kkkkkkkk..
.kgWWwWggGk.
kgWoykkyogGk
kWgkkggkkGGk
kgGoyggyoGKk
.kgGGGGGGKk.
..kkkkkkkk..
............`);

const BOOTS = art(`
............
.kkkk.kkkk..
.kt4k.kt4k..
.k44k.k44k..
.k43k.k43k..
.k43k.k43k..
.k43kkk43kk.
.k4433k4433k
.k3333k3333k
.kGGGGkGGGGk
.kkkkkkkkkkk
............`);

const CRAMPONS = art(`
............
.kkkk.kkkk..
.kt4k.kt4k..
.k44k.k44k..
.kggk.kggk..
.k43k.k43k..
.k43kkk43kk.
.k4433k4433k
.kWggWkWggWk
.kwkwkkwkwkk
.k.k.k.k.k..
............`);

const FRAME = art(`
..k......k..
.ktk....ktk.
.k4kkkkkk4k.
.k4t4444t4k.
.k4kk33kk4k.
.k4k3tt3k4k.
.k4kk33kk4k.
.k4t4444t4k.
.k4kggggk4k.
.k4kkkkkk4k.
.k3k....k3k.
..k......k..`);

/** 12 × 12 物品图标，光从左上来。 */
export const ITEM_ART: Record<ItemId, Art> = {
  tent: TENT,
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
  tea: TEA,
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
  // ---- 故事模式
  rope: art(`
............
...kkkkkk...
..ktt4tt4k..
.kt4kkkk44k.
.k4kttt4k4k.
.ktkt44tk4k.
.k4k4tt4k3k.
.kt4kkkk43k.
..k4t4t43kk.
...kkkkkk4k.
........k4tk
.........kk.`),
  iron: art(`
............
......kkkk..
.....kwWWgk.
....kwWWgGk.
...kwWWgGk..
..kwWWgGGk..
..kWWgGGk...
.kwWgGgk....
.kWgGGk.....
kWgGGkk.....
kkGkk.......
.kk.........`),
  hide: art(`
.kk......kk.
k43kkkkkk34k
.k44t44t43k.
..kt4444tk..
..k4t44t4k..
..k444444k..
..k4t44t3k..
..k444443k..
.k44t44433k.
k443k33k334k
.kkk.kk.kkk.
............`),
  glowcap: art(`
....kkkk....
..kkcCCckk..
.kcCwCCCcbk.
kcCCCCwCccbk
kbcCcccccbBk
.kkbbbbbBkk.
...kkWWkk...
....kwWk....
....kwWk.kk.
..kkkwWkkcbk
.kcbkwWgkWk.
..kk.kkkkkk.`),
  moss: art(`
............
..k..kk..k..
.kek.kek.ek.
..kEkekkkE..
.kkeEeEekek.
keEkeEekEeEk
kEe4Ee4eEe4k
k4E4e4E4e43k
.k3434343k..
..kkkkkkkk..
............
............`),
  wax: art(`
............
.....kkk....
...kkYwtk...
..kYwYtt4k..
.kYwYttt4k..
.kYYttt44kk.
kYtttt44ktk.
kttt4444kttk
kt444433kkkk
.k3333kkk...
..kkkk......
............`),
  grapple: art(`
...k....k...
..kWk..kWk..
.kwk.kk.kgk.
.kWk.kk.kgk.
.kWgkwWkgGk.
..kWgWWgGk..
...kkWgkk...
....kWgk....
...kkttk....
..kt4kk4tk..
..k4tt44kk..
...kkkkk....`),
  strap: art(`
............
...kkkkkk...
..k444443k..
.k43kkkk33k.
.k4k....k3k.
.k4k....k3k.
.k4k....k3k.
kyyyk...k3k.
kykyk..k33k.
kyyykkk33k..
.kkk44433k..
...kkkkkk...`),
  rig: art(`
..k....k....
.kWk..kgk.kk
.kWgkkgGkk4k
..kWWggkk43k
...kWgkk43k.
...kttk43k..
.k44k43k4k..
.k4kk3k.k4k.
kyyykk..k3k.
kykykkkk33k.
kyyyk44433k.
.kkkkkkkkk..`),
  lens: art(`
....kkkk....
..kkWWggkk..
.kWgkkkkgGk.
.kgkCwcckGk.
kWkCwCccbkGk
kgkwCcccbkGk
kgkCccccbkGk
kgkccccbbkGk
.kgkcbbbkGk.
.kGgkkkkGGk.
..kkGGGGkk..
....kkkk....`),
  waxBrick: art(`
............
............
.kkkkkkkkkk.
kYtYeYtYEttk
kteYttEYte4k
ktYtEtYtet4k
kkkkkkkkkkkk
k4E44e44433k
k44e44E4433k
.kkkkkkkkkk.
............
............`),
  salve: art(`
............
...kkkkkk...
..kt4444tk..
..kkkkkkkk..
..kwWWWgGk..
.kwWeeeegGk.
.kWeeYeeEGk.
.kWeeeeEEGk.
.kWgeEEEgGk.
.kggGGGGGKk.
..kkkkkkkk..
............`),
  soup: art(`
...w..w..w..
..w..w..w...
...w..w..w..
............
.kkkkkkkkkk.
k4oyCoyoyo3k
k4yoocyoCy3k
kt4oyoyoc43k
.kt4444443k.
..kt44433k..
...k3333k...
....kkkk....`),
  stew: art(`
....w..w....
...w..w.....
..kkkkkkkk..
.kWggggggGk.
kkkrooeorkkk
kWkorreookGk
kkWggggggGkk
.kWggGGGGGk.
.kgGGGGGGKk.
.kgGGGGGKKk.
..kGGGGKKk..
...kkkkkk...`),
  notebook: art(`
............
..kkkkkkkk..
.kR99999RRk.
.kR9tttt9Rk.
.kR9t11t9Rk.
.kR9tttt9Rk.
.kR99999RRk.
.kR9RRRR9Rk.
.k8RRRRRRRk.
.kkwWwWwWwk.
.k88888888k.
..kkkkkkkk..`),
  rubbing: art(`
..kkkkkkkk..
.kWwwwwwwWk.
.kkkkkkkkkk.
..kKKwKKKk..
..kKwKwwKk..
..kKKKwKKk..
..kKwwKwKk..
..kKKwKKKk..
..kKwKKwKk..
.kkkkkkkkkk.
.kWwwwwwWgk.
..kkkkkkkk..`),
  glowBag: recolor(WATER, { b: "C", c: "w", B: "c", 6: "b", 2: "c" }),
  minerLamp: MINER_LAMP,
  everLamp: recolor(MINER_LAMP, { g: "y", W: "Y", G: "o", K: "9" }),
  sulfur: art(`
............
.....kkk....
....kYYyk...
...kYwYyok..
..kkYYyyok..
.kYkyyyook..
kYwYkyook.kk
kYYyykkkkkYk
kyyyyokyyYyk
kyyyookyyook
.koook.koook
..kkk...kkk.`),
  pick: art(`
..kkkkkk....
.kwwwWWwkk..
kwWkkkkWWwk.
kWk..kgkkWwk
kk..kGgWk.kk
...k3kGk....
..k43k.kk...
..k3k.......
.k43k.......
.k3k........
k43k........
kkk.........`),
  charm: art(`
...k....k...
..k4k..k4k..
..k4k..k4k..
...k4kk4k...
....kkkk....
...kyyyyk...
..kyYkkyok..
.kyYkpvkyok.
.kyykvVkook.
..kyykkook..
...koooook..
....kkkkk...`),
  offering: art(`
....kttk....
...kt..tk...
..kkkkkkkk..
.kYyyyyyyok.
.kykyyyykok.
..kkkkkkkk..
.kYyykkyyok.
.kyyykkyyok.
..kkkkkkkk..
...kYyyok...
...kyoook...
....kkkk....`),
  smoke: art(`
......g.g...
.....g.g....
......g.g...
.....kkkk...
....k4334k..
.kkkkkkkkk..
kEeEEeEeEEk.
keEeyEeEeEk.
kEeEEeEyEEk.
kEEeEeEEeEk.
.kEEEEEEEk..
..kkkkkkk...`),
  blast: art(`
.........yY.
........yrk.
.......k4k..
.....kkk4k..
....kWggkk..
...kWggGGk..
..kWrrgGk...
.kWgrrGk....
kWggGGk.....
kggGGk......
.kGGk.......
..kk........`),
  incense: art(`
...g........
..g...g.....
...g.g...g..
..g...g.g...
...r..r..r..
...4..4..4..
...3..3..3..
.kk3kk3kk3k.
kyYyyyyyyyok
.kyoooooook.
..kkoooookk.
...kkkkkkk..`),
  toolbox: art(`
............
...kkkkkk...
..kg....gk..
..kgkkkkgk..
kkkkkkkkkkkk
kRRRRRRRRRRk
krrrkyykrrrk
kkkkkYykkkkk
kRRRkkkkRRRk
kRRRRRRRRRRk
k8888888888k
kkkkkkkkkkkk`),
  luda: art(`
...kkkkkk...
..kgWWWWgk..
.kgWWWWWWgk.
.kkkkkkkkkk.
.kssssssssk.
.kskssssksk.
.kssss4sssk.
.kWWkkkkWWk.
.kWWWWWWWWk.
..kWgWWgWk..
...kWWWWk...
....kkkk....`),
  brokenLamp: art(`
....kkkk....
...kk..kk...
...kk..kk...
..kkkkkkkk..
..kGgggGGk..
..kkkk.kkk..
..kccbk.bk..
..kcbk.bBk..
..kbk.kbBk..
..kk.kBBBk..
.kGgk.kgGGk.
.kkkkk.kkkk.`),
  warmTent: recolor(TENT, { t: "p", 4: "v", 3: "V" }),
  coldWater: recolor(WATER, { b: "c", c: "w", B: "b" }),
  clearTea: recolor(TEA, { 4: "c", 3: "b", 2: "B", t: "C" }),
  pageOne: PAGE,
  pageTwo: recolor(PAGE, { r: "B", o: "c", y: "C" }),
  hat: HAT,
  lampHelm: LAMP_HELM,
  linen: LINEN,
  iceShirt: recolor(LINEN, { w: "C", t: "c" }),
  furCoat: FUR,
  jadeCoat: recolor(FUR, { "4": "9", "3": "R", t: "y", w: "Y" }),
  wraps: WRAPS,
  greaves: GREAVES,
  staff: STAFF,
  ironStaff: IRON_STAFF,
  warmer: WARMER,
  boots: BOOTS,
  cramponBoots: CRAMPONS,
  frame: FRAME,
  cenLamp: art(`
....kkkk....
...k4..4k...
...kkkkkk...
..kWggggGk..
..kbck.bBk..
..kckk.bBk..
..kbckkbBk..
..kkkkkkkk..
..k4kk4kk3k.
..kgGGGGKk..
..kgGGGGKk..
..kkkkkkkk..`),
  shade: art(`
............
....kkkk....
...kCcyYk...
..kCcbyyok..
..kcbkkyok..
.kCck..kyok.
.kcbk..kyok.
.kcbk..ko9k.
.kbBk..ko9k.
.kbbBkko99k.
..kkkkkkkk..
............`),
  undying: art(`
....kkkk....
...k4..4k...
...kkkkkk...
..kCcwYyYk..
.kCckYYkyok.
.kcbYwwYyok.
.kcbYwwYoo9k
.kbBkyykoo9k
..kBbkko99k.
..kkkkkkkk..
..kgGGGGKk..
..kkkkkkkk..`),
  cen: art(`
...kkkkkk...
..kWWwwWWk..
.kWwWWWWwWk.
.kWWssssWWk.
.kWssssssWk.
.kskssssksk.
.kssss4sssk.
.k4ssssss4k.
..kWkkkkWk..
..kgWWWWgk..
...kgWWgk...
....kkkk....`),
  tag: art(`
....k..k....
....kggk....
..kkkkkkkk..
.k4ttttt43k.
.kt4422443k.
.kt2222223k.
.kt4444443k.
.kt4244243k.
.kt2444423k.
.k43333332k.
..kkkkkkkk..
............`),
  pageThree: recolor(PAGE, { r: "E", o: "e", y: "Y" }),
  letter: art(`
............
............
.kkkkkkkkkk.
kwWwwwwwwWwk
kwwWwwwwWwwk
kwwwWwwWwwwk
kwwwwWWwwwwk
kwwwwwwwwwwk
kwKKKKwwkkkk
kwwwwwwk....
.kkkkkkk....
............`),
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
