import { catalogue } from '@musea/shared/content';
import { useStore, dismissGuide, silenceGuide, store, type GuideAction } from '../state/store';
import { navigate } from '../router';
import { exhibitPath } from '@musea/shared';

export function GuidePanel ({ onAction }: { onAction: (a: GuideAction) => void })
{
    const { guide, settings } = useStore();
    const msg = guide.message;
    if (!msg) return null;
    return (
        <aside className="guide dialogue guide--enter" key={msg.seq} aria-label="MUSEA, guide holographique">
            <p className="guide__name">MUSEA</p>
            <p className="guide__text">{msg.text}</p>
            <div className="guide__actions">
                {msg.action && (msg.action.href
                    ? <a className="btn btn--small btn--primary" href={msg.action.href} onClick={() => dismissGuide()}>{msg.action.label}</a>
                    : <button type="button" className="btn btn--small btn--primary" onClick={() => { dismissGuide(); onAction(msg.action!); }}>{msg.action.label}</button>)}
                <button type="button" className="btn btn--small" onClick={() => dismissGuide()}>Plus tard</button>
                {settings.guideEnabled && <button type="button" className="btn btn--small" onClick={() => silenceGuide()}>Masquer le guide</button>}
            </div>
        </aside>
    );
}

export function MemoryMeter ()
{
    const { restored, balance } = useStore();
    const total = catalogue.exhibits.length;
    const pct = Math.round((restored.length / total) * 100);
    return (
        <div className="meter dialogue">
            <div className="meter__label">
                <span aria-hidden="true">MÉMOIRE</span>
                <span>Souvenirs restaurés : <strong>{restored.length} / {total}</strong></span>
            </div>
            <div className="meter__bar" aria-hidden="true"><div className="meter__fill" style={{ width: `${pct}%` }} /></div>
            <span className="meter__tokens">Jetons Mémoire : <strong>{balance}</strong></span>
        </div>
    );
}

export function goToTourStop (index: number): void
{
    const s = store.get();
    if (!s.tour) return;
    const tour = catalogue.tours.find((t) => t.id === s.tour!.id);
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
    const { tour: state } = useStore();
    if (!state) return null;
    const tour = catalogue.tours.find((t) => t.id === state.id);
    if (!tour) return null;
    const stop = catalogue.byId.get(tour.stops[state.index])!;
    const last = state.index === tour.stops.length - 1;
    return (
        <section className="tour-bar dialogue" aria-label="Visite guidée en cours">
            <p><strong>{tour.title}</strong> · Étape {state.index + 1} sur {tour.stops.length}</p>
            <p><a href={exhibitPath(stop.id)}>{stop.title}</a> ({stop.year})</p>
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
