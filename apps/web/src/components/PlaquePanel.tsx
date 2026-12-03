import { useState, useSyncExternalStore } from 'react';
import { ROOM_LABELS, FICTION_LABEL, wingForYear, type Exhibit } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { Modal } from './Modal';
import { useStore, announce } from '../state/store';
import { restoreExhibit } from '../api/visitApi';
import { guideAfterRestore } from '../guide';
import { getArtUrl, subscribeArt, artVersion } from '../game/artCache';
import { goToTourStop, endTour } from './Overlays';
import { sfx } from '../sfx';

type Status = 'idle' | 'pending' | 'done' | 'already' | 'error';

export function useArtUrl (art: string): string | undefined
{
    useSyncExternalStore(subscribeArt, artVersion);
    return getArtUrl(art);
}

export function PlaquePanel ({ exhibit, onClose }: { exhibit: Exhibit; onClose: () => void })
{
    const { restored, tour } = useStore();
    const [status, setStatus] = useState<Status>('idle');
    const isRestored = restored.includes(exhibit.id);
    const wing = wingForYear(exhibit.year)!;
    const art = useArtUrl(exhibit.art);
    const tourDef = tour ? catalogue.tours.find((t) => t.id === tour.id) : undefined;
    const onTour = tourDef && tourDef.stops[tour!.index] === exhibit.id;

    const restore = async (): Promise<void> => {
        setStatus('pending');
        try
        {
            const r = await restoreExhibit(exhibit.id);
            if (r.newlyAwarded)
            {
                setStatus('done');
                announce('Souvenir restauré. Un jeton Mémoire gagné.');
                guideAfterRestore(exhibit.id);
            }
            else setStatus('already');
        }
        catch
        {
            sfx.error();
            setStatus('error');
        }
    };

    return (
        <Modal title={exhibit.title} onClose={onClose} closeLabel="Fermer la plaque" className="plaque">
            <p className="plaque__meta">
                <span className="fiction-label">{FICTION_LABEL}</span>
                <span>{exhibit.year}</span>
                <span>{ROOM_LABELS[exhibit.room]}</span>
                <span>Aile {wing.from}–{wing.to} · {wing.title}</span>
            </p>
            <div className="plaque__body">
                {art
                    ? <img className={`plaque__art${isRestored ? ' is-restored' : ''}`} src={art} width={160} height={160}
                        alt={`Illustration pixel de « ${exhibit.title} »${isRestored ? '' : ', encore décolorée'}`} />
                    : <div className="plaque__art plaque__art--placeholder" role="img" aria-label="Illustration en cours de chargement">…</div>}
                <div className="plaque__text">
                    <p className="plaque__summary">{exhibit.summary}</p>
                    <p>{exhibit.longText}</p>
                </div>
            </div>
            <div className="plaque__actions">
                {isRestored && status !== 'done' && <p className="status-ok" style={{ margin: 0 }}>✓ Souvenir restauré{status === 'already' ? ' : ce souvenir l’était déjà, aucun jeton en plus.' : '.'}</p>}
                {status === 'done' && <p className="status-ok" style={{ margin: 0 }}>✓ Souvenir restauré. Un jeton Mémoire gagné.</p>}
                {!isRestored && status !== 'error' && (
                    <button type="button" className="btn btn--primary" onClick={restore} disabled={status === 'pending'} aria-disabled={status === 'pending'}>
                        {status === 'pending' ? 'Restauration…' : 'Restaurer ce souvenir'}
                    </button>
                )}
                {status === 'error' && !isRestored && <>
                    <p className="status-error" style={{ margin: 0 }}>La restauration n’a pas abouti. La plaque reste lisible.</p>
                    <button type="button" className="btn btn--primary" onClick={restore}>Réessayer</button>
                </>}
            </div>
            {onTour && tourDef && (
                <nav aria-label="Visite guidée" className="plaque__actions">
                    <span>{tourDef.title} · Étape {tour!.index + 1} sur {tourDef.stops.length}</span>
                    <button type="button" className="btn btn--small" disabled={tour!.index === 0} onClick={() => goToTourStop(tour!.index - 1)}>Étape précédente</button>
                    {tour!.index < tourDef.stops.length - 1
                        ? <button type="button" className="btn btn--small btn--primary" onClick={() => goToTourStop(tour!.index + 1)}>Étape suivante</button>
                        : <button type="button" className="btn btn--small btn--primary" onClick={endTour}>Terminer la visite</button>}
                </nav>
            )}
            <p style={{ margin: 0, fontSize: '.9rem' }}>
                Lien de cette plaque : <a href={`/objets/${exhibit.id}`}>{location.origin}/objets/{exhibit.id}</a>
            </p>
        </Modal>
    );
}
