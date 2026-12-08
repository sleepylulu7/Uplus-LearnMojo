import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import "./CardMatchGame.css";
import {
  PLAYER_NAMES,
  completeDrawCardState,
  createDrawCardState,
  createGame,
  createPlayedCardState,
  isCardPlayable,
} from "./cardMatchRules.js";
import { formatCopy, formatGameMessage } from "./cardMatchCopy.js";

const CARD_FLIGHT_DURATION_MS = 1700;
const COMPUTER_TURN_DELAY_MS = CARD_FLIGHT_DURATION_MS + 150;

const joinClasses = (...classes) => classes.filter(Boolean).join(" ");

function CardMatchGame({ copy }) {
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
  const isGameOver = Boolean(game.winner || game.isDraw);
  const hasPlayableCard = humanHand.some((card) =>
    isCardPlayable(card, game.discardCard),
  );

  useEffect(() => {
    if (wrongCardDialog.current?.open) {
      return;
    }

    if (isGameOver) {
      playAgainButton.current?.focus();
    } else if (game.currentPlayer === 0 && !isDrawingCard) {
      firstCardButton.current?.focus();
    }
  }, [game.currentPlayer, isGameOver, humanHand, isDrawingCard]);

  useEffect(() => {
    if (isGameOver || game.currentPlayer === 0 || isDrawingCard) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setGame((currentGame) => {
        if (
          currentGame.winner ||
          currentGame.isDraw ||
          currentGame.currentPlayer === 0 ||
          currentGame.drawAnimationCard
        ) {
          return currentGame;
        }

        const playerIndex = currentGame.currentPlayer;
        const players = currentGame.players.map((hand) => [...hand]);
        const playableCard = players[playerIndex].find((card) =>
          isCardPlayable(card, currentGame.discardCard),
        );

        if (playableCard) {
          players[playerIndex] = players[playerIndex].filter(
            (card) => card.id !== playableCard.id,
          );

          return createPlayedCardState(currentGame, players, playerIndex, playableCard);
        }

        return createDrawCardState(currentGame, playerIndex);
      });
    }, COMPUTER_TURN_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [game.currentPlayer, isGameOver, isDrawingCard]);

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
      setGame(completeDrawCardState);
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
    if (game.currentPlayer !== 0 || isGameOver || isDrawingCard) {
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
    if (game.currentPlayer !== 0 || isGameOver || isDrawingCard) {
      return;
    }

    setGame((currentGame) => createDrawCardState(currentGame, 0));
  };

  const renderOpponentSeat = (playerIndex, seatPosition) => {
    const name = PLAYER_NAMES[playerIndex];
    const isActive = game.currentPlayer === playerIndex;
    const cardCount = game.players[playerIndex].length;
    const cardCountText = formatCopy(
      copy.cardCount[cardCount === 1 ? "one" : "other"],
      { count: cardCount },
    );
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
          aria-label={formatCopy(copy.handLabel, { player: name, cards: cardCountText })}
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
        <strong>{cardCountText}</strong>
      </div>
    );
  };

  return (
    <section className={"cardMatchGame"} aria-label={copy.gameLabel}>
      <div className={"cardTable"}>
        {renderOpponentSeat(1, "Left")}
        {renderOpponentSeat(2, "Top")}
        {renderOpponentSeat(3, "Right")}

        <div
          aria-label={formatCopy(copy.deckLabel, { count: game.drawPile.length })}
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
                <span>{copy.colors[game.previousDiscardCard.color]}</span>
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
              <span>{copy.colors[game.discardCard.color]}</span>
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
          {isGameOver ? (
            <div className={"winnerPanel"}>
              <h2>
                {game.isDraw
                  ? copy.drawTitle
                  : game.winner === PLAYER_NAMES[0]
                    ? copy.youWonTitle
                    : formatCopy(copy.winnerTitle, { player: game.winner })}
              </h2>
              <button ref={playAgainButton} onClick={restartGame}>
                {copy.playAgain}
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
                        <span>{copy.colors[card.color]}</span>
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
                  {copy.drawCard}
                </button>
                <button onClick={restartGame}>{copy.restart}</button>
              </div>

              <p className={"hintText"}>{copy.keyboardHint}</p>

              {game.currentPlayer === 0 && !hasPlayableCard && (
                <p className={"hintText"}>{copy.noMatch}</p>
              )}
            </>
          )}
        </div>

        <p className={"gameMessage"}>{formatGameMessage(game.message, copy)}</p>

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
                  <span>{copy.colors[game.drawAnimationCard.color]}</span>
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
        <h2 id={`${dialogId}-title`}>{copy.wrongCardTitle}</h2>
        <p id={`${dialogId}-description`}>
          {copy.wrongCardDescription}
        </p>
        <form method="dialog">
          <button type="submit">{copy.ok}</button>
        </form>
      </dialog>
    </section>
  );
}

export default CardMatchGame;
