/** Product rules shared by the app and the backend. */
export const MAX_ROOM_MEMBERS = 4;
export const DEFAULT_QUESTION_COUNT = 10;
export const MIN_QUESTION_COUNT = 1;
export const MAX_QUESTION_COUNT = 20;
export const ADULT_MIN_AGE = 18;

export function clampQuestionCount(n: number): number {
  return Math.min(MAX_QUESTION_COUNT, Math.max(MIN_QUESTION_COUNT, Math.round(n)));
}

/** Whole years between a birth date (ms since epoch) and now. */
export function ageFrom(birthDate: number, now: number = Date.now()): number {
  const b = new Date(birthDate);
  const n = new Date(now);
  let age = n.getUTCFullYear() - b.getUTCFullYear();
  const m = n.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && n.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

/** Stable Agora uid (unsigned 32-bit, never 0) for a profile id. */
export function agoraUid(profileId: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < profileId.length; i++) {
    h ^= profileId.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h === 0 ? 1 : h;
}

export const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;
