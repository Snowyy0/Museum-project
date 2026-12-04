import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
    title: string;
    onClose: () => void;
    children: ReactNode;
    closeLabel?: string;
    closeIcon?: ReactNode;
    className?: string;
    headingLevel?: 'h1' | 'h2';
}

/** Native modal dialog: named, focus placed inside, Escape closes, focus returns to the opener. */
export function Modal ({ title, onClose, children, closeLabel = 'Fermer', closeIcon, className = '', headingLevel = 'h2' }: Props)
{
    const ref = useRef<HTMLDialogElement>(null);
    const id = useId();
    const downOnBackdrop = useRef(false);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (!dialog.open) dialog.showModal();
        dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        return () => {
            if (dialog.open) dialog.close();
            const target = opener && opener.isConnected && opener !== document.body ? opener : document.getElementById('game-container');
            window.setTimeout(() => {
                if (!document.querySelector('dialog[open]')) target?.focus();
            }, 0);
        };
    }, []);

    const Heading = headingLevel;
    return (
        <dialog
            ref={ref}
            className={`modal modal--enter ${className}`}
            aria-labelledby={id}
            onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
            onPointerUp={(e) => {
                if (downOnBackdrop.current && e.target === e.currentTarget) onClose();
                downOnBackdrop.current = false;
            }}
            onCancel={(e) => { e.preventDefault(); onClose(); }}
        >
            <div className="modal__inner">
                <div className="modal__head">
                    <Heading id={id} tabIndex={-1} data-autofocus>{title}</Heading>
                    <button type="button" className="btn btn--small" onClick={onClose}>{closeIcon}{closeLabel}</button>
                </div>
                {children}
            </div>
        </dialog>
    );
}
