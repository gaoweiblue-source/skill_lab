import { MAX_VOLUME } from "../save/settings";
import { SOUND_ART } from "../render/icons";
import { spriteUrl } from "../render/sprite-url";
import { Dialog } from "./parts";
import { playCues, toggleMute, useSound } from "./sound";

const Speaker = ({ muted }: { muted: boolean }) => <img className="icon" src={spriteUrl(muted ? SOUND_ART.off : SOUND_ART.on)} alt="" draggable={false} />;

/** 一键静音。图标形状和文字都会变，不只靠颜色。 */
export function MuteButton() {
  const muted = useSound((s) => s.muted);
  return (
    <button title={muted ? "打开声音" : "静音"} aria-pressed={muted} aria-label="静音" onClick={toggleMute}>
      <kbd>M</kbd>
      <Speaker muted={muted} />
    </button>
  );
}

function Volume({ label, value, onChange, onDone }: { label: string; value: number; onChange: (value: number) => void; onDone?: () => void }) {
  return (
    <label className="volume">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={MAX_VOLUME}
        step={1}
        value={value}
        style={{ "--fill": `${(value / MAX_VOLUME) * 100}%` } as React.CSSProperties}
        onChange={(e) => {
          onChange(Number(e.target.value));
          onDone?.();
        }}
      />
      <b>{value}</b>
    </label>
  );
}

export function SoundPanel({ onClose }: { onClose: () => void }) {
  const { effects, ambience, muted, change } = useSound();
  return (
    <Dialog title="声音" onClose={onClose}>
      <button className={muted ? "sound-switch" : "sound-switch on"} autoFocus aria-pressed={!muted} onClick={toggleMute}>
        <Speaker muted={muted} /> {muted ? "已静音，点这里打开" : "声音已打开"}
      </button>
      <Volume label="音效" value={effects} onChange={(v) => change({ effects: v })} onDone={() => playCues([{ id: "pick" }])} />
      <Volume label="环境声" value={ambience} onChange={(v) => change({ ambience: v })} />
      <p className="dim">{typeof AudioContext === "undefined" ? "这个浏览器不支持网页声音，只能静音游玩。" : "随时按 M 静音。设置会记住。"}</p>
    </Dialog>
  );
}
