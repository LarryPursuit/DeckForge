import { describe, expect, it } from "vitest";
import {
  HAND_SIZE,
  adjustLife,
  bottomCard,
  buildLibrary,
  createRng,
  draw,
  keepHand,
  moveCard,
  mulligan,
  newGame,
  nextTurn,
  shuffle,
  shuffleLibrary,
  startingLife,
  toggleTap,
} from "./engine";

// A deck row shaped like the API's /api/decks/:id "cards" entries.
const row = (id, name, need, board = "main", type_line = "Instant") => ({
  id,
  board,
  need,
  card: { id: `card-${id}`, name, type_line },
});

const ROWS = [
  row(1, "Lightning Bolt", 4),
  row(2, "Mountain", 20, "main", "Basic Land — Mountain"),
  row(3, "Goblin Guide", 4, "main", "Creature — Goblin Scout"),
  row(4, "Smash to Smithereens", 3, "side"),
];
const MAIN_COUNT = 28;

const allCards = (state) => Object.values(state.zones).flat();
const freshGame = (seed = 1) => newGame(ROWS, "modern", createRng(seed));
const playing = (seed = 1) => keepHand(freshGame(seed));

describe("buildLibrary", () => {
  it("makes one card per copy from the main deck only", () => {
    const library = buildLibrary(ROWS);
    expect(library).toHaveLength(MAIN_COUNT);
    expect(library.some((c) => c.card.name === "Smash to Smithereens")).toBe(false);
  });

  it("gives every copy a unique id", () => {
    const ids = buildLibrary(ROWS).map((c) => c.uid);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("shuffle", () => {
  it("keeps every card and does not change the input", () => {
    const library = buildLibrary(ROWS);
    const before = [...library];
    const shuffled = shuffle(library, createRng(7));
    expect(library).toEqual(before);
    expect([...shuffled].sort((a, b) => a.uid.localeCompare(b.uid))).toEqual(
      [...library].sort((a, b) => a.uid.localeCompare(b.uid))
    );
  });

  it("is repeatable for the same seed", () => {
    const library = buildLibrary(ROWS);
    expect(shuffle(library, createRng(3))).toEqual(shuffle(library, createRng(3)));
  });
});

describe("startingLife", () => {
  it("is 40 for commander and 20 otherwise", () => {
    expect(startingLife("commander")).toBe(40);
    expect(startingLife("modern")).toBe(20);
    expect(startingLife(undefined)).toBe(20);
  });
});

describe("newGame", () => {
  it("draws an opening hand of seven and waits for a mulligan decision", () => {
    const state = freshGame();
    expect(state.phase).toBe("mulligan");
    expect(state.zones.hand).toHaveLength(HAND_SIZE);
    expect(state.zones.library).toHaveLength(MAIN_COUNT - HAND_SIZE);
    expect(state.life).toBe(20);
    expect(state.turn).toBe(0);
  });
});

describe("mulligan (London)", () => {
  it("draws a fresh seven and counts the mulligan", () => {
    const state = mulligan(freshGame(), createRng(9));
    expect(state.mulligans).toBe(1);
    expect(state.zones.hand).toHaveLength(HAND_SIZE);
    expect(allCards(state)).toHaveLength(MAIN_COUNT);
  });

  it("asks for one card on the bottom per mulligan before play starts", () => {
    let state = mulligan(mulligan(freshGame(), createRng(2)), createRng(3));
    state = keepHand(state);
    expect(state.phase).toBe("bottom");
    expect(state.toBottom).toBe(2);

    const [first, second] = state.zones.hand;
    state = bottomCard(state, first.uid);
    expect(state.phase).toBe("bottom");
    state = bottomCard(state, second.uid);

    expect(state.phase).toBe("playing");
    expect(state.turn).toBe(1);
    expect(state.zones.hand).toHaveLength(HAND_SIZE - 2);
    expect(state.zones.library.slice(-2).map((c) => c.uid)).toEqual([first.uid, second.uid]);
  });

  it("goes straight to turn one when the first hand is kept", () => {
    const state = playing();
    expect(state.phase).toBe("playing");
    expect(state.turn).toBe(1);
    expect(state.zones.hand).toHaveLength(HAND_SIZE);
  });

  it("is ignored once the game has started", () => {
    const state = playing();
    expect(mulligan(state, createRng(1))).toBe(state);
  });
});

describe("draw", () => {
  it("moves the top card of the library into the hand", () => {
    const state = playing();
    const top = state.zones.library[0];
    const next = draw(state);
    expect(next.zones.hand.at(-1)).toEqual(top);
    expect(next.zones.library).toHaveLength(state.zones.library.length - 1);
  });

  it("does not crash on an empty library and says why", () => {
    let state = playing();
    state = draw(state, state.zones.library.length);
    const next = draw(state);
    expect(next.zones.library).toHaveLength(0);
    expect(next.message).toMatch(/library is empty/i);
  });
});

describe("moveCard", () => {
  it("moves a card between zones and untaps it", () => {
    let state = playing();
    const card = state.zones.hand[0];
    state = moveCard(state, card.uid, "battlefield");
    state = toggleTap(state, card.uid);
    expect(state.zones.battlefield[0].tapped).toBe(true);

    state = moveCard(state, card.uid, "graveyard");
    expect(state.zones.battlefield).toHaveLength(0);
    expect(state.zones.graveyard[0]).toMatchObject({ uid: card.uid, tapped: false });
  });

  it("puts a card on the top or bottom of the library", () => {
    let state = playing();
    const [a, b] = state.zones.hand;
    state = moveCard(state, a.uid, "library", "top");
    state = moveCard(state, b.uid, "library", "bottom");
    expect(state.zones.library[0].uid).toBe(a.uid);
    expect(state.zones.library.at(-1).uid).toBe(b.uid);
  });

  it("returns the same state for an unknown card", () => {
    const state = playing();
    expect(moveCard(state, "nope", "hand")).toBe(state);
  });
});

describe("toggleTap", () => {
  it("only taps cards on the battlefield", () => {
    const state = playing();
    expect(toggleTap(state, state.zones.hand[0].uid)).toBe(state);
  });
});

describe("nextTurn", () => {
  it("untaps everything, draws a card and advances the turn", () => {
    let state = playing();
    const card = state.zones.hand[0];
    state = toggleTap(moveCard(state, card.uid, "battlefield"), card.uid);

    const next = nextTurn(state);
    expect(next.turn).toBe(2);
    expect(next.zones.battlefield.every((c) => !c.tapped)).toBe(true);
    expect(next.zones.hand).toHaveLength(state.zones.hand.length + 1);
  });
});

describe("adjustLife and shuffleLibrary", () => {
  it("changes life by the given amount", () => {
    expect(adjustLife(playing(), -5).life).toBe(15);
  });

  it("shuffles only the library", () => {
    const state = playing();
    const next = shuffleLibrary(state, createRng(42));
    expect(next.zones.hand).toEqual(state.zones.hand);
    expect(next.zones.library).toHaveLength(state.zones.library.length);
  });
});

describe("immutability", () => {
  it("never changes the state it was given", () => {
    const state = playing();
    const snapshot = structuredClone(state);
    const card = state.zones.hand[0];
    draw(state);
    nextTurn(state);
    adjustLife(state, 3);
    toggleTap(moveCard(state, card.uid, "battlefield"), card.uid);
    expect(state).toEqual(snapshot);
  });
});
