import { CAVE_IDS, type CaveId } from "../data/caves";

/** 地图生成规则的版本。只要同一种子会生成不同的图，就必须加 1；测试里的地图指纹会提醒。 */
export const MAP_VERSION = 1;

const LETTERS: Record<CaveId, string> = { limestone: "L", ice: "I", hot: "H" };
/** 去掉了容易看错的 I、L、O、U。 */
const DIGITS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const SEED_DIGITS = 7;
export const MAX_SEED = 0xffffffff;

export type SeedError = "format" | "typo" | "version" | "range";
export type ParsedSeed = { ok: true; seed: number; /** 纯数字种子不带洞窟。 */ cave: CaveId | null } | { ok: false; error: SeedError };

/** 模 31 的加权和：抄错一个字、相邻两个字写反基本都能发现。 */
const checksum = (cave: CaveId, digits: string): string =>
  DIGITS[[...digits].reduce((sum, c, i) => sum + DIGITS.indexOf(c) * (i + 2), CAVE_IDS.indexOf(cave) * 11 + 5) % 31];

export function formatSeed(cave: CaveId, seed: number): string {
  let rest = seed >>> 0;
  let digits = "";
  for (let i = 0; i < SEED_DIGITS; i++) {
    digits = DIGITS[rest % 32] + digits;
    rest = Math.floor(rest / 32);
  }
  const version = DIGITS[MAP_VERSION];
  return `${LETTERS[cave]}${version}-${digits}-${checksum(cave, version + digits)}`;
}

/** 读懂玩家输入的种子；空白返回 null。大小写、空格、横线和全角字符都不计较。 */
export function parseSeed(text: string): ParsedSeed | null {
  const raw = text.normalize("NFKC").toUpperCase().replace(/[\s\-—–_]/g, "");
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const seed = Number(raw);
    return seed <= MAX_SEED ? { ok: true, seed, cave: null } : { ok: false, error: "range" };
  }
  const cave = CAVE_IDS.find((id) => LETTERS[id] === raw[0]);
  const code = raw.slice(1).replace(/O/g, "0").replace(/[IL]/g, "1");
  if (!cave || code.length !== SEED_DIGITS + 2 || [...code].some((c) => !DIGITS.includes(c))) return { ok: false, error: "format" };
  if (checksum(cave, code.slice(0, -1)) !== code.at(-1)) return { ok: false, error: "typo" };
  if (DIGITS.indexOf(code[0]) !== MAP_VERSION) return { ok: false, error: "version" };
  const seed = [...code.slice(1, -1)].reduce((n, c) => n * 32 + DIGITS.indexOf(c), 0);
  return seed <= MAX_SEED ? { ok: true, seed, cave } : { ok: false, error: "typo" };
}
