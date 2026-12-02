import CardImage from "../CardImage";

/**
 * One card on the playtest table. It is a button so it works with keyboard
 * and touch. Tapped cards turn sideways.
 * @param {{ instance: { uid: string, card: object, tapped: boolean }, selected: boolean, onSelect: (uid: string) => void, label?: string }} props
 */
export default function PlayCard({ instance, selected, onSelect, label }) {
  const { card, tapped, uid } = instance;
  return (
    <button
      type="button"
      className={`play-card${tapped ? " is-tapped" : ""}${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(uid)}
      aria-pressed={selected}
      aria-label={label || `${card.name}${tapped ? ", tapped" : ""}`}
    >
      <CardImage card={card} small />
    </button>
  );
}
