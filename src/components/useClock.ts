"use client";
import { useCallback, useEffect, useState } from "react";

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A clock for the drawing. It jumps straight to the end for people who asked for less motion. */
export function useClock(end: number) {
  const [run, setRun] = useState(0);
  const [clock, setClock] = useState(0);
  const start = useCallback(() => {
    setClock(still() ? Infinity : 0);
    setRun((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!run || still()) return;
    let frame = 0;
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      if (now - t0 >= end) return setClock(Infinity);
      setClock(now - t0);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, end]);
  return { clock, start, running: run > 0, done: run > 0 && clock === Infinity };
}
