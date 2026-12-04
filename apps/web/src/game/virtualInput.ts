// Direction held on the on-screen touch pad, read by the scenes alongside keys and gamepad.
export const virtualInput = { x: 0, y: 0 };

/** The game owns gamepad and keys only when its stage has focus and no dialog is open. */
export function gameHasFocus (): boolean
{
    return document.activeElement?.id === 'game-container' && !document.querySelector('dialog[open]') && !document.querySelector('litha-coffee-loader');
}
