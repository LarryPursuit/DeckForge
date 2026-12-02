/**
 * Goldfish playtest engine: pure functions over a plain game-state object.
 *
 * Nothing here enforces game rules. It only tracks where each card is, the
 * turn number and a life total, so a player can test how a deck draws.
 * Every function returns a new state and never changes the one it was given,
 * which is what makes undo in usePlaytest a simple history list.
 *
 * @typedef {{ id: string, name: string, type_line?: string }} Card
 * @typedef {{ uid: string, card: Card, tapped: boolean }} CardInstance
 * @typedef {"library" | "hand" | "battlefield" | "graveyard" | "exile"} ZoneName
 * @typedef {Record<ZoneName, CardInstance[]>} Zones
 * @typedef {"mulligan" | "bottom" | "playing"} Phase
 * @typedef {{
 *   phase: Phase,
 *   zones: Zones,
 *   turn: number,
 *   life: number,
 *   mulligans: number,
 *   toBottom: number,
 *   message: string,
 * }} GameState
 * @typedef {() => number} Rng  returns a float in [0, 1)
 */

export const HAND_SIZE = 7;
export const ZONE_NAMES = /** @type {ZoneName[]} */ (["library", "hand", "battlefield", "graveyard", "exile"]);

const LIFE_DEFAULT = 20;
const LIFE_COMMANDER = 40;

/**
 * Small seeded random generator (mulberry32). Seeding keeps the reducer pure
 * and makes shuffles repeatable in tests.
 * @param {number} seed
 * @returns {Rng}
 */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {Card} card */
export const isLand = (card) => /\bLand\b/.test(card.type_line || "");

/**
 * Turn deck rows from the API into one card per copy. Sideboard cards stay out.
 * @param {{ id: number, board: string, need: number, card: Card }[]} rows
 * @returns {CardInstance[]}
 */
export function buildLibrary(rows) {
  return rows
    .filter((row) => row.board === "main")
    .flatMap((row) =>
      Array.from({ length: row.need }, (_, i) => ({ uid: `${row.id}-${i}`, card: row.card, tapped: false }))
    );
}

/**
 * Fisher-Yates shuffle that returns a new array.
 * @template T
 * @param {T[]} list
 * @param {Rng} rng
 * @returns {T[]}
 */
export function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** @param {string | undefined} format */
export const startingLife = (format) => (format === "commander" ? LIFE_COMMANDER : LIFE_DEFAULT);

/** @param {CardInstance[]} library */
function dealOpeningHand(library) {
  return { hand: library.slice(0, HAND_SIZE), library: library.slice(HAND_SIZE) };
}

/**
 * Shuffle up and draw seven. The player then keeps or mulligans.
 * @param {Parameters<typeof buildLibrary>[0]} rows
 * @param {string | undefined} format
 * @param {Rng} rng
 * @returns {GameState}
 */
export function newGame(rows, format, rng) {
  const { hand, library } = dealOpeningHand(shuffle(buildLibrary(rows), rng));
  return {
    phase: "mulligan",
    zones: { library, hand, battlefield: [], graveyard: [], exile: [] },
    turn: 0,
    life: startingLife(format),
    mulligans: 0,
    toBottom: 0,
    message: "",
  };
}

/**
 * London mulligan: shuffle the hand back in and draw a new seven.
 * The bottoming happens after the player keeps (see keepHand).
 * @param {GameState} state
 * @param {Rng} rng
 * @returns {GameState}
 */
export function mulligan(state, rng) {
  if (state.phase !== "mulligan" || state.mulligans >= HAND_SIZE) return state;
  const reshuffled = shuffle([...state.zones.library, ...state.zones.hand], rng);
  const { hand, library } = dealOpeningHand(reshuffled);
  return {
    ...state,
    zones: { ...state.zones, hand, library },
    mulligans: state.mulligans + 1,
    message: "",
  };
}

