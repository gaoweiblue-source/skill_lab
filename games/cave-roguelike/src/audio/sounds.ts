/** 一层声音：一段振荡或噪声，配上起音、衰减和滤波。频率单位 Hz，时间单位秒。 */
export interface Layer {
  wave: "sine" | "triangle" | "square" | "sawtooth" | "noise";
  /** 起止频率；噪声用它作滤波的中心频率。 */
  from: number;
  to?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  /** 噪声的滤波方式和锐度；振荡器给了 cut 才过低通。 */
  filter?: BiquadFilterType;
  q?: number;
  cut?: number;
}

export interface Sound {
  layers: readonly Layer[];
  /** 送进洞穴回声的比例。 */
  echo?: number;
  /** 每次播放音高随机浮动多少，免得重复的脚步显得机械。 */
  vary?: number;
  /** 整体响度修正。窄带噪声滤波后很轻，按实测响度补回来。 */
  level?: number;
}

const chime = (notes: readonly number[], gap: number, decay: number, gain: number, wave: Layer["wave"] = "triangle"): Layer[] =>
  notes.map((from, i) => ({ wave, from, at: i * gap, attack: 0.004, decay, gain }));

const step = (from: number, decay: number, gain: number, q = 0.9): Layer => ({ wave: "noise", from, to: from * 0.6, decay, gain, filter: "bandpass", q });

const define = <K extends string>(sounds: Record<K, Sound>) => sounds;

