import test from "node:test";
import assert from "node:assert/strict";
import {
  completeDrawCardState,
  createDrawCardState,
  createGame,
  createPlayedCardState,
  isCardPlayable,
} from "./cardMatchRules.js";
import { formatCopy, formatGameMessage } from "./cardMatchCopy.js";
import { translations } from "../../constants/translations.js";

const card = (color, symbol, suffix = "a") => ({
  id: `${color}-${symbol}-${suffix}`, color, symbol,
});

const blockedGame = () => ({
  ...createGame(),
  players: [
    [card("Blue", "2"), card("Blue", "3")],
    [card("Green", "4"), card("Green", "5")],
    [card("Gold", "6"), card("Gold", "7")],
    [card("Blue", "8"), card("Blue", "9")],
  ],
  discardCard: card("Red", "1"),
  drawPile: [],
});

const canonicalCards = (game) => [
  ...game.players.flat(), ...game.drawPile, ...game.discardedCards,
  game.discardCard, ...(game.drawAnimationCard ? [game.drawAnimationCard] : []),
];
const cardIds = (game) => canonicalCards(game).map((value) => value.id).sort();

test("a new round deals five cards each and preserves 80 unique cards", () => {
  const game = createGame();
  assert.deepEqual(game.players.map((hand) => hand.length), [5, 5, 5, 5]);
  assert.equal(game.drawPile.length, 59);
  assert.equal(canonicalCards(game).length, 80);
  assert.equal(new Set(cardIds(game)).size, 80);
  assert.deepEqual(game.discardedCards, []);
  assert.equal(game.isDraw, false);
});

test("playing retains the previous top in the discard history and advances the turn", () => {
  const game = createGame();
  const playedCard = game.players[0][0];
  const hands = game.players.map((hand) => [...hand]);
  hands[0].shift();
  const next = createPlayedCardState(game, hands, 0, playedCard);
  assert.equal(next.currentPlayer, 1);
  assert.equal(next.discardCard, playedCard);
  assert.equal(next.previousDiscardCard, game.discardCard);
  assert.deepEqual(next.discardedCards, [game.discardCard]);
  assert.deepEqual(cardIds(next), cardIds(game));
  assert.deepEqual(game.discardedCards, []);
});

test("playing the last card retains the winner behavior", () => {
  const game = createGame();
  const hands = game.players.map((hand) => [...hand]);
  hands[0] = [];
  const next = createPlayedCardState(game, hands, 0, game.players[0][0]);
  assert.equal(next.winner, "You");
  assert.equal(next.isDraw, false);
  assert.equal(next.message.type, "won");
  assert.equal(isCardPlayable(next.discardCard, next.discardCard), true);
});

for (const playerIndex of [0, 1, 2, 3]) {
  test(`player ${playerIndex} receives a drawn card once, after animation completion`, () => {
    const game = { ...createGame(), currentPlayer: playerIndex };
    const pending = createDrawCardState(game, playerIndex);
    assert.equal(pending.drawAnimationPlayer, playerIndex);
    assert.equal(pending.currentPlayer, playerIndex);
    assert.equal(pending.players, game.players);
    assert.equal(pending.drawPile.length, 58);
    assert.deepEqual(cardIds(pending), cardIds(game));
    assert.equal(createDrawCardState(pending, playerIndex), pending);
    const finished = completeDrawCardState(pending);
    assert.equal(finished.players[playerIndex].length, 6);
    assert.equal(finished.currentPlayer, (playerIndex + 1) % 4);
    assert.equal(finished.drawAnimationCard, null);
    assert.equal(finished.drawAnimationPlayer, null);
    assert.deepEqual(cardIds(finished), cardIds(game));
    assert.equal(completeDrawCardState(finished), finished);
  });

  test(`player ${playerIndex} refills from history without drawing the current top`, () => {
    const game = blockedGame();
    game.currentPlayer = playerIndex;
    game.discardedCards = [card("Red", "4"), card("Green", "0"), card("Gold", "9")];
    const originalIds = cardIds(game);
    const next = createDrawCardState(game, playerIndex);
    assert.equal(next.drawPile.length, 2);
    assert.deepEqual(next.discardedCards, []);
    assert.equal(next.discardCard, game.discardCard);
    assert.notEqual(next.drawAnimationCard.id, game.discardCard.id);
    assert.equal(game.discardedCards.length, 3);
    assert.deepEqual(cardIds(next), originalIds);
    assert.deepEqual(cardIds(completeDrawCardState(next)), originalIds);
  });
}

