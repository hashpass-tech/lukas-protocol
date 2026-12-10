'use client';

import { useEffect, useRef, useState } from 'react';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$#%&*';

interface DecryptTextProps {
  /** Sequence of strings to decrypt through, in order (e.g. ['$LKS', '$LUKAS']). */
  words: readonly string[];
  /** How long (ms) a fully-resolved word stays on screen before decrypting to the next one. */
  holdMs?: number;
  /** How often (ms) the scrambled characters are re-randomized while decrypting. */
  scrambleMs?: number;
  /** Delay (ms) between each character locking into its final value. */
  revealStepMs?: number;
  /** Delay (ms) before the animation starts playing. */
  startDelayMs?: number;
  /** Replay from the start once the sequence completes. */
  loop?: boolean;
  className?: string;
  /** Visually hidden text for screen readers (defaults to the final word). */
  srLabel?: string;
}

/**
 * Cycles through `words`, "decrypting" from one to the next: characters
 * scramble through random glyphs and lock in left-to-right, terminal-style.
 * Used to showcase the $LKS -> $LUKAS rebrand as a short animated reveal.
 */
export function DecryptText({
  words,
  holdMs = 1800,
  scrambleMs = 40,
  revealStepMs = 50,
  startDelayMs = 0,
  loop = true,
  className,
  srLabel,
}: DecryptTextProps) {
  const [display, setDisplay] = useState(words[0] ?? '');
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (words.length < 2) {
      setDisplay(words[0] ?? '');
      return;
    }

    const track = (t: ReturnType<typeof setTimeout>) => {
      timeouts.current.push(t);
      return t;
    };

    const clearAll = () => {
      timeouts.current.forEach(clearTimeout);
      timeouts.current = [];
      if (interval.current) clearInterval(interval.current);
    };

    const randomChar = () => SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];

    const decryptTo = (target: string, onDone: () => void) => {
      let revealed = 0;

      const tick = () => {
        setDisplay(
          target
            .split('')
            .map((char, i) => (char === ' ' || i < revealed ? char : randomChar()))
            .join('')
        );
      };

      if (interval.current) clearInterval(interval.current);
      interval.current = setInterval(tick, scrambleMs);
      tick();

      const revealNext = () => {
        revealed += 1;
        if (revealed > target.length) {
          if (interval.current) clearInterval(interval.current);
          setDisplay(target);
          onDone();
          return;
        }
        track(setTimeout(revealNext, revealStepMs));
      };

      track(setTimeout(revealNext, revealStepMs));
    };

    let index = 0;

    const runNext = () => {
      const nextIndex = index + 1 >= words.length ? 0 : index + 1;
      if (nextIndex === 0 && !loop) return;
      index = nextIndex;
      decryptTo(words[index], () => track(setTimeout(runNext, holdMs)));
    };

    const start = track(
      setTimeout(() => {
        setDisplay(words[0]);
        track(setTimeout(runNext, holdMs));
      }, startDelayMs)
    );

    return () => {
      clearTimeout(start);
      clearAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words.join('|'), holdMs, scrambleMs, revealStepMs, startDelayMs, loop]);

  return (
    <span className={className} aria-live="off">
      <span aria-hidden="true">{display}</span>
      <span className="sr-only">{srLabel ?? words[words.length - 1]}</span>
    </span>
  );
}
