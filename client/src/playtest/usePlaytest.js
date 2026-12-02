import { useCallback, useMemo, useReducer } from "react";
import {
  adjustLife,
  bottomCard,
  createRng,
  draw,
  keepHand,
  moveCard,
  mulligan,
  newGame,
  nextTurn,
  shuffleLibrary,
  toggleTap,
} from "./engine";

const MAX_UNDO = 50;

/** Random numbers are drawn here, outside the reducer, so the reducer stays pure. */
const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Each action maps to one engine function. */
function apply(state, action) {
  switch (action.type) {
    case "mulligan": return mulligan(state, createRng(action.seed));
    case "keep": return keepHand(state);
    case "bottom": return bottomCard(state, action.uid);
    case "draw": return draw(state);
    case "move": return moveCard(state, action.uid, action.to, action.position);
    case "tap": return toggleTap(state, action.uid);
    case "nextTurn": return nextTurn(state);
    case "life": return adjustLife(state, action.delta);
    case "shuffle": return shuffleLibrary(state, createRng(action.seed));
    default: return state;
  }
}

/** Wraps the engine with an undo history. A new game clears the history. */
function reducer(history, action) {
  if (action.type === "newGame") {
    return { past: [], present: newGame(action.rows, action.format, createRng(action.seed)) };
  }
  if (action.type === "undo") {
    if (history.past.length === 0) return history;
    return { past: history.past.slice(0, -1), present: history.past.at(-1) };
  }
  const next = apply(history.present, action);
  if (next === history.present) return history;
  return { past: [...history.past, history.present].slice(-MAX_UNDO), present: next };
}

/**
 * Game state plus named actions for the playtest page.
 * @param {{ id: number, board: string, need: number, card: object }[]} rows  deck rows from the API
 * @param {string} format  the deck's format (commander starts at 40 life)
 */
export default function usePlaytest(rows, format) {
  const [history, dispatch] = useReducer(reducer, null, () => ({
    past: [],
    present: newGame(rows, format, createRng(newSeed())),
  }));

  const restart = useCallback(() => dispatch({ type: "newGame", rows, format, seed: newSeed() }), [rows, format]);

  const actions = useMemo(
    () => ({
      restart,
      undo: () => dispatch({ type: "undo" }),
      mulligan: () => dispatch({ type: "mulligan", seed: newSeed() }),
      keep: () => dispatch({ type: "keep" }),
      bottom: (uid) => dispatch({ type: "bottom", uid }),
      draw: () => dispatch({ type: "draw" }),
      move: (uid, to, position) => dispatch({ type: "move", uid, to, position }),
      tap: (uid) => dispatch({ type: "tap", uid }),
      nextTurn: () => dispatch({ type: "nextTurn" }),
      life: (delta) => dispatch({ type: "life", delta }),
      shuffle: () => dispatch({ type: "shuffle", seed: newSeed() }),
    }),
    [restart]
  );

  return { state: history.present, canUndo: history.past.length > 0, actions };
}
