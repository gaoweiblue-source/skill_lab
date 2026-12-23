import { isUnlocked, type Progress } from "../core/meta";
import { parseSeed, type SeedError } from "../core/seed";
import { CAVES } from "../data/caves";

const ERRORS: Record<SeedError, string> = {
  format: "认不出这个种子。应该像 L1-0K7QM2D-X，或是一串数字。",
  typo: "有字抄错了，对照原文再看看。",
  version: "这个种子来自别的版本，这里生成不出同一张图。",
  range: "数字太大，最多到 4294967295。",
};

/** 种子输入框下面的说明；bad 时不能进洞。 */
export function seedNote(text: string, progress: Progress): { text: string; bad: boolean } {
  const parsed = parseSeed(text);
  if (!parsed) return { text: "不填就随机。填别人给的种子，走同一张图。", bad: false };
  if (!parsed.ok) return { text: ERRORS[parsed.error], bad: true };
  if (parsed.cave && !isUnlocked(progress, parsed.cave)) return { text: `这是${CAVES[parsed.cave].name}的种子，那里还没解锁。`, bad: true };
  return { text: parsed.cave ? `认出来了：${CAVES[parsed.cave].name}的一张固定地图。` : "数字种子，用在上面选的洞窟里。", bad: false };
}

/** 复制文字；浏览器不让用剪贴板接口时退回旧办法，都不行就返回 false。 */
export async function copyText(text: string, field: HTMLInputElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    field.focus();
    field.setSelectionRange(0, text.length);
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}
