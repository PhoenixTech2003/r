import { DECK_BG } from "./illustrations";

export const GAME_LIBRARY = [
  {
    title: "Relationship cards",
    description: "Take turns answering questions about each other, from silly to serious.",
    players: "2–4 players",
    scene: "deck",
    background: DECK_BG,
    path: "/new-cards",
  },
  {
    title: "Jigsaw puzzle",
    description: "Turn a favourite photo into a puzzle and put it back together, solo or with friends.",
    players: "1–4 players",
    scene: "jigsaw",
    background: "#8CC5C0",
    path: "/new-puzzle",
  },
] as const;
