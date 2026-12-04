import { useEffect, useRef, useState } from 'react';
import { ROOM_LABELS, FICTION_LABEL, exhibitPath, wingForYear, type Exhibit } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { Modal } from './Modal';
import { useStore, announce } from '../state/store';
import { restoreExhibit } from '../api/visitApi';
import { guideAfterRestore } from '../guide';
import { getArtUrl } from '../game/art/exhibits';
import { recordPlaqueView } from '../api/audienceApi';
import { goToTourStop, endTour } from './Overlays';
import { sfx } from '../sfx';

type Status = 'idle' | 'pending' | 'done' | 'already' | 'error';

export function PlaquePanel ({ exhibit, onClose }: { exhibit: Exhibit; onClose: () => void })
{
    const restored = useStore((s) => s.restored);
    const tour = useStore((s) => s.tour);
    const [status, setStatus] = useState<Status>('idle');
    const isRestored = restored.includes(exhibit.id);
    const wing = wingForYear(exhibit.year);
    const art = exhibit.image ?? getArtUrl(exhibit.art);
    const publicUrl = new URL(exhibitPath(exhibit.id), location.origin).href;
    const shareText = new URLSearchParams({ text: `${exhibit.title} ${publicUrl}` });
    const [copyMessage, setCopyMessage] = useState('');
    const canMeasure = useStore((s) => s.audienceConsent);
    const recordedView = useRef(false);
    useEffect(() => {
        if (!canMeasure) { recordedView.current = false; return; }
        if (recordedView.current) return;
        recordedView.current = true;
        void recordPlaqueView(exhibit.id);
    }, [canMeasure, exhibit.id]);

    const copyLink = async (): Promise<void> => {
        try
        {
            await navigator.clipboard.writeText(publicUrl);
            setCopyMessage('Lien copié.');
            announce('Lien de la plaque copié.');
        }
        catch
        {
            setCopyMessage('Copie automatique indisponible. Le lien public est affiché ci-dessous.');
            announce('Copie automatique indisponible.');
        }
    };
    const tourDef = tour ? catalogue.tours.find((t) => t.id === tour.id) : undefined;
    const tourIndex = tour?.index ?? -1;
    const onTour = tourDef?.stops[tourIndex] === exhibit.id;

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
                {wing && <span>Aile {wing.from}–{wing.to} · {wing.title}</span>}
            </p>
            <div className="plaque__body">
                {art
                    ? <img className={`plaque__art${isRestored ? ' is-restored' : ''}`} src={art} width={160} height={160}
                        alt={`Illustration de « ${exhibit.title} »${isRestored ? '' : ', encore décolorée'}`} />
                    : <div className="plaque__art plaque__art--placeholder" role="img" aria-label="Illustration indisponible">—</div>}
                <div className="plaque__text">
                    <p className="plaque__summary">{exhibit.summary}</p>
                    <p>{exhibit.longText}</p>
                    {exhibit.tags.length > 0 && <ul className="chips plaque__tags" aria-label="Thèmes">
                        {exhibit.tags.map((tag) => <li key={tag}>{tag}</li>)}
                    </ul>}
                    {exhibit.credits && <p className="plaque__credits">Crédits · {exhibit.credits}</p>}
                </div>
            </div>
            <div className="plaque__actions">
                {isRestored && status !== 'done' && <p className="status-ok flush">✓ Souvenir restauré{status === 'already' ? ' : ce souvenir l’était déjà, aucun jeton en plus.' : '.'}</p>}
                {status === 'done' && <p className="status-ok flush" role="status">✓ Souvenir restauré. Un jeton Mémoire gagné.</p>}
                {!isRestored && status !== 'error' && (
                    <button type="button" className="btn btn--primary" onClick={restore} disabled={status === 'pending'} aria-disabled={status === 'pending'}>
                        {status === 'pending' ? 'Restauration…' : 'Restaurer ce souvenir'}
                    </button>
                )}
                {status === 'error' && !isRestored && <>
                    <p className="status-error flush">La restauration n’a pas abouti. La plaque reste lisible.</p>
                    <button type="button" className="btn btn--primary" onClick={restore}>Réessayer</button>
                </>}
            </div>
            {onTour && tourDef && (
                <nav aria-label="Visite guidée" className="plaque__actions">
                    <button type="button" className="btn btn--small" onClick={endTour}>Quitter la visite</button>
                    <span>{tourDef.title} · Étape {tourIndex + 1} sur {tourDef.stops.length}</span>
                    <button type="button" className="btn btn--small" disabled={tourIndex === 0} onClick={() => goToTourStop(tourIndex - 1)}>Étape précédente</button>
                    {tourIndex < tourDef.stops.length - 1
                        ? <button type="button" className="btn btn--small btn--primary" onClick={() => goToTourStop(tourIndex + 1)}>Étape suivante</button>
                        : <button type="button" className="btn btn--small btn--primary" onClick={endTour}>Terminer la visite</button>}
                </nav>
            )}
            <nav aria-label="Partager cette plaque" className="plaque__actions">
                <a className="btn btn--small" href={`https://bsky.app/intent/compose?${shareText}`} target="_blank" rel="noopener noreferrer" data-external>Partager sur Bluesky</a>
                <a className="btn btn--small" href={`https://mastodon.social/share?${shareText}`} target="_blank" rel="noopener noreferrer" data-external>Partager sur Mastodon</a>
                <button type="button" className="btn btn--small" onClick={() => void copyLink()}>Copier le lien</button>
            </nav>
            {copyMessage && <p className="flush" role="status">{copyMessage}</p>}
            <a className="plaque__public-link" href={exhibitPath(exhibit.id)}>{publicUrl}</a>
        </Modal>
    );
}