/** @param {GameState} state @returns {GameState} */
const startTurnOne = (state) => ({ ...state, phase: "playing", turn: 1, toBottom: 0, message: "" });

/**
 * Keep the current hand. After a mulligan the player first chooses one card
 * per mulligan to put on the bottom of the library.
 * @param {GameState} state
 * @returns {GameState}
 */
export function keepHand(state) {
  if (state.phase !== "mulligan") return state;
  if (state.mulligans === 0) return startTurnOne(state);
  return { ...state, phase: "bottom", toBottom: state.mulligans, message: "" };
}

/**
 * Put a card from the hand on the bottom while resolving a mulligan.
 * @param {GameState} state
 * @param {string} uid
 * @returns {GameState}
 */
export function bottomCard(state, uid) {
  if (state.phase !== "bottom" || !state.zones.hand.some((c) => c.uid === uid)) return state;
  const moved = moveCard(state, uid, "library", "bottom");
  const toBottom = state.toBottom - 1;
  return toBottom === 0 ? startTurnOne(moved) : { ...moved, toBottom };
}

/**
 * Draw from the top of the library.
 * @param {GameState} state
 * @param {number} [count]
 * @returns {GameState}
 */
export function draw(state, count = 1) {
  const { library, hand } = state.zones;
  if (library.length === 0) return { ...state, message: "Your library is empty." };
  const drawn = library.slice(0, count);
  return {
    ...state,
    zones: { ...state.zones, library: library.slice(count), hand: [...hand, ...drawn] },
    message: drawn.length < count ? "Your library is empty." : "",
  };
}

/**
 * @param {GameState} state
 * @param {string} uid
 * @returns {{ zone: ZoneName, card: CardInstance } | null}
 */
export function findCard(state, uid) {
  for (const zone of ZONE_NAMES) {
    const card = state.zones[zone].find((c) => c.uid === uid);
    if (card) return { zone, card };
  }
  return null;
}

/**
 * Move a card to another zone. Cards leaving the battlefield untap.
 * For the library, "top" means it will be drawn next.
 * @param {GameState} state
 * @param {string} uid
 * @param {ZoneName} to
 * @param {"top" | "bottom"} [position]
 * @returns {GameState}
 */
export function moveCard(state, uid, to, position = "bottom") {
  const found = findCard(state, uid);
  if (!found) return state;
  const card = { ...found.card, tapped: false };
  const without = state.zones[found.zone].filter((c) => c.uid !== uid);
  const zones = { ...state.zones, [found.zone]: without };
  const target = zones[to];
  zones[to] = position === "top" ? [card, ...target] : [...target, card];
  return { ...state, zones, message: "" };
}

/**
 * @param {GameState} state
 * @param {string} uid
 * @returns {GameState}
 */
export function toggleTap(state, uid) {
  const { battlefield } = state.zones;
  if (!battlefield.some((c) => c.uid === uid)) return state;
  return {
    ...state,
    zones: {
      ...state.zones,
      battlefield: battlefield.map((c) => (c.uid === uid ? { ...c, tapped: !c.tapped } : c)),
    },
  };
}

/**
 * Untap everything, then draw for the new turn.
 * @param {GameState} state
 * @returns {GameState}
 */
export function nextTurn(state) {
  if (state.phase !== "playing") return state;
  const untapped = {
    ...state,
    turn: state.turn + 1,
    zones: { ...state.zones, battlefield: state.zones.battlefield.map((c) => ({ ...c, tapped: false })) },
  };
  return draw(untapped);
}

/**
 * @param {GameState} state
 * @param {number} delta
 * @returns {GameState}
 */
export const adjustLife = (state, delta) => ({ ...state, life: state.life + delta });

/**
 * @param {GameState} state
 * @param {Rng} rng
 * @returns {GameState}
 */
export function shuffleLibrary(state, rng) {
  return { ...state, zones: { ...state.zones, library: shuffle(state.zones.library, rng) }, message: "Library shuffled." };
}
