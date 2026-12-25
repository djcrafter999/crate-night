/** The pause before a second click counts: longer than the 500 ms in which systems take two clicks as a double click. */
export const CONFIRM_PAUSE_MS = 600;

/** The part of an HTML button that `confirmButton` uses. */
export interface ConfirmableButton {
  textContent: string | null;
  addEventListener(type: 'click', listener: (e: { readonly timeStamp: number }) => void): void;
}

/**
 * Makes a button act only on a second click, after a pause: the first click
 * changes its label to ask again. A click within the pause after the one
 * before it does nothing, so a double click (or more) never confirms.
 */
export function confirmButton(button: ConfirmableButton, options: { readonly label: string; readonly again: string; readonly confirmed: () => void }): void {
  let lastClick: number | null = null;
  button.textContent = options.label;
  button.addEventListener('click', ({ timeStamp }) => {
    const confirms = lastClick !== null && timeStamp - lastClick >= CONFIRM_PAUSE_MS;
    lastClick = confirms ? null : timeStamp;
    button.textContent = confirms ? options.label : options.again;
    if (confirms) options.confirmed();
  });
}
