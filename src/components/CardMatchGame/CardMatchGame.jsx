import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import "./CardMatchGame.css";

const CARD_COLORS = ["Red", "Blue", "Green", "Gold"];
const CARD_SYMBOLS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PLAYER_NAMES = ["You", "Mojo Bot", "Nova Bot", "Pixel Bot"];
const STARTING_HAND_SIZE = 5;
const CARD_FLIGHT_DURATION_MS = 1700;
const COMPUTER_TURN_DELAY_MS = CARD_FLIGHT_DURATION_MS + 150;

const joinClasses = (...classes) => classes.filter(Boolean).join(" ");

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

const isCardPlayable = (card, discardCard) =>
  card.color === discardCard.color || card.symbol === discardCard.symbol;

const nextPlayerIndex = (currentPlayer) =>
  currentPlayer === PLAYER_NAMES.length - 1 ? 0 : currentPlayer + 1;

const createPlayedCardState = (
  currentGame,
  players,
  playerIndex,
  card,
  extraState = {},
) => {
  const playerName = PLAYER_NAMES[playerIndex];
  const playerWon = players[playerIndex].length === 0;

  return {
    ...currentGame,
    ...extraState,
    players,
    previousDiscardCard: currentGame.discardCard,
    discardCard: card,
    lastPlayedBy: playerIndex,
    animationKey: currentGame.animationKey + 1,
    ...(playerWon
      ? {
          winner: playerName,
          message:
            playerIndex === 0
              ? "You win the match."
              : `${playerName} wins the match.`,
        }
      : {
          currentPlayer: nextPlayerIndex(playerIndex),
          message: `${playerName} played ${card.color} ${card.symbol}.`,
        }),
  };
};

const createGame = () => {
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
    discardCard: deck[deck.length - 1],
    previousDiscardCard: null,
    drawAnimationCard: null,
    drawAnimationPlayer: null,
    drawAnimationKey: 0,
    currentPlayer: 0,
    winner: null,
    lastPlayedBy: null,
    animationKey: 0,
    message: "Match the color or number. First player with no cards wins.",
  };
};

