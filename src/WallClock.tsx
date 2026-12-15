import { useEffect, useState } from "react";
import { berlinTime } from "./berlin-time";
import type { Item } from "./model";

export function WallClock({ it }: { it: Item }) {
  const [time, setTime] = useState(() => berlinTime());
  useEffect(() => {
    let next: ReturnType<typeof setTimeout>;
    function sync() {
      clearTimeout(next);
      const now = Date.now();
      setTime(berlinTime(now));
      // Re-read the clock after sleep and on every minute boundary.
      next = setTimeout(sync, 60000 - (now % 60000) + 10);
    }
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(next);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <time
      aria-label={"Uhrzeit in Berlin " + time}
      dateTime={time}
      className="wall-clock"
      style={{
        color: it.color,
        fontSize: Math.min(it.w * 0.305, it.h * 0.78),
        borderRadius: Math.min(it.w, it.h) * 0.12,
      }}
    >
      {time}
    </time>
  );
}
