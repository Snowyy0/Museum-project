import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
    title: string;
    onClose: () => void;
    children: ReactNode;
    closeLabel?: string;
    className?: string;
    headingLevel?: 'h1' | 'h2';
}

/** Native modal dialog: named, focus placed inside, Escape closes, focus returns to the opener. */
function topDialog (): HTMLDialogElement | null
{
    const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    return open[open.length - 1] ?? null;
}

export function Modal ({ title, onClose, children, closeLabel = 'Fermer', className = '', headingLevel = 'h2' }: Props)
{
    const ref = useRef<HTMLDialogElement>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    const id = useRef(`dlg-${Math.random().toString(36).slice(2)}`).current;

    useEffect(() => {
        const dialog = ref.current!;
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (!dialog.open) dialog.showModal();
        // Focus one control on open: the marked first action, otherwise the first control of the body.
        const first = dialog.querySelector<HTMLElement>('[data-autofocus]')
            ?? dialog.querySelector<HTMLElement>('.modal__inner > :not(.modal__head) :is(button, a[href], select, input):not([disabled])')
            ?? dialog.querySelector<HTMLElement>('.modal__head button');
        first?.focus();
        // The mouse may move focus, but never leaves the screen with nothing selected.
        let last: HTMLElement | null = first;
        const onFocusIn = (e: FocusEvent): void => {
            if (e.target === dialog) { (last && dialog.contains(last) ? last : first)?.focus(); return; }
            if (e.target instanceof HTMLElement && dialog.contains(e.target)) last = e.target;
        };
        const onPointerUp = (): void => {
            window.setTimeout(() => {
                const active = document.activeElement;
                if (dialog.open && dialog === topDialog() && (!dialog.contains(active) || active === dialog)) (last && dialog.contains(last) ? last : first)?.focus();
            }, 0);
        };
        dialog.addEventListener('focusin', onFocusIn);
        dialog.addEventListener('pointerup', onPointerUp);
        return () => {
            dialog.removeEventListener('focusin', onFocusIn);
            dialog.removeEventListener('pointerup', onPointerUp);
            if (dialog.open) dialog.close();
            const target = opener && opener.isConnected && opener !== document.body ? opener : document.getElementById('game-container');
            window.setTimeout(() => target?.focus(), 0);
        };
    }, []);

    const Heading = headingLevel;
    return (
        <dialog
            ref={ref}
            className={`modal modal--enter ${className}`}
            aria-labelledby={id}
            onCancel={(e) => { e.preventDefault(); onCloseRef.current(); }}
        >
            <div className="modal__inner">
                <div className="modal__head">
                    <Heading id={id} tabIndex={-1}>{title}</Heading>
                    <button type="button" className="btn btn--small" onClick={() => onCloseRef.current()}>{closeLabel}</button>
                </div>
                {children}
            </div>
        </dialog>
    );
}