function CardMatchGame() {
  const [game, setGame] = useState(createGame);
  const wrongCardDialog = useRef(null);
  const firstCardButton = useRef(null);
  const playAgainButton = useRef(null);
  const lastFocusedCard = useRef(null);
  const drawFlightLayer = useRef(null);
  const opponentHands = useRef([]);
  const dialogId = useId();

  const humanHand = game.players[0];
  const isDrawingCard = Boolean(game.drawAnimationCard);
  const hasPlayableCard = humanHand.some((card) =>
    isCardPlayable(card, game.discardCard),
  );

  useEffect(() => {
    if (wrongCardDialog.current?.open) {
      return;
    }

    if (game.winner) {
      playAgainButton.current?.focus();
    } else if (game.currentPlayer === 0 && !isDrawingCard) {
      firstCardButton.current?.focus();
    }
  }, [game.currentPlayer, game.winner, humanHand, isDrawingCard]);

  useEffect(() => {
    if (game.winner || game.currentPlayer === 0 || isDrawingCard) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setGame((currentGame) => {
        if (
          currentGame.winner ||
          currentGame.currentPlayer === 0 ||
          currentGame.drawAnimationCard
        ) {
          return currentGame;
        }

        const playerIndex = currentGame.currentPlayer;
        const players = currentGame.players.map((hand) => [...hand]);
        const drawPile = [...currentGame.drawPile];
        const playableCard = players[playerIndex].find((card) =>
          isCardPlayable(card, currentGame.discardCard),
        );

        if (playableCard) {
          players[playerIndex] = players[playerIndex].filter(
            (card) => card.id !== playableCard.id,
          );

          return createPlayedCardState(
            currentGame,
            players,
            playerIndex,
            playableCard,
            { drawPile },
          );
        }

        if (drawPile.length > 0) {
          const drawnCard = drawPile.pop();

          return {
            ...currentGame,
            drawPile,
            drawAnimationCard: drawnCard,
            drawAnimationPlayer: playerIndex,
            drawAnimationKey: currentGame.drawAnimationKey + 1,
            message: `${PLAYER_NAMES[playerIndex]} drew a card.`,
          };
        }

        return {
          ...currentGame,
          players,
          drawPile,
          currentPlayer: nextPlayerIndex(playerIndex),
          message: `The draw pile is empty. ${PLAYER_NAMES[playerIndex]}'s turn is skipped.`,
        };
      });
    }, COMPUTER_TURN_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [game.currentPlayer, game.winner, isDrawingCard]);

  useEffect(() => {
    if (!game.previousDiscardCard) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setGame((currentGame) => ({
        ...currentGame,
        previousDiscardCard: null,
      }));
    }, CARD_FLIGHT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [game.animationKey, game.previousDiscardCard]);

  useEffect(() => {
    if (!game.drawAnimationCard) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setGame((currentGame) => {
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
      });
    }, CARD_FLIGHT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [game.drawAnimationCard]);

  useLayoutEffect(() => {
    if (!game.drawAnimationCard || game.drawAnimationPlayer === 0) {
      return;
    }

    const layer = drawFlightLayer.current;
    const origin = layer.getBoundingClientRect();
    const target =
      opponentHands.current[game.drawAnimationPlayer].getBoundingClientRect();

    layer.style.setProperty(
      "--draw-offset-x",
      `${target.left + target.width / 2 - origin.left - origin.width / 2}px`,
    );
    layer.style.setProperty(
      "--draw-offset-y",
      `${target.top + target.height / 2 - origin.top - origin.height / 2}px`,
    );
  }, [game.drawAnimationCard, game.drawAnimationPlayer]);

  const restartGame = () => {
    setGame(createGame());
  };

  const navigateGame = (event) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    ) {
      return;
    }

    const cards = Array.from(
      event.currentTarget.querySelectorAll(".humanHand button:not(:disabled)"),
    );
    const actions = Array.from(
      event.currentTarget.querySelectorAll(".cardActions button:not(:disabled)"),
    );
    const isCard = cards.includes(event.target);
    const row = isCard ? cards : actions;
    const index = row.indexOf(event.target);

    if (index === -1) {
      return;
    }

    event.preventDefault();

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const direction = event.key === "ArrowRight" ? 1 : -1;
      row[(index + direction + row.length) % row.length].focus();
    } else if (event.key === "ArrowDown" && isCard) {
      actions[0]?.focus();
    } else if (event.key === "ArrowUp" && !isCard) {
      const card = cards.includes(lastFocusedCard.current)
        ? lastFocusedCard.current
        : cards[0];
      card?.focus();
    }
  };

  const playHumanCard = (cardToPlay, cardButton) => {
    if (game.currentPlayer !== 0 || game.winner || isDrawingCard) {
      return;
    }

    if (!isCardPlayable(cardToPlay, game.discardCard)) {
      // Remember the card even in browsers that do not focus buttons on click.
      cardButton.focus({ preventScroll: true });
      wrongCardDialog.current.showModal();
      return;
    }

    setGame((currentGame) => {
      const players = currentGame.players.map((hand) => [...hand]);
      players[0] = players[0].filter((card) => card.id !== cardToPlay.id);

      return createPlayedCardState(currentGame, players, 0, cardToPlay);
    });
  };

  const drawHumanCard = () => {
    if (game.currentPlayer !== 0 || game.winner || isDrawingCard) {
      return;
    }

    setGame((currentGame) => {
      if (currentGame.drawPile.length === 0) {
        return {
          ...currentGame,
          currentPlayer: nextPlayerIndex(0),
          message: "The draw pile is empty. Your turn is skipped.",
        };
      }

      const drawPile = [...currentGame.drawPile];
      const drawnCard = drawPile.pop();

      return {
        ...currentGame,
        drawPile,
        drawAnimationCard: drawnCard,
        drawAnimationPlayer: 0,
        drawAnimationKey: currentGame.drawAnimationKey + 1,
        message: `You drew ${drawnCard.color} ${drawnCard.symbol}.`,
      };
    });
  };

  const renderOpponentSeat = (playerIndex, seatPosition) => {
    const name = PLAYER_NAMES[playerIndex];
    const isActive = game.currentPlayer === playerIndex;
    const cardCount = game.players[playerIndex].length;
    const visibleCardBacks = Math.min(cardCount, 8);
    const hiddenCardBacks = cardCount - visibleCardBacks;

    return (
      <div
        className={joinClasses(
          "opponentSeat",
          `opponentSeat${seatPosition}`,
          isActive && "activeSeat",
        )}
      >
        <span>{name}</span>
        <div
          ref={(element) => {
            opponentHands.current[playerIndex] = element;
          }}
          aria-label={`${name} has ${cardCount} cards`}
          className={joinClasses(
            "opponentCardBacks",
            cardCount > 7 && "opponentCardBacksStacked",
          )}
        >
          {Array.from({ length: visibleCardBacks }, (_, cardIndex) => (
            <i
              aria-hidden="true"
              className={"opponentCardBack"}
              key={`${name}-card-${cardIndex}`}
            />
          ))}
          {hiddenCardBacks > 0 && (
            <em className={"opponentCardOverflow"}>+{hiddenCardBacks}</em>
          )}
        </div>
        <strong>{cardCount} cards</strong>
      </div>
    );
  };

  return (
    <section className={"cardMatchGame"} aria-label="Card Match game">
      <div className={"cardTable"}>
        {renderOpponentSeat(1, "Left")}
        {renderOpponentSeat(2, "Top")}
        {renderOpponentSeat(3, "Right")}

        <div
          aria-label={`Draw deck has ${game.drawPile.length} cards`}
          className={"drawDeck"}
        >
          <i aria-hidden="true" className="drawDeckCardBack" />
          <i aria-hidden="true" className="drawDeckCardBack" />
          <i aria-hidden="true" className="drawDeckCardBack" />
          <strong>{game.drawPile.length}</strong>
        </div>

        <div className={"discardZone"}>
          <div className={"discardPile"}>
            {game.previousDiscardCard && (
              <div
                className={joinClasses(
                  "rushCard",
                  `rushCard${game.previousDiscardCard.color}`,
                  "previousDiscardCard",
                )}
              >
                <span>{game.previousDiscardCard.color}</span>
                <strong>{game.previousDiscardCard.symbol}</strong>
              </div>
            )}

            <div
              className={joinClasses(
                "rushCard",
                `rushCard${game.discardCard.color}`,
                "discardCard",
                game.lastPlayedBy !== null &&
                  `discardFlightFrom${game.lastPlayedBy}`,
              )}
              key={`${game.discardCard.id}-${game.animationKey}`}
            >
              <span>{game.discardCard.color}</span>
              <strong>{game.discardCard.symbol}</strong>
            </div>
          </div>
        </div>

        <div
          onKeyDown={navigateGame}
          className={joinClasses(
            "humanSeat",
            game.currentPlayer === 0 && "activeSeat",
          )}
        >
          {game.winner ? (
            <div className={"winnerPanel"}>
              <h2>{game.winner} won Card Match!</h2>
              <button ref={playAgainButton} onClick={restartGame}>
                Play Again
              </button>
            </div>
          ) : (
            <>
              <div
                className={"humanHand"}
                onFocus={(event) => {
                  lastFocusedCard.current = event.target;
                }}
              >
                {humanHand.map((card, cardIndex) => {
                  const playable = isCardPlayable(card, game.discardCard);

                  return (
                    <div className={"humanCardSlot"} key={card.id}>
                      <button
                        ref={cardIndex === 0 ? firstCardButton : null}
                        className={joinClasses(
                          "rushCard",
                          `rushCard${card.color}`,
                          playable && "playableCard",
                        )}
                        disabled={game.currentPlayer !== 0 || isDrawingCard}
                        onClick={(event) => playHumanCard(card, event.currentTarget)}
                      >
                        <span>{card.color}</span>
                        <strong>{card.symbol}</strong>
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className={"cardActions"}>
                <button
                  disabled={game.currentPlayer !== 0 || isDrawingCard}
                  onClick={drawHumanCard}
                >
                  Draw Card
                </button>
                <button onClick={restartGame}>Restart</button>
              </div>

              <p className={"hintText"}>
                ←/→ choose a card or action. ↓/↑ switch between cards and actions.
                Enter or Space to activate.
              </p>

              {game.currentPlayer === 0 && !hasPlayableCard && (
                <p className={"hintText"}>No matching card. Draw to pass.</p>
              )}
            </>
          )}
        </div>

        <p className={"gameMessage"}>{game.message}</p>

        {game.drawAnimationCard && (
          <div
            ref={drawFlightLayer}
            className={"drawFlightLayer"}
            aria-hidden="true"
          >
            <div
              className={joinClasses(
                "rushCard",
                game.drawAnimationPlayer === 0 &&
                  `rushCard${game.drawAnimationCard.color}`,
                "drawFlightCard",
                game.drawAnimationPlayer !== 0 && "opponentDrawFlightCard",
              )}
              key={`${game.drawAnimationCard.id}-${game.drawAnimationKey}`}
            >
              {game.drawAnimationPlayer === 0 && (
                <>
                  <span>{game.drawAnimationCard.color}</span>
                  <strong>{game.drawAnimationCard.symbol}</strong>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <dialog
        ref={wrongCardDialog}
        className="modal"
        aria-labelledby={`${dialogId}-title`}
        aria-describedby={`${dialogId}-description`}
      >
        <h2 id={`${dialogId}-title`}>Wrong card</h2>
        <p id={`${dialogId}-description`}>
          Choose a card with the same color or number.
        </p>
        <form method="dialog">
          <button type="submit">OK</button>
        </form>
      </dialog>
    </section>
  );
}

export default CardMatchGame;
