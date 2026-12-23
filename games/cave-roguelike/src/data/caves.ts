export type CaveId = "limestone" | "ice";

export interface CaveDef {
  name: string;
  desc: string;
  baseTemp: number;
  tempPerLayer: number;
}

export const LAYERS = 3;

/** 机器人走完全程的步数中位数，备包界面用作参照。 */
export const TYPICAL_STEPS = 340;

export const CAVES: Record<CaveId, CaveDef> = {
  limestone: { name: "溶洞", desc: "温度宜人，难在黑暗和路远。适合第一次下洞。", baseTemp: 14, tempPerLayer: -1 },
  ice: { name: "冰窟", desc: "越深越冷，食物和力量掉得很快。注意保暖。", baseTemp: -2, tempPerLayer: -5 },
};

export const CAVE_IDS = Object.keys(CAVES) as CaveId[];

export const layerTemp = (cave: CaveId, layer: number): number =>
  CAVES[cave].baseTemp + CAVES[cave].tempPerLayer * (layer - 1);
