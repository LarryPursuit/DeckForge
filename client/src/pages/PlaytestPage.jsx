import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import CardActions from "../components/playtest/CardActions";
import LibraryPile from "../components/playtest/LibraryPile";
import StatsBar from "../components/playtest/StatsBar";
import Zone from "../components/playtest/Zone";
import { HAND_SIZE, findCard, isLand } from "../playtest/engine";
import usePlaytest from "../playtest/usePlaytest";
import "../playtest/playtest.css";

/**
 * Loads the deck, then hands its main-deck cards to the board.
 * Route: /decks/:id/playtest (signed-in users only, and only their own decks).
 */
export default function PlaytestPage() {
  const { id } = useParams();
  const [deck, setDeck] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiFetch(`/api/decks/${id}`, { signal: controller.signal })
      .then(setDeck)
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err.status === 404 || err.status === 403 ? "missing" : err.message);
      });
    return () => controller.abort();
  }, [id]);

  if (error === "missing")
    return (
      <div className="empty">
        <h2>Deck not found</h2>
        <p>It may have been deleted, or it belongs to another account.</p>
        <Link className="btn btn-primary" to="/decks">Back to your decks</Link>
      </div>
    );
  if (error) return <p className="callout callout-error" role="alert">{error}</p>;
  if (!deck) return <p className="page-loading">Shuffling up…</p>;

  return (
    <>
      <Link to={`/decks/${deck.id}`} className="back-link">Back to {deck.name}</Link>
      <div className="page-head">
        <h1>Playtest: {deck.name}</h1>
        <p className="lede">
          Solo practice with your main deck. You move the cards yourself; no game rules are enforced.
        </p>
      </div>
      {deck.main_count < HAND_SIZE ? (
        <div className="empty empty-inline">
          <p>Add at least {HAND_SIZE} cards to the main deck to playtest it.</p>
          <Link className="btn btn-primary" to={`/decks/${deck.id}`}>Add cards</Link>
        </div>
      ) : (
        <PlaytestBoard rows={deck.cards} format={deck.format} />
      )}
    </>
  );
}

/** Opening-hand choices: keep, mulligan, or pick cards to put on the bottom. */
function MulliganBanner({ state, actions }) {
  if (state.phase === "mulligan") {
    const size = HAND_SIZE - state.mulligans;
    return (
      <div className="callout mulligan-banner" role="status">
        <p>
          {state.mulligans === 0
            ? "Your opening hand. Keep it or take a mulligan?"
            : `Mulligan ${state.mulligans}: if you keep, you'll put ${state.mulligans} on the bottom and play with ${size}.`}
        </p>
        <div className="head-actions">
          <button type="button" className="btn btn-primary" onClick={actions.keep}>Keep</button>
          <button type="button" className="btn" onClick={actions.mulligan} disabled={state.mulligans >= HAND_SIZE}>
            Mulligan
          </button>
        </div>
      </div>
    );
  }
  if (state.phase === "bottom") {
    return (
      <div className="callout mulligan-banner" role="status">
        <p>
          Choose {state.toBottom} {state.toBottom === 1 ? "card" : "cards"} from your hand to put on the bottom of
          your library.
        </p>
      </div>
    );
  }
  return null;
}

function PlaytestBoard({ rows, format }) {
  const { state, canUndo, actions } = usePlaytest(rows, format);
  const [selectedUid, setSelectedUid] = useState(null);
  const { zones, phase } = state;
  const playing = phase === "playing";

  const found = selectedUid ? findCard(state, selectedUid) : null;
  const lands = zones.battlefield.filter((c) => isLand(c.card));
  const permanents = zones.battlefield.filter((c) => !isLand(c.card));

  // While bottoming after a mulligan, clicking a hand card sends it to the bottom.
  const selectInHand = (uid) => (phase === "bottom" ? actions.bottom(uid) : setSelectedUid(uid));
  const restart = () => {
    setSelectedUid(null);
    actions.restart();
  };

  const zoneProps = { selectedUid, onSelect: setSelectedUid };

  return (
    <div className="playtest">
      <StatsBar state={state} canUndo={canUndo} actions={{ ...actions, restart }} />
      <MulliganBanner state={state} actions={actions} />
      {state.message && <p className="callout playtest-message" role="status">{state.message}</p>}

      <div className="playtest-layout">
        <div className="playtest-table">
          <div className="battlefield">
            <Zone title="Battlefield" cards={permanents} empty="Creatures and other spells you play go here." {...zoneProps} />
            <Zone title="Lands" cards={lands} empty="Play a land from your hand." className="zone-lands" {...zoneProps} />
          </div>
          <Zone
            title="Hand"
            cards={zones.hand}
            selectedUid={selectedUid}
            onSelect={selectInHand}
            empty="Your hand is empty."
            className={`zone-hand${phase === "bottom" ? " is-choosing" : ""}`}
          />
        </div>

        <aside className="playtest-side">
          <div className={`card-actions-wrap${found ? " has-card" : ""}`}>
            <CardActions
              found={found}
              readOnly={!playing}
              onMove={actions.move}
              onTap={actions.tap}
              onClose={() => setSelectedUid(null)}
            />
          </div>
          <LibraryPile library={zones.library} canDraw={playing} onDraw={actions.draw} onShuffle={actions.shuffle} />
          <Zone title="Graveyard" cards={zones.graveyard} className="zone-pile" {...zoneProps} />
          <Zone title="Exile" cards={zones.exile} className="zone-pile" {...zoneProps} />
        </aside>
      </div>
    </div>
  );
}
