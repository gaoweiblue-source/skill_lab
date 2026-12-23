import type { GameEvent, Reject, Stat } from "../core/types";
import { ITEMS, type ItemId } from "../data/items";

export const STAT_NAMES: Record<Stat, string> = { food: "食物", water: "水", strength: "力量", spirit: "精神" };

export const CAUSE_TEXT: Record<Stat, string> = {
  food: "食物耗尽，饿倒在洞里。",
  water: "水喝光了，渴死在洞里。",
  strength: "力量耗尽，再也迈不动一步。",
  spirit: "精神崩溃，迷失在黑暗里。",
};

const LOW_TEXT: Record<Stat, string> = {
  food: "肚子饿得发慌。",
  water: "喉咙干得冒烟。",
  strength: "两腿发软，该扎营了。",
  spirit: "心神不宁，需要光和休息。",
};

const REJECT_TEXT: Partial<Record<Reject, string>> = {
  nothing: "这里没什么可做的。",
  tooHeavy: "背包装不下了，先丢点东西。",
  noItem: "已经用完了。",
  noLamp: "没带油灯。",
  noOil: "没有灯油了。",
  noTent: "没有可用的帐篷。",
  noFire: "生火需要柴捆和火绒盒。",
  badSpot: "出入口和水源处不行，换个地方。",
  statFull: "现在用不上。",
};

export type Tone = "plain" | "good" | "bad";
export interface Message {
  text: string;
  tone: Tone;
}

const USED_TEXT: Partial<Record<ItemId, string>> = { ration: "吃掉一份口粮", water: "喝掉一袋水", herb: "嚼了一株草药" };

const say = (text: string, tone: Tone = "plain"): Message => ({ text, tone });

export function describe(event: GameEvent): Message | null {
  switch (event.type) {
    case "rejected": {
      const text = REJECT_TEXT[event.reason];
      return text ? say(text, "bad") : null;
    }
    case "found":
      if (event.what === "down") return say("发现了向下的通道。", "good");
      if (event.what === "spring") return say("听到水声，前面有水源。", "good");
      if (event.what === "up") return null;
      return say(`看到了${ITEMS[event.what].name}。`, "good");
    case "picked":
      return say(event.item === "relic" ? "拿到遗物了！现在活着走回洞口。" : `捡起${ITEMS[event.item].name} ×${event.count}。`, "good");
    case "used":
      return say(`${USED_TEXT[event.item] ?? "用掉一件东西"}，${STAT_NAMES[event.stat]} +${event.gain}。`);
    case "dropped":
      return say(`丢下一件${ITEMS[event.item].name}。`);
    case "filled":
      return say(`灌满了 ${event.count} 个水袋。`, "good");
    case "drank":
      return say(`喝了个够，水 +${event.gain}。`, "good");
    case "layer":
      return say(`来到第 ${event.layer} 层。`);
    case "lamp":
      return say(event.on ? "点亮油灯。" : "熄灭油灯，省点油。");
    case "oilAdded":
      return say(`给油灯添了一瓶油，还剩 ${event.left} 瓶。`);
    case "oilOut":
      return say("灯灭了，四周一片漆黑。", "bad");
    case "camped":
      if (event.tent && event.fire) return say("支起帐篷，守着篝火睡了一觉。", "good");
      if (event.tent) return say("在帐篷里歇了一觉。", "good");
      if (event.fire) return say("靠着篝火打了个盹。", "good");
      return say("裹紧衣服，勉强睡了一会儿。");
    case "wornOut":
      return say(`${ITEMS[event.item].name}用坏了。`, "bad");
    case "low":
      return say(LOW_TEXT[event.stat], "bad");
    case "moved":
    case "died":
    case "escaped":
      return null;
  }
}