/** 全部音效都由代码合成，没有外部音频文件。 */
export const SOUNDS = define({
  // 脚步：泥地闷，冰面脆，热岩沙沙响。
  stepLimestone: { layers: [step(420, 0.07, 0.5), { wave: "sine", from: 120, to: 60, decay: 0.06, gain: 0.35 }], echo: 0.15, vary: 0.18 },
  stepIce: { level: 1.4, layers: [step(2600, 0.05, 0.28, 1.4), step(5200, 0.03, 0.12, 2), { wave: "sine", from: 190, to: 110, decay: 0.04, gain: 0.22 }], echo: 0.3, vary: 0.2 },
  stepHot: { layers: [step(900, 0.09, 0.36, 0.7), step(1900, 0.05, 0.14), { wave: "sine", from: 95, to: 55, decay: 0.06, gain: 0.35 }], echo: 0.12, vary: 0.18 },
  bump: { layers: [{ wave: "sine", from: 110, to: 55, decay: 0.09, gain: 0.5 }, step(300, 0.05, 0.3)], echo: 0.2 },

  // 界面与物品
  click: { layers: [{ wave: "square", from: 520, to: 380, decay: 0.035, gain: 0.12, cut: 1800 }] },
  denied: { layers: [{ wave: "square", from: 170, decay: 0.07, gain: 0.14, cut: 900 }, { wave: "square", from: 130, at: 0.09, decay: 0.1, gain: 0.14, cut: 900 }] },
  pick: { layers: chime([523, 784], 0.055, 0.14, 0.26), echo: 0.2 },
  treasure: { layers: chime([784, 988, 1175, 1568], 0.06, 0.24, 0.22), echo: 0.45 },
  relic: {
    level: 0.7,
    layers: [...chime([392, 523, 659, 784, 1047], 0.13, 0.7, 0.24), { wave: "sine", from: 98, attack: 0.05, decay: 1.6, gain: 0.35 }],
    echo: 0.6,
  },
  // 拼合：两声金属轻碰，接一个上行的和音。
  craft: { layers: [step(3200, 0.04, 0.35, 2), { ...step(2400, 0.05, 0.35, 2), at: 0.11 }, ...chime([523, 659, 880], 0.07, 0.35, 0.2).map((l) => ({ ...l, at: l.at! + 0.2 }))], echo: 0.35 },
  page: { level: 2.5, layers: [step(1800, 0.09, 0.3, 0.7), { ...step(2600, 0.06, 0.2, 0.8), at: 0.06 }], echo: 0.1, vary: 0.1 },
  hook: { level: 1.5, layers: [{ wave: "noise", from: 700, to: 2200, attack: 0.12, decay: 0.2, gain: 0.35, filter: "bandpass", q: 1.5 }, { ...step(3000, 0.06, 0.5, 2.5), at: 0.34 }, { wave: "triangle", from: 1100, to: 900, at: 0.34, decay: 0.25, gain: 0.2 }], echo: 0.6 },
  // 骨镐：三下敲击，最后一下带着碎裂声。
  chip: {
    level: 1.6,
    layers: [
      ...[0, 0.26, 0.52].flatMap((at): Layer[] => [{ ...step(2300, 0.05, 0.5, 2.2), at }, { wave: "triangle", from: 760, to: 420, at, decay: 0.09, gain: 0.3 }]),
      { wave: "noise", from: 1500, to: 380, at: 0.58, attack: 0.02, decay: 0.55, gain: 0.45, filter: "bandpass", q: 0.7 },
    ],
    echo: 0.5,
  },
  // 爆破筒：引线嘶一声，然后炸开，碎石滚落。
  blast: {
    layers: [
      { wave: "noise", from: 3600, to: 5200, attack: 0.02, decay: 0.35, gain: 0.16, filter: "bandpass", q: 1.4 },
      { wave: "sine", from: 130, to: 30, at: 0.4, attack: 0.005, decay: 0.7, gain: 0.8 },
      { wave: "noise", from: 900, to: 70, at: 0.4, attack: 0.005, decay: 1.1, gain: 0.8, filter: "lowpass", q: 0.7 },
      ...[0.75, 0.9, 1.1, 1.35].map((at): Layer => ({ ...step(800, 0.09, 0.3), at })),
    ],
    echo: 0.6,
  },
  // 拆解：两下松扣，和音往下走，和拼合正好相反。
  split: { layers: [{ ...step(2600, 0.05, 0.35, 2) }, { ...step(1900, 0.05, 0.3, 2), at: 0.13 }, ...chime([784, 587, 440], 0.08, 0.3, 0.17).map((l) => ({ ...l, at: l.at! + 0.18 }))], echo: 0.3 },
  smoke: { level: 1.6, layers: [{ wave: "noise", from: 900, to: 260, attack: 0.08, decay: 0.8, gain: 0.45, filter: "bandpass", q: 0.6 }], echo: 0.3 },
  hush: { layers: chime([392, 330, 262, 196], 0.28, 0.9, 0.16, "sine"), echo: 0.8 },
  drop: { layers: [step(700, 0.1, 0.4), { wave: "sine", from: 150, to: 70, decay: 0.1, gain: 0.4 }], echo: 0.15 },
  eat: { level: 4, layers: [0, 0.12, 0.25].map((at) => ({ ...step(1300, 0.06, 0.4, 1.2), at })), vary: 0.1 },
  drink: { layers: [0, 0.13, 0.26].map((at) => ({ wave: "sine", from: 260, to: 520, at, attack: 0.02, decay: 0.08, gain: 0.32 })), vary: 0.08 },
  fill: { layers: [{ wave: "noise", from: 500, to: 1500, attack: 0.05, decay: 0.55, gain: 0.35, filter: "bandpass", q: 2.5 }, { wave: "sine", from: 220, to: 640, attack: 0.05, decay: 0.5, gain: 0.16 }], echo: 0.25 },
  herb: { layers: [step(2100, 0.07, 0.3), ...chime([440, 587, 698], 0.08, 0.22, 0.18, "sine")], echo: 0.2 },
  lampOn: { level: 1.5, layers: [{ wave: "noise", from: 3200, decay: 0.03, gain: 0.35, filter: "highpass" }, { wave: "noise", from: 300, to: 900, at: 0.04, attack: 0.05, decay: 0.28, gain: 0.4, filter: "bandpass", q: 0.8 }], echo: 0.1 },
  lampOff: { level: 2.5, layers: [{ wave: "noise", from: 1500, to: 250, attack: 0.02, decay: 0.2, gain: 0.35, filter: "bandpass", q: 0.8 }], echo: 0.15 },
  oil: { layers: [{ wave: "sine", from: 330, to: 210, decay: 0.09, gain: 0.25 }, { wave: "sine", from: 300, to: 190, at: 0.11, decay: 0.1, gain: 0.25 }] },
  oilOut: { layers: [{ wave: "noise", from: 1200, to: 150, attack: 0.02, decay: 0.7, gain: 0.35, filter: "bandpass", q: 0.8 }, { wave: "triangle", from: 220, to: 110, attack: 0.02, decay: 0.8, gain: 0.25 }], echo: 0.5 },
  camp: {
    layers: [
      { wave: "noise", from: 700, attack: 0.03, decay: 0.18, gain: 0.3, filter: "bandpass" },
      { wave: "noise", from: 400, to: 1000, at: 0.22, attack: 0.08, decay: 0.5, gain: 0.35, filter: "bandpass", q: 0.7 },
      ...chime([262, 330, 392, 330, 262], 0.24, 0.6, 0.15, "sine").map((l) => ({ ...l, at: l.at! + 0.4 })),
    ],
    echo: 0.4,
  },
  descend: { level: 2, layers: [0, 0.14, 0.28].map((at, i) => ({ ...step(420 - i * 70, 0.09, 0.45), at })).concat([{ wave: "noise", from: 260, to: 90, at: 0.35, attack: 0.2, decay: 0.9, gain: 0.5, filter: "lowpass", q: 0.7 }]), echo: 0.5 },
  ascend: { level: 3.5, layers: [0, 0.14, 0.28].map((at, i) => ({ ...step(300 + i * 80, 0.09, 0.45), at })), echo: 0.4 },

  // 发现与警告
  found: { layers: chime([659, 880], 0.09, 0.2, 0.14, "sine"), echo: 0.4 },
  warning: { layers: [{ wave: "triangle", from: 233, decay: 0.16, gain: 0.32 }, { wave: "triangle", from: 220, at: 0.15, decay: 0.3, gain: 0.32 }], echo: 0.35 },
  low: { level: 0.7, layers: [0, 0.2, 0.62, 0.82].map((at, i) => ({ wave: "sine", from: i % 2 ? 58 : 68, to: 42, at, attack: 0.01, decay: 0.15, gain: i % 2 ? 0.6 : 0.8 })) },
  roused: {
    layers: [
      { wave: "sawtooth", from: 95, to: 58, attack: 0.05, decay: 0.65, gain: 0.45, cut: 620 },
      { wave: "sawtooth", from: 101, to: 61, attack: 0.05, decay: 0.65, gain: 0.35, cut: 520 },
      { wave: "noise", from: 480, to: 240, attack: 0.05, decay: 0.6, gain: 0.3, filter: "bandpass", q: 1.4 },
    ],
    echo: 0.4,
  },
  scuttle: { level: 5, layers: [0, 0.045, 0.1, 0.15].map((at) => ({ ...step(1700, 0.025, 0.3, 2), at })), echo: 0.25, vary: 0.2 },
  bats: { level: 4, layers: [0, 0.06, 0.12, 0.19, 0.25].map((at, i) => ({ ...step(900 + i * 120, 0.035, 0.22, 1.2), at })).concat([{ wave: "sine", from: 5200, to: 4300, at: 0.08, attack: 0.004, decay: 0.05, gain: 0.04 }]), echo: 0.4, vary: 0.2 },
  shaken: { layers: chime([440, 554], 0.12, 0.3, 0.16, "sine"), echo: 0.3 },
  flare: { layers: [{ wave: "noise", from: 300, to: 2600, attack: 0.03, decay: 0.5, gain: 0.6, filter: "bandpass", q: 0.6 }, { wave: "sine", from: 90, to: 45, decay: 0.3, gain: 0.5 }], echo: 0.35 },
  yelp: { layers: [{ wave: "sawtooth", from: 330, to: 170, at: 0.12, attack: 0.02, decay: 0.25, gain: 0.22, cut: 1100 }], echo: 0.4 },

  // 受伤
  rockfall: {
    layers: [
      { wave: "noise", from: 420, to: 90, attack: 0.02, decay: 0.9, gain: 0.8, filter: "lowpass", q: 0.8 },
      ...[0.12, 0.2, 0.31, 0.42].map((at): Layer => ({ wave: "sine", from: 120 - at * 90, to: 40, at, decay: 0.16, gain: 0.6 })),
      ...[0.15, 0.27, 0.4, 0.55].map((at): Layer => ({ ...step(1100 - at * 900, 0.08, 0.4), at })),
    ],
    echo: 0.45,
  },
  iceBreak: {
    level: 2.4,
    layers: [
      ...[0, 0.03, 0.07, 0.13].map((at, i): Layer => ({ ...step(4200 - i * 500, 0.06, 0.4, 2.2), at })),
      { wave: "triangle", from: 1900, to: 700, decay: 0.12, gain: 0.22 },
      { wave: "noise", from: 900, to: 260, at: 0.14, attack: 0.03, decay: 0.6, gain: 0.55, filter: "bandpass", q: 0.7 },
    ],
    echo: 0.5,
  },
  creak: { level: 2, layers: [{ wave: "sawtooth", from: 310, to: 240, attack: 0.03, decay: 0.16, gain: 0.12, cut: 1400 }, { wave: "sawtooth", from: 270, to: 350, at: 0.16, attack: 0.03, decay: 0.2, gain: 0.12, cut: 1500 }], echo: 0.5, vary: 0.15 },
  steam: { layers: [{ wave: "noise", from: 2600, to: 1300, attack: 0.03, decay: 0.75, gain: 0.5, filter: "bandpass", q: 0.5 }, { wave: "noise", from: 160, attack: 0.03, decay: 0.5, gain: 0.5, filter: "lowpass" }], echo: 0.25 },
  bubble: { layers: [0, 0.09, 0.17, 0.3, 0.38].map((at, i) => ({ wave: "sine", from: 170 + (i % 3) * 60, to: 330 + (i % 3) * 90, at, attack: 0.01, decay: 0.07, gain: 0.3 })), echo: 0.25, vary: 0.15 },
  bite: { layers: [step(1500, 0.05, 0.5, 1.2), { wave: "sawtooth", from: 170, to: 70, attack: 0.01, decay: 0.25, gain: 0.45, cut: 800 }, { wave: "sine", from: 140, to: 50, decay: 0.15, gain: 0.6 }], echo: 0.25 },
  phantomSteps: { level: 5, layers: [0, 0.38, 0.78].map((at) => ({ ...step(350, 0.09, 0.4), at })), echo: 0.9, vary: 0.1 },
  phantomLight: { layers: chime([1245, 1175], 0.16, 0.6, 0.09, "sine"), echo: 0.9 },
  voice: { layers: [196, 233, 294].map((from, i) => ({ wave: "sine", from, to: from * 1.02, at: i * 0.12, attack: 0.25, decay: 1.1, gain: 0.16 })), echo: 0.9 },

  // 结局
  died: { layers: [294, 262, 220, 147].map((from, i) => ({ wave: "triangle", from, at: i * 0.26, attack: 0.02, decay: i === 3 ? 1.5 : 0.5, gain: 0.3 })), echo: 0.6 },
  escaped: { layers: [...chime([392, 494, 587, 784], 0.16, 0.5, 0.24), ...chime([392, 587, 784, 988], 0, 1.8, 0.12).map((l) => ({ ...l, at: 0.68 }))], echo: 0.5 },

  // 环境里零星的响动
  drip: { layers: [{ wave: "sine", from: 900, to: 1500, attack: 0.003, decay: 0.06, gain: 0.3 }, { wave: "sine", from: 620, to: 1000, at: 0.07, attack: 0.003, decay: 0.05, gain: 0.14 }], echo: 0.9, vary: 0.35 },
  iceCrack: { layers: [{ wave: "triangle", from: 1300, to: 180, decay: 0.16, gain: 0.2 }, step(3000, 0.05, 0.2, 2)], echo: 0.9, vary: 0.4 },
  gurgle: { layers: [0, 0.12, 0.2].map((at, i) => ({ wave: "sine", from: 90 + i * 30, to: 190 + i * 40, at, attack: 0.015, decay: 0.12, gain: 0.35 })), echo: 0.4, vary: 0.3 },
  crackle: { level: 3.5, layers: [step(2400, 0.018, 0.5, 1.4), { ...step(3600, 0.012, 0.3, 1.8), at: 0.03 }], vary: 0.5 },
});

