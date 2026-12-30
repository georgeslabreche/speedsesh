const LINES =
  '<circle cx="21" cy="5.5" r="3.2"/><path d="M18.5 10.5 14 19M18.5 10.5l4.5 4.5 4.5-2M18.5 10.5l-7 .5-3 5M14 19l6 4-2 7.5M14 19l-3.5 6H4"/>';

/** A running stick figure. The white outline keeps it clear on the map. */
export const RUNNER_SVG = `<svg viewBox="0 0 32 34" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="7">${LINES}</g><g stroke="#1d5fa8" stroke-width="3">${LINES}</g></svg>`;
