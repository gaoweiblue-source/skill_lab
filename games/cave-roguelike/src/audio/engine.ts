import { AMBIENCES, SOUNDS, type AmbienceId, type SoundId } from "./sounds";
import { caveEcho, noiseBuffer, playSound, startBed, type Desk } from "./synth";

export interface Volumes {
  /** 0 到 1。 */
  effects: number;
  ambience: number;
  muted: boolean;
}

export interface Cue {
  id: SoundId;
  gain?: number;
  /** 晚多少秒响。 */
  delay?: number;
}

const FADE = 0.8;
/** 总音量；后面有压限器防止破音。 */
const MASTER = 1.6;

interface Playing {
  volume: GainNode;
  timers: Set<number>;
  stops: (() => void)[];
}

/**
 * 声音总控。浏览器要等用户点击或按键后才允许出声，所以那时才创建音频设备；
 * 在此之前、以及设备不可用时，所有调用都安静地跳过，绝不影响游戏。
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private desk: Desk | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private ambience: GainNode | null = null;
  private failed = false;
  private volumes: Volumes = { effects: 1, ambience: 1, muted: false };
  private readonly playing = new Map<AmbienceId, Playing>();
  private wanted: Partial<Record<AmbienceId, number>> = {};

  /** 在用户的点击或按键里调用；可以重复调用。 */
  unlock(): void {
    if (this.failed || this.volumes.muted || document.hidden) return;
    this.attempt(() => {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state !== "running") this.wake();
    });
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    this.attempt(() => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master!.gain.setTargetAtTime(volumes.muted ? 0 : MASTER, now, 0.02);
      this.effects!.gain.setTargetAtTime(volumes.effects ** 1.6, now, 0.02);
      this.ambience!.gain.setTargetAtTime(volumes.ambience ** 1.6, now, 0.05);
      if (volumes.muted) this.stopAmbience();
      else this.wake();
    });
  }

  play(cues: readonly Cue[]): void {
    this.attempt(() => {
      const { ctx, desk, volumes } = this;
      if (!ctx || !desk || ctx.state !== "running" || volumes.muted || !volumes.effects) return;
      for (const { id, gain = 1, delay = 0 } of cues) playSound(desk, SOUNDS[id], gain, ctx.currentTime + 0.005 + delay);
    });
  }

  /** 切换环境声；数值是各层的响度，没列出的淡出。 */
  setAmbience(wanted: Partial<Record<AmbienceId, number>>): void {
    this.wanted = wanted;
    this.attempt(() => this.syncAmbience());
  }

  /** 页面切到后台时停下，回来再继续。 */
  setHidden(hidden: boolean): void {
    this.attempt(() => {
      if (!this.ctx) return;
      if (hidden) this.ctx.suspend().catch(() => {});
      else if (!this.volumes.muted) this.wake();
    });
  }

  private attempt(run: () => void): void {
    try {
      run();
    } catch (error) {
      // 声音只是点缀，设备出错时停用声音，游戏照常。
      this.failed = true;
      console.warn("声音不可用，已停用。", error);
    }
  }

  private build(): void {
    if (typeof AudioContext === "undefined") {
      this.failed = true;
      return;
    }
    const ctx = new AudioContext();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    this.master = ctx.createGain();
    this.master.connect(limiter).connect(ctx.destination);
    this.effects = ctx.createGain();
    this.ambience = ctx.createGain();
    const echo = caveEcho(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 1.4;
    echo.connect(wet).connect(this.effects);
    this.effects.connect(this.master);
    this.ambience.connect(this.master);
    this.desk = { ctx, noise: noiseBuffer(ctx), dry: this.effects, echo };
    this.ctx = ctx;
    this.setVolumes(this.volumes);
  }

  private wake(): void {
    // 浏览器仍不允许时 resume 会被拒绝或一直等待，下次点击再试。
    this.ctx!
      .resume()
      .then(() => this.attempt(() => this.syncAmbience()))
      .catch(() => {});
  }

  private syncAmbience(): void {
    const { ctx, volumes } = this;
    if (!ctx || ctx.state !== "running" || volumes.muted) return;
    for (const id of [...this.playing.keys()]) if (!this.wanted[id]) this.fadeOut(id);
    for (const [id, level] of Object.entries(this.wanted) as [AmbienceId, number][]) {
      if (!this.playing.has(id)) this.playing.set(id, this.start(id));
      this.playing.get(id)!.volume.gain.setTargetAtTime(level, ctx.currentTime, FADE / 2);
    }
  }

  private start(id: AmbienceId): Playing {
    const { ctx, desk } = this;
    const volume = ctx!.createGain();
    volume.gain.value = 0;
    volume.connect(this.ambience!);
    // 响动的回声也归环境音量管，所以单独接一条回声。
    const echo = caveEcho(ctx!);
    echo.connect(volume);
    const local: Desk = { ...desk!, dry: volume, echo };
    const { beds, events } = AMBIENCES[id];
    const timers = new Set<number>();
    for (const { sound, every, gain } of events) {
      const schedule = () => {
        const timer = window.setTimeout(
          () => {
            timers.delete(timer);
            this.attempt(() => {
              if (ctx!.state === "running") playSound(local, SOUNDS[sound], gain * (0.6 + Math.random() * 0.4), ctx!.currentTime + 0.01);
            });
            schedule();
          },
          (every[0] + Math.random() * (every[1] - every[0])) * 1000,
        );
        timers.add(timer);
      };
      schedule();
    }
    return { volume, timers, stops: beds.map((bed) => startBed(local, bed, volume)) };
  }

  private fadeOut(id: AmbienceId): void {
    const { volume, timers, stops } = this.playing.get(id)!;
    this.playing.delete(id);
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
    volume.gain.cancelScheduledValues(0);
    volume.gain.setTargetAtTime(0, this.ctx!.currentTime, FADE / 4);
    window.setTimeout(() => {
      for (const stop of stops) stop();
      volume.disconnect();
    }, FADE * 2000);
  }

  private stopAmbience(): void {
    for (const id of [...this.playing.keys()]) this.fadeOut(id);
  }
}
