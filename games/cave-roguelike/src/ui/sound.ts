import { create } from "zustand";
import { SoundEngine, type Cue } from "../audio/engine";
import type { AmbienceId } from "../audio/sounds";
import { loadSound, MAX_VOLUME, saveSound, type SoundSettings } from "../save/settings";

const engine = new SoundEngine();

const apply = (s: SoundSettings) => engine.setVolumes({ effects: s.effects / MAX_VOLUME, ambience: s.ambience / MAX_VOLUME, muted: s.muted });

interface SoundUi extends SoundSettings {
  change: (patch: Partial<SoundSettings>) => void;
}

export const useSound = create<SoundUi>()((set, get) => ({
  ...loadSound(window.localStorage),
  change: (patch) => {
    set(patch);
    const { effects, ambience, muted } = get();
    apply({ effects, ambience, muted });
    saveSound(window.localStorage, { effects, ambience, muted });
    engine.unlock();
  },
}));

export const toggleMute = () => useSound.getState().change({ muted: !useSound.getState().muted });

/** 按住方向键顶着墙时不要连响。 */
const COOLDOWN: Partial<Record<Cue["id"], number>> = { bump: 330, denied: 330 };
const lastPlayed = new Map<Cue["id"], number>();

export function playCues(cues: readonly Cue[]): void {
  const now = performance.now();
  engine.play(
    cues.filter(({ id }) => {
      if (now - (lastPlayed.get(id) ?? -Infinity) < (COOLDOWN[id] ?? 0)) return false;
      lastPlayed.set(id, now);
      return true;
    }),
  );
}

export const setAmbience = (wanted: Partial<Record<AmbienceId, number>>) => engine.setAmbience(wanted);

/** 接上全局的声音开关：首次点击或按键后才出声，M 键静音，切到后台暂停。返回清理函数。 */
export function connectSound(): () => void {
  apply(useSound.getState());
  const unlock = () => engine.unlock();
  const onKey = (e: KeyboardEvent) => {
    unlock();
    // 在输入框里打字母 M 不算静音。
    if (e.target instanceof HTMLInputElement && e.target.type === "text") return;
    if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleMute();
  };
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element).closest?.("button")) playCues([{ id: "click" }]);
  };
  const onHide = () => engine.setHidden(document.hidden);
  window.addEventListener("pointerdown", unlock, true);
  // 触屏要等手指抬起，浏览器才允许出声。
  window.addEventListener("pointerup", unlock, true);
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("click", onClick, true);
  document.addEventListener("visibilitychange", onHide);
  return () => {
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("pointerup", unlock, true);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("click", onClick, true);
    document.removeEventListener("visibilitychange", onHide);
  };
}
