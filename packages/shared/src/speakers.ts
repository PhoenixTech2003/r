export const SPEAKER_INTERVAL_MS = 120;

// A brief gap between syllables shouldn't blink the ring. Each person has
// their own deadline because Agora can report local and remote audio separately.
const HOLD_MS = 2 * SPEAKER_INTERVAL_MS;

export function createSpeakerTracker(onChange: (speaking: Set<number>) => void) {
  const timers = new Map<number, ReturnType<typeof setTimeout>>();

  function stop(uid: number) {
    const timer = timers.get(uid);
    if (timer === undefined) return;
    clearTimeout(timer);
    timers.delete(uid);
    onChange(new Set(timers.keys()));
  }

  function hear(uid: number) {
    const previous = timers.get(uid);
    if (previous !== undefined) clearTimeout(previous);
    timers.set(uid, setTimeout(() => stop(uid), HOLD_MS));
    if (previous === undefined) onChange(new Set(timers.keys()));
  }

  function clear() {
    if (!timers.size) return;
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    onChange(new Set());
  }

  return { hear, stop, clear };
}
