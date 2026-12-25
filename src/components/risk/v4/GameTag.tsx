import { gameKey, gameLabel } from "./riskModel";
import "./GameTag.css";

/** The mark of the game (CS2 / Dota 2) in the colour of its text. */
export const GameMark = ({ game }: { game: string }) => (
  <i className={`mq4r-gm is-${gameKey(game)}`} aria-hidden="true" />
);

/** `short` — the mark alone, where the name of the team needs the room. */
export const GameTag = ({
  game,
  short = false,
}: {
  game: string;
  short?: boolean;
}) => (
  <span
    className={`mq4r-gchip${short ? " is-short" : ""}`}
    title={short ? gameLabel(game) : undefined}
  >
    <GameMark game={game} />
    {short ? (
      <span className="mq4t-sr">{gameLabel(game)}</span>
    ) : (
      gameLabel(game)
    )}
  </span>
);
