import { PLAYER_NAMES } from "./cardMatchRules.js";

export const formatCopy = (template, values) =>
  template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);

export const formatGameMessage = (message, copy) => {
  const template = copy.messages[message.type];

  return formatCopy(
    typeof template === "string"
      ? template
      : template[message.playerIndex === 0 ? "human" : "bot"],
    {
      player: PLAYER_NAMES[message.playerIndex],
      color: copy.colors[message.card?.color],
      symbol: message.card?.symbol,
    },
  );
};
