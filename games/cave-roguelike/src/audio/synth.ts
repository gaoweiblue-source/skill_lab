import type { Bed, Layer, Sound } from "./sounds";

/** 播放需要的几样东西。实时播放和离线检测响度共用。 */
export interface Desk {
  ctx: BaseAudioContext;
  noise: AudioBuffer;
  /** 直达声和回声的入口。 */
  dry: AudioNode;
  echo: AudioNode;
}

export function noiseBuffer(ctx: BaseAudioContext, seconds = 3): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** 洞穴回声：一段逐渐变暗的衰减噪声。 */
export function caveEcho(ctx: BaseAudioContext): ConvolverNode {
  const seconds = 1.9;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.5 - 0.42 * t);
      data[i] = smooth * (1 - t) ** 3 * (i < ctx.sampleRate * 0.012 ? 0 : 1);
    }
  }
  const node = ctx.createConvolver();
  node.buffer = buffer;
  return node;
}

function playLayer({ ctx, noise }: Desk, layer: Layer, out: AudioNode, start: number, pitch: number): void {
  const { from, to = from, at = 0, attack = 0.002, decay, gain } = layer;
  const t0 = start + at;
  const end = t0 + attack + decay;
  const slide = (param: AudioParam) => {
    param.setValueAtTime(from * pitch, t0);
    if (to !== from) param.exponentialRampToValueAtTime(to * pitch, end);
  };

  let source: AudioScheduledSourceNode;
  let tail: AudioNode;
  if (layer.wave === "noise") {
    const node = ctx.createBufferSource();
    node.buffer = noise;
    node.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = layer.filter ?? "bandpass";
    filter.Q.value = layer.q ?? 1;
    slide(filter.frequency);
    node.connect(filter);
    node.start(t0, Math.random() * noise.duration);
    source = node;
    tail = filter;
  } else {
    const node = ctx.createOscillator();
    node.type = layer.wave;
    slide(node.frequency);
    node.start(t0);
    source = node;
    tail = node;
    if (layer.cut) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = layer.cut;
      node.connect(filter);
      tail = filter;
    }
  }

  const volume = ctx.createGain();
  volume.gain.setValueAtTime(0.0001, t0);
  volume.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  volume.gain.exponentialRampToValueAtTime(0.0001, end);
  tail.connect(volume).connect(out);
  source.stop(end + 0.02);
}

export function playSound(desk: Desk, sound: Sound, gain: number, start: number): void {
  const { ctx } = desk;
  const pitch = 1 + (Math.random() * 2 - 1) * (sound.vary ?? 0);
  const out = ctx.createGain();
  out.gain.value = gain * (sound.level ?? 1);
  out.connect(desk.dry);
  if (sound.echo) {
    const send = ctx.createGain();
    send.gain.value = sound.echo;
    out.connect(send).connect(desk.echo);
  }
  for (const layer of sound.layers) playLayer(desk, layer, out, start, pitch);
}

/** 开始一条循环底噪，返回停止函数。 */
export function startBed({ ctx, noise }: Desk, bed: Bed, out: AudioNode): () => void {
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = bed.filter;
  filter.frequency.value = bed.freq;
  filter.Q.value = bed.q;
  const volume = ctx.createGain();
  volume.gain.value = bed.gain;
  const sway = ctx.createOscillator();
  sway.frequency.value = bed.sway;
  const swing = (depth: number, param: AudioParam) => {
    const amount = ctx.createGain();
    amount.gain.value = depth;
    sway.connect(amount).connect(param);
  };
  swing(bed.swell, volume.gain);
  if (bed.sweep) swing(bed.sweep, filter.frequency);
  source.connect(filter).connect(volume).connect(out);
  source.start(0, Math.random() * noise.duration);
  sway.start();
  return () => {
    source.stop();
    sway.stop();
  };
}
