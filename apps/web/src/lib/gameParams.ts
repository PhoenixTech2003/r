import { CATEGORY_IDS, DEFAULT_QUESTION_COUNT, clampQuestionCount, type CategoryId } from "@r/shared";

export type GameParams = {
  mode: "standard" | "custom";
  categories: string;
  customGameId?: string;
  name?: string;
  count?: string;
  adult?: string;
  invite?: string;
  roomId?: string;
};

export function parseCategories(raw: string | null | undefined): CategoryId[] {
  return (raw ?? "")
    .split(",")
    .filter((c): c is CategoryId => (CATEGORY_IDS as readonly string[]).includes(c));
}

export function parseCount(raw: string | null | undefined): number {
  return raw ? clampQuestionCount(Number(raw)) : DEFAULT_QUESTION_COUNT;
}

export function buildSearchParams(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, value);
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}
