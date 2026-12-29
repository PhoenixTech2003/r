import { CATEGORY_IDS, DEFAULT_QUESTION_COUNT, clampQuestionCount, type CategoryId } from "@r/shared";

/** Route params passed between the new-game screens. All strings, as Expo Router requires. */
export type GameParams = {
  mode: "standard" | "custom";
  categories: string;
  customGameId?: string;
  name?: string;
  count?: string;
  adult?: string;
  /** A friend to pre-select on the invite screen. */
  invite?: string;
  /** For a new jigsaw: the uploaded photo's id, its size in pixels, and how many pieces. */
  puzzle?: string;
  width?: string;
  height?: string;
  pieces?: string;
};

export function parseCategories(raw: string | undefined): CategoryId[] {
  return (raw ?? "")
    .split(",")
    .filter((c): c is CategoryId => (CATEGORY_IDS as readonly string[]).includes(c));
}

export function parseCount(raw: string | undefined) {
  return raw ? clampQuestionCount(Number(raw)) : DEFAULT_QUESTION_COUNT;
}
