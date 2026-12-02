import PlayCard from "./PlayCard";

/**
 * A labelled row of cards: the hand, the battlefield, the graveyard or exile.
 * @param {{
 *   title: string,
 *   cards: { uid: string, card: object, tapped: boolean }[],
 *   selectedUid: string | null,
 *   onSelect: (uid: string) => void,
 *   empty?: string,
 *   className?: string,
 *   children?: import("react").ReactNode,
 * }} props
 */
export default function Zone({ title, cards, selectedUid, onSelect, empty = "Empty", className = "", children }) {
  return (
    <section className={`zone ${className}`} aria-label={title}>
      <h2 className="zone-title">
        {title} <span className="count">{cards.length}</span>
      </h2>
      {children}
      {cards.length === 0 ? (
        <p className="zone-empty">{empty}</p>
      ) : (
        <ul className="zone-cards">
          {cards.map((c) => (
            <li key={c.uid}>
              <PlayCard instance={c} selected={c.uid === selectedUid} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
