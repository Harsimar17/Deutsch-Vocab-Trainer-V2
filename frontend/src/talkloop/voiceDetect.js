// Is this mic chunk a voice, or a knock, a rustle or a chair? A vowel repeats itself at the
// speaker's pitch (70-400 Hz), so a delayed copy of it matches; noise doesn't.
const WINDOW = 800; // 50 ms at 16 kHz
const MIN_LAG = 40; // 400 Hz
const MAX_LAG = 229; // 70 Hz
const MIN_MATCH = 0.5;

function pitched(x, from) {
  const end = from + WINDOW - MAX_LAG;
  const match = (lag) => {
    let xy = 0, xx = 0, yy = 0;
    for (let i = from; i < end; i++) {
      const a = x[i], b = x[i + lag];
      xy += a * b; xx += a * a; yy += b * b;
    }
    return xx && yy ? xy / Math.sqrt(xx * yy) : 0;
  };
  // Only a real peak counts: a low rumble matches best at the shortest delay and just falls off.
  let before = match(MIN_LAG - 1), here = match(MIN_LAG);
  for (let lag = MIN_LAG; lag < MAX_LAG; lag++) {
    const after = match(lag + 1);
    if (here >= MIN_MATCH && here > before && here >= after) return true;
    before = here;
    here = after;
  }
  return false;
}

// chunk: 16 kHz 16-bit mono.
export function isVoiced(chunk) {
  // Cut what is below speech (desk thumps, rumble, DC) first.
  const x = new Float32Array(chunk.length);
  let y = 0, last = chunk[0] ?? 0;
  for (let i = 0; i < chunk.length; i++) {
    y = 0.96 * (y + chunk[i] - last);
    last = chunk[i];
    x[i] = y;
  }
  for (let from = 0; from + WINDOW <= x.length; from += WINDOW / 2) if (pitched(x, from)) return true;
  return false;
}

// Speech starts with two voiced chunks of about the same loudness; a knock that rings dies away at
// once. recent: each chunk's RMS if voiced, else 0.
export const ONSET_WINDOW = 5; // chunks
const ONSET_VOICED = 2;
export const speechStarted = (recent) => {
  const loudest = Math.max(...recent);
  return recent.filter((r) => r > 0 && r >= loudest * 0.4).length >= ONSET_VOICED;
};
