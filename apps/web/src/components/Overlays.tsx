import { useEffect, useRef } from 'react';
import { catalogue } from '@musea/shared/content';
import { useStore, dismissGuide, silenceGuide, announce, updateSettings, store, type GuideAction } from '../state/store';
import { navigate } from '../router';
import { exhibitPath } from '@musea/shared';
import { t } from '../guide';
import { getMuseaMoodPortrait } from '../game/art/characters';

export function GuidePanel ({ onAction, onOpenChat }: { onAction: (a: GuideAction) => void; onOpenChat?: () => void })
{
    const msg = useStore((s) => s.guide.message);
    const enabled = useStore((s) => s.settings.guideEnabled);
    const compact = useStore((s) => s.settings.guideCompact);
    const mood = useStore((s) => s.mascotMood);
    const speaker = useRef<HTMLHeadingElement>(null);
    const reveal = useRef<HTMLButtonElement>(null);
    const opener = useRef<HTMLElement | null>(null);
    useEffect(() => {
        if (msg?.id !== 'talk') { opener.current = null; return; }
        const active = document.activeElement;
        if (active instanceof HTMLElement && active !== speaker.current) opener.current = active;
        (speaker.current ?? reveal.current)?.focus();
    }, [msg]);

    if (!msg) return null;
    const close = (mute: boolean): void => {
        if (mute) { silenceGuide(); announce(t('silenced')); }
        else dismissGuide();
        if (opener.current?.isConnected) opener.current.focus();
        else document.getElementById('lieu')?.focus({ preventScroll: true });
    };
    if (compact) return (
        <aside className="guide dialogue guide--compact" aria-label="MUSEA, guide holographique">
            <button type="button" className="btn btn--small" ref={reveal} onClick={() => {
                updateSettings({ guideCompact: false });
                requestAnimationFrame(() => speaker.current?.focus());
            }}>Voir le conseil de MUSEA</button>
            {enabled && <button type="button" className="btn btn--small btn--quiet" onClick={() => close(true)}>Masquer le guide</button>}
        </aside>
    );
    const action = msg.action;
    const portrait = getMuseaMoodPortrait(mood === 'idle' ? 'wave' : mood);

    return (
        <aside className="guide dialogue" aria-label="MUSEA, guide holographique">
            <div className="guide__head">
                {portrait && <span className="guide__avatar" aria-hidden="true"><img src={portrait} alt="" /></span>}
                <h2 className="guide__name" tabIndex={-1} ref={speaker} aria-describedby="musea-advice">MUSEA <span>Guide du musée</span></h2>
            </div>
            <p className="guide__text" id="musea-advice">{msg.text}</p>
            <div className="guide__actions">
                {action && (action.href
                    ? <a className="btn btn--small btn--primary" href={action.href} onClick={() => dismissGuide()}>{action.label}</a>
                    : <button type="button" className="btn btn--small btn--primary" onClick={() => { dismissGuide(); onAction(action); }}>{action.label}</button>)}
                {onOpenChat && <button type="button" className="btn btn--small" onClick={onOpenChat}>Discuter avec MUSEA</button>}
                <button type="button" className="btn btn--small btn--quiet" onClick={() => close(false)}>Fermer ce conseil</button>
                <button type="button" className="btn btn--small btn--quiet" onClick={() => {
                    updateSettings({ guideCompact: true });
                    requestAnimationFrame(() => reveal.current?.focus());
                }}>Réduire</button>
                {enabled && <button type="button" className="btn btn--small btn--quiet" onClick={() => close(true)}>Masquer le guide</button>}
            </div>
        </aside>
    );
}

export function MemoryMeter ()
{
    const restored = useStore((s) => s.restored);
    const balance = useStore((s) => s.balance);
    const total = catalogue.exhibits.length;
    const count = restored.filter((id) => catalogue.byId.has(id)).length;
    return (
        <div className="meter dialogue">
            <div className="meter__label">
                <span>Souvenirs restaurés</span>
                <strong>{count} / {total}</strong>
            </div>
            <progress className="meter__bar" value={count} max={total || 1} aria-label="Souvenirs restaurés" />
            <span className="meter__tokens">Jetons Mémoire : <strong>{balance}</strong></span>
        </div>
    );
}

export function goToTourStop (index: number): void
{
    const s = store.get();
    const currentTour = s.tour;
    if (!currentTour) return;
    const tour = catalogue.tours.find((t) => t.id === currentTour.id);
    if (!tour) return;
    if (index < 0 || index >= tour.stops.length) return;
    store.set({ tour: { id: tour.id, index } });
    navigate(exhibitPath(tour.stops[index]));
}

export function endTour (): void
{
    store.set({ tour: null });
    navigate('/');
}

export function TourBar ()
{
    const state = useStore((s) => s.tour);
    if (!state) return null;
    const tour = catalogue.tours.find((t) => t.id === state.id);
    if (!tour) return null;
    const stop = catalogue.byId.get(tour.stops[state.index]);
    const last = state.index === tour.stops.length - 1;
    return (
        <section className="tour-bar dialogue" aria-label="Visite guidée en cours">
            <p><strong>{tour.title}</strong> · Étape {state.index + 1} sur {tour.stops.length}</p>
            <p>{stop ? <><a href={exhibitPath(stop.id)}>{stop.title}</a> ({stop.year})</> : "Souvenir indisponible."}</p>
            <div className="tour-bar__actions">
                <button type="button" className="btn btn--small" disabled={state.index === 0} onClick={() => goToTourStop(state.index - 1)}>Étape précédente</button>
                {last
                    ? <button type="button" className="btn btn--small btn--primary" onClick={endTour}>Terminer la visite</button>
                    : <button type="button" className="btn btn--small btn--primary" onClick={() => goToTourStop(state.index + 1)}>Étape suivante</button>}
                {!last && <button type="button" className="btn btn--small" onClick={endTour}>Quitter la visite</button>}
            </div>
        </section>
    );
}
