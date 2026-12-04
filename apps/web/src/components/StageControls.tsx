import { useEffect, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { virtualInput } from '../game/virtualInput';

/** Pause and exit controls kept inside the stage's safe area (the score is the memory meter). */
export function StageControls ({ onPause, onHall }: { onPause: () => void; onHall: () => void })
{
    return (
        <div className="stage-controls">
            <button type="button" className="btn btn--small" onClick={onPause}>Pause</button>
            <button type="button" className="btn btn--small" onClick={onHall}>Hall</button>
        </div>
    );
}

const DIRS: Array<{ label: string; x: number; y: number; glyph: string; area: string }> = [
    { label: 'Marcher vers le haut', x: 0, y: -1, glyph: '▲', area: 'up' },
    { label: 'Marcher vers la gauche', x: -1, y: 0, glyph: '◀', area: 'left' },
    { label: 'Marcher vers la droite', x: 1, y: 0, glyph: '▶', area: 'right' },
    { label: 'Marcher vers le bas', x: 0, y: 1, glyph: '▼', area: 'down' }
];

/** On-screen directional pad and action button, shown on touch screens. */
export function TouchPad ()
{
    const [coarse, setCoarse] = useState(() => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    useEffect(() => {
        const onTouch = (): void => setCoarse(true);
        window.addEventListener('touchstart', onTouch, { once: true, passive: true });
        return () => window.removeEventListener('touchstart', onTouch);
    }, []);
    if (!coarse) return null;
    const hold = (x: number, y: number) => (e: React.PointerEvent): void => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        virtualInput.x = x; virtualInput.y = y;
    };
    const release = (): void => { virtualInput.x = 0; virtualInput.y = 0; };
    return (
        <div className="touchpad" role="group" aria-label="Commandes tactiles">
            <div className="touchpad__dirs">
                {DIRS.map((d) => (
                    <button key={d.area} type="button" className="btn" style={{ gridArea: d.area }} aria-label={d.label}
                        onPointerDown={hold(d.x, d.y)} onPointerUp={release} onPointerCancel={release} onPointerLeave={release}
                        onContextMenu={(e) => e.preventDefault()}>{d.glyph}</button>
                ))}
            </div>
            <button type="button" className="btn btn--primary touchpad__act" onClick={() => EventBus.emit('react:interact-near')}>Agir</button>
        </div>
    );
}
