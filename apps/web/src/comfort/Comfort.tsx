import { useEffect } from 'react';
import { PRESETS } from './presets';
import { useComfort, clearPreset } from './state';
import { watchBehaviour } from './behaviour';

/** App shell: profile attributes on <html> (read by comfort.css) and the in-browser signal watch. */
export function useComfortDocument (): void
{
    const active = useComfort((s) => s.active);
    const font = useComfort((s) => s.font);
    useEffect(() => watchBehaviour(), []);
    useEffect(() => {
        const root = document.documentElement;
        if (active) root.dataset.comfort = active;
        else delete root.dataset.comfort;
        root.dataset.comfortFont = font;
    }, [active, font]);
}

/** Shows the active profile everywhere, with a one-click way back to the normal display. */
export function ComfortBadge ()
{
    const active = useComfort((s) => s.active);
    if (!active) return null;
    return (
        <p className="comfort-badge">
            <span>Confort : <strong>{PRESETS[active].label}</strong></span>
            <button type="button" className="btn btn--small" onClick={clearPreset}>Affichage normal</button>
        </p>
    );
}
