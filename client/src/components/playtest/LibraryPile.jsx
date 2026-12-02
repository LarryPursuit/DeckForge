import { useState } from "react";
import CardImage from "../CardImage";

/**
 * The face-down library with draw, shuffle and a peek at the top card.
 * Peeking remembers which card was on top, so it hides itself once that card moves.
 * @param {{ library: { uid: string, card: object }[], canDraw: boolean, onDraw: () => void, onShuffle: () => void }} props
 */
export default function LibraryPile({ library, canDraw, onDraw, onShuffle }) {
  const [peekedUid, setPeekedUid] = useState(null);
  const top = library[0];
  const showingTop = top && top.uid === peekedUid;

  return (
    <section className="zone library-pile" aria-label="Library">
      <h2 className="zone-title">
        Library <span className="count">{library.length}</span>
      </h2>
      <div className="library-visual">
        {showingTop ? (
          <CardImage card={top.card} small />
        ) : (
          <div className={`card-back${library.length === 0 ? " is-empty" : ""}`} aria-hidden="true" />
        )}
      </div>
      <div className="library-buttons">
        <button type="button" className="btn btn-small" onClick={onDraw} disabled={!canDraw || library.length === 0}>
          Draw
        </button>
        <button type="button" className="btn btn-small" onClick={onShuffle} disabled={library.length < 2}>
          Shuffle
        </button>
        <button
          type="button"
          className="btn btn-small"
          onClick={() => setPeekedUid(showingTop ? null : top.uid)}
          disabled={!top}
          aria-pressed={Boolean(showingTop)}
        >
          {showingTop ? "Hide top" : "Look at top"}
        </button>
      </div>
    </section>
  );
}
