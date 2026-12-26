/** The glint on the name, from the styles of index.html. */
const SHIMMER = 'loader-shimmer';

/** Removes the screen that index.html shows before React is here. */
export function hideInitialLoader(): void {
  const loader = document.getElementById('initial-loader');
  if (!loader) return;

  loader.classList.add('loader-hidden');
  setTimeout(() => loader.remove(), 600);
}

/**
 * Counts the glint on the name from the opening of the page, like the script
 * in index.html does. One loading screen then takes over from the other with
 * the glint in the same place.
 */
export function alignLoaderAnimations(root: HTMLElement): void {
  for (const animation of root.getAnimations?.({ subtree: true }) ?? []) {
    const name = (animation as CSSAnimation).animationName;
    if (name === SHIMMER) animation.startTime = 0;
  }
}
