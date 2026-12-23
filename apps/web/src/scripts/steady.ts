/**
 * Says after each picture whether a movement still runs smoothly. It takes the time since the last picture, in
 * milliseconds. Time in slow pictures (under 45 a second) adds up, and time in quick ones takes it away again. One
 * picture counts for 0.3 seconds at most, so a single hitch, such as a page still loading, does not end it.
 */
export function steady() {
  let late = 0;
  return (step: number) => {
    late = Math.max(0, late + (step > 22 ? Math.min(step, 300) : -step));
    return late < 900;
  };
}
