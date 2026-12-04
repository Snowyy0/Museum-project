import { catalogue } from '@musea/shared/content';
import { useStore, dismissGuide, silenceGuide, store, type GuideAction } from '../state/store';
import { navigate } from '../router';
import { exhibitPath } from '@musea/shared';

export function GuidePanel ({ onAction }: { onAction: (a: GuideAction) => void })
{
    const guide = useStore((s) => s.guide);
    const settings = useStore((s) => s.settings);
    const msg = guide.message;
    if (!msg) return null;
    const action = msg.action;
    return (
        <aside className="guide dialogue guide--enter" key={msg.seq} aria-label="MUSEA, guide holographique">
            <p className="guide__name">MUSEA</p>
            <p className="guide__text">{msg.text}</p>
            <div className="guide__actions">
                {action && (action.href
                    ? <a className="btn btn--small btn--primary" href={action.href} onClick={() => dismissGuide()}>{action.label}</a>
                    : <button type="button" className="btn btn--small btn--primary" onClick={() => { dismissGuide(); onAction(action); }}>{action.label}</button>)}
                <button type="button" className="btn btn--small" onClick={() => dismissGuide()}>Plus tard</button>
                {settings.guideEnabled && <button type="button" className="btn btn--small" onClick={() => silenceGuide()}>Masquer le guide</button>}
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
                <span aria-hidden="true">MÉMOIRE</span>
                <span>Souvenirs restaurés : <strong>{count} / {total}</strong></span>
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
