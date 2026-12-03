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
        dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        return () => {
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
                    <Heading id={id} tabIndex={-1} data-autofocus>{title}</Heading>
                    <button type="button" className="btn btn--small" onClick={() => onCloseRef.current()}>{closeLabel}</button>
                </div>
                {children}
            </div>
        </dialog>
    );
}