export type SoundId = keyof typeof SOUNDS;

/** 持续的底噪：循环噪声过滤波，音量缓慢起伏。 */
export interface Bed {
  filter: BiquadFilterType;
  freq: number;
  q: number;
  gain: number;
  /** 起伏的速度（Hz）、音量幅度和滤波频率幅度。 */
  sway: number;
  swell: number;
  sweep?: number;
}

export interface Ambience {
  beds: readonly Bed[];
  /** 随机出现的响动，every 是间隔秒数的范围。 */
  events: readonly { sound: SoundId; every: readonly [number, number]; gain: number }[];
}

export const AMBIENCES = {
  // 溶洞：低沉的空响，远近不一的滴水。
  limestone: {
    beds: [
      { filter: "lowpass", freq: 170, q: 0.7, gain: 0.5, sway: 0.07, swell: 0.12 },
      { filter: "bandpass", freq: 420, q: 1.2, gain: 0.07, sway: 0.11, swell: 0.04, sweep: 90 },
    ],
    events: [
      { sound: "drip", every: [1.2, 4.5], gain: 0.55 },
      { sound: "drip", every: [3, 9], gain: 0.25 },
    ],
  },
  // 冰窟：忽高忽低的风，偶尔一声冰裂。
  ice: {
    beds: [
      { filter: "bandpass", freq: 620, q: 5, gain: 0.55, sway: 0.09, swell: 0.3, sweep: 220 },
      { filter: "bandpass", freq: 1150, q: 9, gain: 0.3, sway: 0.053, swell: 0.2, sweep: 260 },
      { filter: "lowpass", freq: 240, q: 0.6, gain: 0.2, sway: 0.13, swell: 0.08 },
    ],
    events: [{ sound: "iceCrack", every: [6, 16], gain: 0.4 }],
  },
  // 热泉：地底的隆隆声、蒸汽和咕嘟的泥泡。
  hot: {
    beds: [
      { filter: "lowpass", freq: 95, q: 1.1, gain: 0.9, sway: 0.17, swell: 0.25 },
      { filter: "bandpass", freq: 3200, q: 0.6, gain: 0.035, sway: 0.06, swell: 0.025 },
    ],
    events: [
      { sound: "gurgle", every: [0.8, 3.2], gain: 0.45 },
      { sound: "gurgle", every: [2.5, 7], gain: 0.25 },
    ],
  },
  fire: {
    beds: [{ filter: "bandpass", freq: 480, q: 0.6, gain: 0.16, sway: 0.7, swell: 0.05, sweep: 120 }],
    events: [
      { sound: "crackle", every: [0.08, 0.5], gain: 0.35 },
      { sound: "crackle", every: [0.5, 1.8], gain: 0.8 },
    ],
  },
} satisfies Record<string, Ambience>;

export type AmbienceId = keyof typeof AMBIENCES;
