import { useEffect, useRef, useState } from "react";

/** The value once it has stopped changing for `ms`. For searches while typing. */
export function useDebounced<T>(value: T, ms = 150): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** Runs at once, then ignores calls for `ms`. Stops a double tap acting twice. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, ms: number, now = Date.now) {
  let last = -Infinity;
  return (...args: A) => {
    if (now() - last < ms) return;
    last = now();
    fn(...args);
  };
}

/** throttle() that keeps its timer between renders and always calls the newest `fn`. */
export function useThrottled<A extends unknown[]>(fn: (...args: A) => void, ms = 600) {
  const latest = useRef(fn);
  latest.current = fn;
  const [run] = useState(() => throttle((...args: A) => latest.current(...args), ms));
  return run;
}