test("a nonempty draw pile is used before recycling history", () => {
  const game = blockedGame();
  const nextCard = card("Red", "2");
  game.drawPile = [nextCard];
  game.discardedCards = [card("Red", "3")];
  const next = createDrawCardState(game, 0);
  assert.equal(next.drawAnimationCard, nextCard);
  assert.equal(next.discardedCards, game.discardedCards);
});

test("empty deck and no legal moves finish a tied match instead of skipping forever", () => {
  for (const playerIndex of [0, 1, 2, 3]) {
    const game = { ...blockedGame(), currentPlayer: playerIndex };
    const next = createDrawCardState(game, playerIndex);
    assert.equal(next.isDraw, true);
    assert.equal(next.winner, null);
    assert.equal(next.message.type, "draw");
    assert.equal(next.drawAnimationCard, null);
    assert.deepEqual(cardIds(next), cardIds(game));
    assert.equal(createDrawCardState(next, next.currentPlayer), next);
  }
});

test("an empty deck still permits a turn to pass when another player can play", () => {
  const game = blockedGame();
  game.players[2][0] = card("Red", "6");
  const next = createDrawCardState(game, 0);
  assert.equal(next.isDraw, false);
  assert.equal(next.currentPlayer, 1);
  assert.equal(next.message.type, "emptyDeck");
  assert.equal(next.drawAnimationCard, null);
});

test("draw requests cannot alter a finished round or another player's turn", () => {
  const game = createGame();
  assert.equal(createDrawCardState(game, 1), game);
  const won = { ...game, winner: "Mojo Bot" };
  assert.equal(createDrawCardState(won, 0), won);
});

test("play, recycle and draw transitions never lose or duplicate cards", () => {
  let game = createGame();
  const expectedIds = cardIds(game);
  for (let turn = 0; turn < 200 && !game.winner && !game.isDraw; turn += 1) {
    const player = game.currentPlayer;
    const playable = game.players[player].find((value) => isCardPlayable(value, game.discardCard));
    if (playable) {
      const hands = game.players.map((hand) => [...hand]);
      hands[player] = hands[player].filter((value) => value.id !== playable.id);
      game = createPlayedCardState(game, hands, player, playable);
    } else {
      game = createDrawCardState(game, player);
      assert.deepEqual(cardIds(game), expectedIds);
      game = completeDrawCardState(game);
    }
    assert.deepEqual(cardIds(game), expectedIds);
  }
});

test("the same stored event renders in EN or FR without changing game state", () => {
  const message = { type: "played", playerIndex: 0, card: card("Green", "3") };
  assert.equal(formatGameMessage(message, translations.en.cardMatch), "You played Green 3.");
  assert.equal(formatGameMessage(message, translations.fr.cardMatch), "Vous avez joué Vert 3.");
  assert.equal(message.card.color, "Green");
  assert.equal(formatGameMessage({ type: "draw" }, translations.fr.cardMatch), translations.fr.cardMatch.messages.draw);
});

test("EN/FR cover every message variant and matching template placeholders", () => {
  const leaves = (object, prefix = "") => Object.entries(object).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value]] : leaves(value, `${prefix}${key}.`));
  const en = new Map(leaves(translations.en.cardMatch));
  const fr = new Map(leaves(translations.fr.cardMatch));
  assert.deepEqual([...en.keys()], [...fr.keys()]);
  for (const [key, value] of en) {
    const placeholders = (text) => [...text.matchAll(/\{\w+\}/g)].map((match) => match[0]).sort();
    assert.deepEqual(placeholders(value), placeholders(fr.get(key)), key);
  }
  for (const copy of [translations.en.cardMatch, translations.fr.cardMatch]) {
    for (const type of Object.keys(copy.messages)) {
      for (const playerIndex of [0, 1]) {
        const text = formatGameMessage({ type, playerIndex, card: card("Gold", "7") }, copy);
        assert.equal(/\{|undefined/.test(text), false, text);
      }
    }
    assert.equal(formatCopy(copy.cardCount.one, { count: 1 }).includes("1"), true);
  }
});
