import type { CaveId } from "../data/caves";

/** 精灵用色。键是像素字符画里的字符，"." 为透明。 */
export const INK: Record<string, string> = {
  k: "#1a1420",
  K: "#3a2e3f",
  s: "#e8b98a",
  S: "#b87d5b",
  h: "#5a3a28",
  r: "#c04a35",
  R: "#7e2a2a",
  o: "#e06a2b",
  y: "#f2a541",
  Y: "#ffe08a",
  w: "#f4efe4",
  W: "#b9b3ae",
  g: "#7a7480",
  G: "#4d4756",
  b: "#4f8fd0",
  B: "#2d5a94",
  c: "#a5e0f0",
  n: "#8a5a34",
  N: "#5f3b26",
  e: "#6faa4c",
  E: "#3f7038",
  t: "#d9a05b",
  T: "#a86f3c",
  v: "#8d6bd0",
  V: "#5a3f96",
  p: "#d3b8f5",
};

export interface CavePalette {
  floor: string;
  floorLight: string;
  floorDark: string;
  top: string;
  topLight: string;
  face: string;
  faceDark: string;
  edge: string;
}

export const CAVE_PALETTES: Record<CaveId, CavePalette> = {
  limestone: {
    floor: "#5f5047",
    floorLight: "#74634f",
    floorDark: "#4a3e3a",
    top: "#3a3036",
    topLight: "#4b3f45",
    face: "#8f7961",
    faceDark: "#64533f",
    edge: "#bda481",
  },
  ice: {
    floor: "#48698c",
    floorLight: "#6c96b5",
    floorDark: "#385272",
    top: "#263457",
    topLight: "#344a7a",
    face: "#8fc4dc",
    faceDark: "#4f7fa6",
    edge: "#d9f4f8",
  },
  hot: {
    floor: "#6b4a3f",
    floorLight: "#8f6248",
    floorDark: "#523531",
    top: "#3b2229",
    topLight: "#532f33",
    face: "#a35a3c",
    faceDark: "#6e3630",
    edge: "#e0a066",
  },
};
