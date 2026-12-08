import CardMatchGame from "../../../components/CardMatchGame/CardMatchGame";
import "../Programs.css";

function CardMatchPage({ copy }) {
  return (
    <main
      className="programs-page programs-game-page"
      aria-label={copy.cardMatch.programLabel}
    >
      <CardMatchGame copy={copy.cardMatch} />
    </main>
  );
}

export default CardMatchPage;
