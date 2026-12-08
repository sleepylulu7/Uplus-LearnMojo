export const PLAYER_NAMES = ["You", "Mojo Bot", "Nova Bot", "Pixel Bot"];

const CARD_COLORS = ["Red", "Blue", "Green", "Gold"];
const CARD_SYMBOLS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const STARTING_HAND_SIZE = 5;

const createDeck = () =>
  CARD_COLORS.flatMap((color) =>
    CARD_SYMBOLS.flatMap((symbol) => [
      { id: `${color}-${symbol}-a`, color, symbol },
      { id: `${color}-${symbol}-b`, color, symbol },
    ]),
  );

const shuffle = (cards) => {
  const nextCards = [...cards];

  for (let index = nextCards.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [nextCards[index], nextCards[swapIndex]] = [
      nextCards[swapIndex],
      nextCards[index],
    ];
  }

  return nextCards;
};

export const isCardPlayable = (card, discardCard) =>
  card.color === discardCard.color || card.symbol === discardCard.symbol;

const nextPlayerIndex = (currentPlayer) =>
  currentPlayer === PLAYER_NAMES.length - 1 ? 0 : currentPlayer + 1;

export const createGame = () => {
  const deck = shuffle(createDeck());
  const players = PLAYER_NAMES.map(() => []);

  for (let round = 0; round < STARTING_HAND_SIZE; round += 1) {
    players.forEach((hand) => {
      hand.push(deck.pop());
    });
  }

  return {
    players,
    drawPile: deck.slice(0, -1),
    discardedCards: [],
    discardCard: deck[deck.length - 1],
    previousDiscardCard: null,
    drawAnimationCard: null,
    drawAnimationPlayer: null,
    drawAnimationKey: 0,
    currentPlayer: 0,
    winner: null,
    isDraw: false,
    lastPlayedBy: null,
    animationKey: 0,
    message: { type: "start" },
  };
};

export const createPlayedCardState = (currentGame, players, playerIndex, card) => {
  const playerWon = players[playerIndex].length === 0;

  return {
    ...currentGame,
    players,
    discardedCards: [...currentGame.discardedCards, currentGame.discardCard],
    previousDiscardCard: currentGame.discardCard,
    discardCard: card,
    lastPlayedBy: playerIndex,
    animationKey: currentGame.animationKey + 1,
    message: { type: playerWon ? "won" : "played", playerIndex, card },
    ...(playerWon
      ? { winner: PLAYER_NAMES[playerIndex] }
      : { currentPlayer: nextPlayerIndex(playerIndex) }),
  };
};

export const createDrawCardState = (currentGame, playerIndex) => {
  if (
    currentGame.winner ||
    currentGame.isDraw ||
    currentGame.drawAnimationCard ||
    currentGame.currentPlayer !== playerIndex
  ) {
    return currentGame;
  }

  const recycle = currentGame.drawPile.length === 0;
  const drawPile = recycle
    ? shuffle(currentGame.discardedCards)
    : [...currentGame.drawPile];
  const discardedCards = recycle ? [] : currentGame.discardedCards;
  const drawnCard = drawPile.pop();

  if (drawnCard) {
    return {
      ...currentGame,
      drawPile,
      discardedCards,
      drawAnimationCard: drawnCard,
      drawAnimationPlayer: playerIndex,
      drawAnimationKey: currentGame.drawAnimationKey + 1,
      message: { type: "drew", playerIndex, card: drawnCard },
    };
  }

  const isDraw = !currentGame.players.some((hand) =>
    hand.some((card) => isCardPlayable(card, currentGame.discardCard)),
  );

  return {
    ...currentGame,
    drawPile,
    discardedCards,
    currentPlayer: nextPlayerIndex(playerIndex),
    isDraw,
    message: { type: isDraw ? "draw" : "emptyDeck", playerIndex },
  };
};

export const completeDrawCardState = (currentGame) => {
  if (!currentGame.drawAnimationCard) {
    return currentGame;
  }

  const players = currentGame.players.map((hand) => [...hand]);
  const playerIndex = currentGame.drawAnimationPlayer;
  players[playerIndex].push(currentGame.drawAnimationCard);

  return {
    ...currentGame,
    players,
    drawAnimationCard: null,
    drawAnimationPlayer: null,
    currentPlayer: nextPlayerIndex(playerIndex),
  };
};
