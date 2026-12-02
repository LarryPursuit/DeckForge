import CardImage from "../CardImage";

// Where a card can go from the action panel. "library" is split into top and bottom.
const DESTINATIONS = [
  { key: "battlefield", label: "Put onto battlefield", to: "battlefield" },
  { key: "hand", label: "Return to hand", to: "hand" },
  { key: "graveyard", label: "Put in graveyard", to: "graveyard" },
  { key: "exile", label: "Exile", to: "exile" },
  { key: "top", label: "Top of library", to: "library", position: "top" },
  { key: "bottom", label: "Bottom of library", to: "library", position: "bottom" },
];

/**
 * Shows the selected card large, with buttons to move or tap it.
 * @param {{
 *   found: { zone: string, card: { uid: string, card: object, tapped: boolean } } | null,
 *   onMove: (uid: string, to: string, position?: string) => void,
 *   onTap: (uid: string) => void,
 *   onClose: () => void,
 *   readOnly?: boolean,
 * }} props
 */
export default function CardActions({ found, onMove, onTap, onClose, readOnly = false }) {
  if (!found) {
    return (
      <div className="panel card-actions card-actions-idle">
        <p>Select a card to play, tap or move it.</p>
      </div>
    );
  }

  const { zone, card: instance } = found;
  const options = DESTINATIONS.filter((d) => d.to !== zone);

  return (
    <div className="panel card-actions" aria-live="polite">
      <div className="card-actions-head">
        <h2>{instance.card.name}</h2>
        <button type="button" className="btn-link" onClick={onClose} aria-label="Close card actions">
          Close
        </button>
      </div>
      <div className="card-actions-image">
        <CardImage card={instance.card} />
      </div>
      {!readOnly && <div className="card-actions-buttons">
        {zone === "battlefield" && (
          <button type="button" className="btn btn-primary" onClick={() => onTap(instance.uid)}>
            {instance.tapped ? "Untap" : "Tap"}
          </button>
        )}
        {options.map((d) => (
          <button
            key={d.key}
            type="button"
            className={`btn${zone === "hand" && d.to === "battlefield" ? " btn-primary" : ""}`}
            onClick={() => onMove(instance.uid, d.to, d.position)}
          >
            {d.label}
          </button>
        ))}
      </div>}
    </div>
  );
}
