export const ATTR_IDS = ["leg", "body", "nerve", "craft"] as const;
export type AttrId = (typeof ATTR_IDS)[number];
export type Attrs = Record<AttrId, number>;

export const ATTR_MAX = 4;
export const NO_ATTRS: Attrs = { leg: 0, body: 0, nerve: 0, craft: 0 };

/** 故事模式里属性和装备的数值。肉鸽模式不读这里。 */
export const GEAR = {
  /** 每级脚力：开始吃力的负重多几 kg，疲劳多走几步才加满。 */
  legLoad: 1,
  legFatigue: 15,
  bodyWeather: 0.08,
  nerveCalm: 0.06,
  craftRest: 0.06,
  /** 巧手每几级，帐篷每趟多用一次。 */
  craftPerTent: 2,
  strapLoad: 2.5,
  minerSight: 5,
  glowSight: 3,
  glowDark: 1.8,
  everOil: 2,
  undyingOil: 4,
  /** 灯里养着火心的火，冷处体感高几度。 */
  emberWarmth: 6,
  /** 扶着老岑走：像多背了几 kg，吃喝也得分他一份。 */
  cenLoad: 14,
  cenShare: 2,
  /** 挂在灯盔上的灯比拿在手里照得近几格。 */
  hookSightLoss: 1,
  /** 带着护身符，精神低于这个数才会看见幻觉。 */
  charmPhantom: 15,
  smokeRange: 5,
  /** 每凿一次花的力量。 */
  pickEffort: 6,
} as const;

const percent = (n: number) => `${Math.round(n * 100)}%`;

export interface AttrDef {
  name: string;
  /** 一句话说明它管什么。 */
  about: string;
  /** 某一级的实际效果。 */
  effect: (level: number) => string;
}

export const ATTRS: Record<AttrId, AttrDef> = {
  leg: { name: "脚力", about: "能多背，走久了不容易累", effect: (n) => `负重 ${12 + n * GEAR.legLoad} kg 起才吃力，疲劳积累慢 ${n * GEAR.legFatigue} 步` },
  body: { name: "体质", about: "冷热的地方少掉食物和水", effect: (n) => `冷热的额外消耗 -${percent(n * GEAR.bodyWeather)}` },
  nerve: { name: "胆识", about: "精神掉得慢", effect: (n) => `精神消耗 -${percent(n * GEAR.nerveCalm)}` },
  craft: { name: "巧手", about: "扎营恢复得多", effect: (n) => `扎营恢复 +${percent(n * GEAR.craftRest)}${n >= GEAR.craftPerTent ? `，帐篷多用 ${Math.floor(n / GEAR.craftPerTent)} 次` : ""}` },
};
