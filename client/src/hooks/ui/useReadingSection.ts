import { useEffect, useRef, useState, type RefObject } from 'react';

/** A section is read when its beginning is above this part of the screen. */
const READING_LINE = 0.3;
/** With these the reader scrolls by themself. */
const OWN_MOVES = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

/**
 * Which of the sections in the list is being read, and the way to another one.
 * The last ones may be too short to come to the top of the screen, so a chosen
 * section stays the current one until the reader moves the page.
 */
export function useReadingSection(listRef: RefObject<HTMLElement | null>) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const isChosenRef = useRef(false);

  useEffect(() => {
    const update = () => {
      const list = listRef.current;
      if (isChosenRef.current || !list) return;
      const sections = [...list.children];
      const { scrollHeight } = document.documentElement;
      const isAtEnd = window.scrollY + window.innerHeight >= scrollHeight - 4;
      const line = window.innerHeight * READING_LINE;
      const index = isAtEnd
        ? sections.length - 1
        : sections.findLastIndex(
            (section) => section.getBoundingClientRect().top <= line,
          );
      setCurrentIndex(Math.max(0, index));
    };
    const release = () => {
      isChosenRef.current = false;
    };

    window.addEventListener('scroll', update, { passive: true });
    for (const move of OWN_MOVES) {
      window.addEventListener(move, release, { passive: true });
    }
    return () => {
      window.removeEventListener('scroll', update);
      for (const move of OWN_MOVES) window.removeEventListener(move, release);
    };
  }, [listRef]);

  const goTo = (index: number) => {
    isChosenRef.current = true;
    setCurrentIndex(index);
    listRef.current?.children[index]?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return { currentIndex, goTo };
}
