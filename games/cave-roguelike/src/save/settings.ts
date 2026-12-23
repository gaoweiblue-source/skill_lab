import type { Store } from "./save";

/** 声音设置，音量 0 到 10。 */
export interface SoundSettings {
  effects: number;
  ambience: number;
  muted: boolean;
}

const KEY = "cave-roguelike/settings";
export const MAX_VOLUME = 10;
export const DEFAULT_SOUND: SoundSettings = { effects: 7, ambience: 6, muted: false };

const isVolume = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_VOLUME;

export function loadSound(store: Store): SoundSettings {
  try {
    const { effects, ambience, muted } = JSON.parse(store.getItem(KEY) ?? "{}") as Partial<SoundSettings>;
    return {
      effects: isVolume(effects) ? effects : DEFAULT_SOUND.effects,
      ambience: isVolume(ambience) ? ambience : DEFAULT_SOUND.ambience,
      muted: typeof muted === "boolean" ? muted : DEFAULT_SOUND.muted,
    };
  } catch {
    return DEFAULT_SOUND;
  }
}

export function saveSound(store: Store, settings: SoundSettings): void {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch {
    // 记不住就下次重新调。
  }
}
