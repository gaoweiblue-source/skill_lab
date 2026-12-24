import { useLayout } from "./layout";
import { useGame } from "./store";

const KEYS = [
  ["E", "拾取、查看、取水、上下层"],
  ["C", "扎营"],
  ["B", "背包"],
  ["L", "开关灯"],
  ["F", "举火"],
  ["Q", "等一回合"],
  ["1", "口粮"],
  ["2", "水"],
  ["3", "草药"],
  ["4", "苦茶"],
  ["5", "肉干"],
  ["H", "帮助"],
  ["J", "图鉴"],
  ["M", "静音"],
];

export function HelpText() {
  const touch = useLayout((s) => s.touch);
  const { guide, restartGuide, run } = useGame();
  const story = !!run?.story;
  const keys = story ? [...KEYS.filter(([key]) => key !== "J"), ["R", "拼合"], ["V", "装备"], ["6", "药膏"], ["7", "热菌汤"], ["8", "炖锅"]] : KEYS;
  const fresh = !guide.off && !guide.done.length;
  return (
    <>
      <dl className="help">
        <dt>生存</dt>
        <dd>食物、水、力量、精神，任何一项归零就会死。走得越远、天气越极端、背得越重，掉得越快。</dd>
        <dt>移动</dt>
        <dd>
          {touch
            ? "点探索过的地面，或点小地图，会自动走过去。方向键点一下走一格，按住连走。"
            : "方向键或 WASD；也可以点击探索过的格子，或点右上角的小地图自动走过去。"}
        </dd>
        <dt>危险</dt>
        <dd>裂纹、薄冰和喷口都看得见，绕开或等一等。走到边上会停下，再走一步才会踩进去。</dd>
        <dt>野兽</dt>
        <dd>没法打，只能绕开、举火吓退或硬闯。它们怕篝火。</dd>
        {story ? (
          <>
            <dt>装备</dt>
            <dd>灯要拿在手里才亮。身上穿的不占背包格，重量算一半；手里拿的算全重。在空地上换一件花 1 回合。装备页里能直接拼下一档。</dd>
            <dt>拼合</dt>
            <dd>捡到的东西可以两两拼合，在空地上花 1 回合。拼不成不会少东西。</dd>
            <dt>倒下</dt>
            <dd>阿棠会背你回去。装备和地图都在，这一趟捡的东西掉在原地，下次能捡回来。</dd>
          </>
        ) : (
          <>
            <dt>余火</dt>
            <dd>每次探险都会带回余火，走得越深越多，失败也算。攒够了会解锁新的物品和洞窟。</dd>
          </>
        )}
        {!touch && (
          <>
            <dt>操作</dt>
            <dd>
              {keys.map(([key, text]) => (
                <span key={key}>
                  <kbd>{key}</kbd> {text}
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
      <button disabled={fresh} onClick={restartGuide}>
        {fresh ? "新手引导已打开，进洞后会提示" : "重新开启新手引导"}
      </button>
    </>
  );
}
