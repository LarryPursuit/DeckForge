import { isLand } from "../../playtest/engine";

const LIFE_STEPS = [-5, -1, 1, 5];

/**
 * Turn, life total and quick counts, plus the game-level buttons.
 * @param {{
 *   state: import("../../playtest/engine").GameState,
 *   canUndo: boolean,
 *   actions: { nextTurn: () => void, undo: () => void, restart: () => void, life: (delta: number) => void },
 * }} props
 */
export default function StatsBar({ state, canUndo, actions }) {
  const { zones, turn, life, phase } = state;
  const landsInHand = zones.hand.filter((c) => isLand(c.card)).length;
  const landsInPlay = zones.battlefield.filter((c) => isLand(c.card)).length;

  return (
    <div className="stats-bar">
      <dl className="stats">
        <div>
          <dt>Turn</dt>
          <dd>{turn || "—"}</dd>
        </div>
        <div>
          <dt>Lands in hand</dt>
          <dd>{landsInHand}</dd>
        </div>
        <div>
          <dt>Lands in play</dt>
          <dd>{landsInPlay}</dd>
        </div>
        <div className="life">
          <dt>Life</dt>
          <dd>
            <span className="life-total">{life}</span>
            <span className="life-buttons" role="group" aria-label="Change life">
              {LIFE_STEPS.map((d) => (
                <button key={d} type="button" onClick={() => actions.life(d)} aria-label={`${d > 0 ? "Gain" : "Lose"} ${Math.abs(d)} life`}>
                  {d > 0 ? `+${d}` : d}
                </button>
              ))}
            </span>
          </dd>
        </div>
      </dl>
      <div className="stats-actions">
        <button type="button" className="btn btn-primary" onClick={actions.nextTurn} disabled={phase !== "playing"}>
          Next turn
        </button>
        <button type="button" className="btn" onClick={actions.undo} disabled={!canUndo}>
          Undo
        </button>
        <button type="button" className="btn" onClick={actions.restart}>
          New game
        </button>
      </div>
    </div>
  );
}
