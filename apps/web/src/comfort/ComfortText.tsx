import { useEffect, useState } from 'react';
import type { Exhibit } from '@musea/shared';
import { ADAPT_LABELS } from '@musea/shared/adapt';
import { PRESETS } from './presets';
import { useComfort } from './state';
import { adaptPlaque, type Adaptation } from './api';
import { noteReading } from './behaviour';
import { canSpeak, speak, stopSpeaking } from './speech';

/** Narration controls: the device voice reads the script on request only (sound is never automatic). */
function Listen ({ lines }: { lines: readonly string[] })
{
    const [available, setAvailable] = useState(canSpeak);
    const [speaking, setSpeaking] = useState(false);
    useEffect(() => {
        if (typeof speechSynthesis === 'undefined') return;
        const update = (): void => setAvailable(canSpeak());
        speechSynthesis.addEventListener('voiceschanged', update);
        return () => { speechSynthesis.removeEventListener('voiceschanged', update); stopSpeaking(); };
    }, []);
    if (!available) return <p className="small-copy flush">Aucune voix française n’est installée sur cet appareil : lis le script ci-dessus, ou utilise ton lecteur d’écran.</p>;
    return (
        <div className="guide__actions">
            {speaking
                ? <button type="button" className="btn btn--small" onClick={() => { stopSpeaking(); setSpeaking(false); }}>Arrêter la lecture</button>
                : <button type="button" className="btn btn--small btn--primary" onClick={() => { setSpeaking(true); speak(lines, () => setSpeaking(false)); }}>Écouter la plaque</button>}
        </div>
    );
}

/**
 * The plaque's summary and text. With a comfort profile that rewrites text, shows the rewrite
 * (AI or labelled local version) first and keeps the original one click away.
 */
export function ComfortText ({ exhibit, track = true }: { exhibit: Exhibit; track?: boolean })
{
    const active = useComfort((s) => s.active);
    const mode = active ? PRESETS[active].rewrite : null;
    const [result, setResult] = useState<{ key: string; value: Adaptation } | null>(null);
    const key = mode ? `${exhibit.id}:${mode}` : '';

    useEffect(() => {
        if (!mode) return;
        let live = true;
        void adaptPlaque(exhibit.id, mode).then((value) => { if (live) setResult({ key: `${exhibit.id}:${mode}`, value }); });
        return () => { live = false; };
    }, [exhibit.id, mode]);

    // Time on the plaque feeds the wheel's « long reading » and « quick close » signals.
    useEffect(() => {
        if (!track) return;
        const opened = performance.now();
        return () => noteReading((performance.now() - opened) / 1000);
    }, [exhibit.id, track]);

    const original = <>
        <p className="plaque__summary">{exhibit.summary}</p>
        <p>{exhibit.longText}</p>
    </>;
    if (!mode || !active) return original;
    const adaptation = result?.key === key ? result.value : null;
    const List = mode === 'puces' ? 'ul' : 'div';
    return (
        <div className={`comfort-text comfort-text--${mode}`}>
            <p className="comfort-text__label">
                <span className="fiction-label">{ADAPT_LABELS[mode]}</span>{' '}
                <span className="small-copy">
                    {adaptation === null ? 'Adaptation en cours…' : adaptation.source === 'model' ? 'Version IA, vérifiée sur la plaque' : 'Version locale · IA hors ligne'}
                    {' · profil '}{PRESETS[active].label}
                </span>
            </p>
            {adaptation && <List className="comfort-text__lines" aria-live="polite">
                {adaptation.lines.map((line, i) => (mode === 'puces' ? <li key={i}>{line}</li> : <p key={i}>{line}</p>))}
            </List>}
            {adaptation && mode === 'audio' && <Listen lines={adaptation.lines} />}
            <details className="disclosure comfort-text__original">
                <summary>Texte original de la plaque</summary>
                {original}
            </details>
        </div>
    );
}
