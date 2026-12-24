import { useState } from "react";
import { cluesFor, recipeOf, recipeText } from "../core/craft";
import { ALL_ITEM_IDS, ITEMS, type ItemId } from "../data/items";
import { RECIPES, type Recipe, type RecipeId } from "../data/recipes";
import { describeItem, Dialog, ItemIcon } from "./parts";
import { playCues } from "./sound";

interface Props {
  /** 手边有多少；不限量的写 Infinity。 */
  count: (id: ItemId) => number;
  known: readonly RecipeId[];
  /** 现在为什么不能拼；能拼就返回 null。 */
  blocked: (r: Recipe) => string | null;
  /** 这个地方根本不能拼东西。 */
  note?: string;
  onCombine: (a: ItemId, b: ItemId) => void;
  onClose: () => void;
}

const pairOf = (a: ItemId, b: ItemId) => [a, b].sort().join("+");
/** 这次打开网页以来试过、拼不成的组合。 */
const tried = new Set<string>();

export function Craft({ count, known, blocked, note, onCombine, onClose }: Props) {
  const [[a, b], setPair] = useState<[ItemId | null, ItemId | null]>([null, null]);
  const [said, setSaid] = useState<{ text: string; item?: ItemId; bad?: boolean } | null>(null);
  const have = (id: ItemId | null) => (id && count(id) > 0 ? id : null);
  const first = have(a);
  const second = first && have(b) && (b !== first || count(first) > 1) ? b : null;
  const recipe = first && second ? recipeOf(first, second) : undefined;
  const sure = recipe && known.includes(recipe.id);
  const failed = first && second ? tried.has(pairOf(first, second)) : false;
  const clues = first ? cluesFor(first, known) : [];
  const learned = RECIPES.filter((r) => known.includes(r.id));
  const canMake = (r: Recipe) => count(r.a) > 0 && count(r.b) > 0;

  const pick = (id: ItemId) => {
    setSaid(null);
    if (!first || second) setPair([id, null]);
    else if (id === first && count(id) < 2) setPair([null, null]);
    else setPair([first, id]);
  };
  const combine = (x: ItemId, y: ItemId) => {
    const r = recipeOf(x, y);
    const why = r && blocked(r);
    if (!r || why) {
      if (!r) tried.add(pairOf(x, y));
      playCues([{ id: "denied" }]);
      return setSaid({ text: why ?? "拼不到一块儿。东西都还在，一样没少。", bad: true });
    }
    onCombine(x, y);
    playCues([{ id: "craft" }]);
    setPair([null, null]);
    setSaid({ text: `${known.includes(r.id) ? "拼成了" : "拼出了新东西："}${ITEMS[r.id].name}。${ITEMS[r.id].desc}${r.note ? `。${r.note}` : ""}`, item: r.id });
  };
  const slot = (id: ItemId | null, clear: () => void) =>
    id ? (
      <button className="cell big" aria-label={`拿开${ITEMS[id].name}`} onClick={clear}>
        <ItemIcon item={id} big />
      </button>
    ) : (
      <span className="cell big empty" />
    );

  return (
    <Dialog title="拼合台" onClose={onClose} wide>
      <div className="craft">
        <section>
          {note && <p className="bad">{note}</p>}
          <div className="bench">
            {slot(first, () => setPair([null, null]))}
            <b>+</b>
            {slot(second, () => setPair([first, null]))}
            <b>=</b>
            {sure ? (
              <span className="cell big">
                <ItemIcon item={recipe.id} big />
              </span>
            ) : (
              <span className="cell big empty">{first && second ? "？" : ""}</span>
            )}
            <button className="primary" disabled={!first || !second || failed} onClick={() => combine(first!, second!)}>
              {sure ? "拼合" : failed ? "试过了" : "试着拼"}
            </button>
          </div>
          <div className="craft-note" aria-live="polite">
            {said ? (
              <p className={said.bad ? "bad" : "good"}>
                {said.item && <ItemIcon item={said.item} />} {said.text}
              </p>
            ) : sure ? (
              <p>
                {ITEMS[recipe.id].name}：{ITEMS[recipe.id].desc}
                {recipe.note && <span className="hot"> {recipe.note}</span>}
              </p>
            ) : first ? (
              <>
                <p>
                  {ITEMS[first].name}：{describeItem(first, true)}
                </p>
                {clues.length > 0 ? (
                  <p className="dim">
                    还有 {clues.length} 种拼法没找到：{clues.join("；")}。
                  </p>
                ) : (
                  <p className="dim">{RECIPES.some((r) => r.a === first || r.b === first) ? "它的拼法都找到了。" : "眼下拼不出什么。"}</p>
                )}
              </>
            ) : (
              <p className="dim">挑两样东西放在一起试试，拼不成什么都不会少。点一样东西看线索。</p>
            )}
          </div>
          <div className="goods">
            {ALL_ITEM_IDS.filter((id) => count(id) > 0).map((id) => (
              <button key={id} className={`cell${id === first || id === second ? " on" : ""}`} aria-label={`放上${ITEMS[id].name}`} aria-pressed={id === first || id === second} title={`${ITEMS[id].name}：${describeItem(id, true)}`} onClick={() => pick(id)}>
                <ItemIcon item={id} />
                {Number.isFinite(count(id)) && <b>{count(id)}</b>}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>
            会拼的 {learned.length}/{RECIPES.length}
          </h3>
          <ul className="recipes">
            {learned.map((r) => (
              <li key={r.id}>
                <ItemIcon item={r.id} />
                <div>
                  <b>{ITEMS[r.id].name}</b>
                  <small>
                    {recipeText(r)}
                    {r.hot && "，要火"}
                  </small>
                </div>
                <button aria-label={`拼一个${ITEMS[r.id].name}`} disabled={!canMake(r)} onClick={() => combine(r.a, r.b)}>
                  拼
                </button>
              </li>
            ))}
            {!learned.length && <li className="dim">还一样都不会。</li>}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}
