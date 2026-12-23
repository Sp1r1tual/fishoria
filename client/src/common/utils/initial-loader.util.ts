/** The names of the endless animations in the styles of index.html. */
const ENDLESS = ['loader-spin', 'loader-float', 'loader-shimmer'];

/** Removes the screen that index.html shows before React is here. */
export function hideInitialLoader(): void {
  const loader = document.getElementById('initial-loader');
  if (!loader) return;

  loader.classList.add('loader-hidden');
  setTimeout(() => loader.remove(), 600);
}

/**
 * Counts the ring's turn from the opening of the page, like the script in
 * index.html does. One loading screen then takes over from the other with the
 * ring in the same position.
 */
export function alignLoaderAnimations(root: HTMLElement): void {
  for (const animation of root.getAnimations?.({ subtree: true }) ?? []) {
    const name = (animation as CSSAnimation).animationName;
    if (ENDLESS.includes(name)) animation.startTime = 0;
  }
}
