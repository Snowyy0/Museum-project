import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { exhibitsInWing, getWing, wingForYear, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { StageBoundary } from './game/StageBoundary';
import { galleryCount, galleryOf } from './game/galleryLayout';
import type { SceneTarget } from './game/main';
import { EventBus, type GameCommand } from './game/EventBus';
import { parseRoute, usePathname, navigate } from './router';
import { useStore, store, announce, updateSettings, silenceGuide, dismissGuide, type GuideAction, type SpinResult } from './state/store';
import { lobbyPlaces, wingPlaces, roulettePlaces, type PlaceCommand } from './places';
import { guideWelcome, guideWingEnter, guideTalk, guideNoToken, guideIdle, t } from './guide';
import { fetchVisit, spinWheel, newOperationId, VisitError } from './api/visitApi';
import { openCafe } from './coffee';
import { sfx } from './sfx';
import { Header } from './components/Header';
import { GuidePanel, MemoryMeter, TourBar } from './components/Overlays';
import { PlacesPanel } from './components/PlacesPanel';
import { PlaquePanel } from './components/PlaquePanel';
import { SettingsDialog } from './components/SettingsDialog';
import { KeysHelp } from './components/KeysHelp';
import { Modal } from './components/Modal';
import { RetroComputerModal } from './components/RetroComputerModal';
import { CuratorPanel } from './components/Curator';
import { RoulettePanel } from './components/RoulettePanel';
import { ListPage, ToursPage, CollectionsPage, AboutPage, NotFoundPage, startTour } from './components/Pages';

const PhaserGame = lazy(() => import('./PhaserGame'));

interface SpinState { spinning: boolean; result: SpinResult | null; error: string | null }

export default function App ()
{
    const pathname = usePathname();
    const route = parseRoute(pathname);
    const settings = useStore((s) => s.settings);
    const gallery = useStore((s) => s.gallery);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);
    const [coffeeOpen, setCoffeeOpen] = useState(false);
    const [retroPcOpen, setRetroPcOpen] = useState(false);
    const [spin, setSpin] = useState<SpinState>({ spinning: false, result: null, error: null });
    const spinningRef = useRef(false);
    const gameAccess = useRef<HTMLDetailsElement>(null);
    const [fullScreen, setFullScreen] = useState(false);
    const pendingOp = useRef<{ id: string; boostWing: string | null } | null>(null);
    const [paths, setPaths] = useState({ current: pathname, previous: '', plaqueReturn: '/expositions' });
    if (paths.current !== pathname)
    {
        const plaqueReturn = route.name === 'exhibit' && parseRoute(paths.current).name !== 'exhibit'
            ? paths.current : paths.plaqueReturn;
        setPaths({ current: pathname, previous: paths.current, plaqueReturn });
    }
    const fromPath = paths.previous || undefined;
    const returnRoute = parseRoute(paths.plaqueReturn);

    const exhibit = route.name === 'exhibit' ? catalogue.byId.get(route.id) : undefined;
    const exhibitWing = exhibit ? wingForYear(exhibit.year)?.id : undefined;
    const wingId: WingId | null = route.name === 'wing' ? route.wingId
        : exhibit && returnRoute.name === 'wing' && returnRoute.wingId === exhibitWing ? returnRoute.wingId : null;
    const inWing = useMemo(() => wingId ? exhibitsInWing(catalogue, wingId) : [], [wingId]);
    const roomCount = galleryCount(inWing.length);
    const room = exhibit && wingId ? galleryOf(inWing.findIndex((item) => item.id === exhibit.id))
        : gallery && gallery.wingId === wingId ? gallery.index : 0;
    const focusExhibit = exhibit?.id;
    const routeName = route.name;
    const target = useMemo<SceneTarget | null>(() =>
        routeName === 'lobby' ? { key: 'Lobby', from: fromPath }
        : wingId ? { key: 'Wing', wingId, gallery: room, focusExhibit }
        : routeName === 'roulette' ? { key: 'Roulette' } : null,
    [routeName, fromPath, wingId, room, focusExhibit]);
    const [hasEnteredStage, setHasEnteredStage] = useState(target !== null);
    if (target && !hasEnteredStage) setHasEnteredStage(true);
    const sceneKind = target?.key ?? null;
    const places = useMemo(() => sceneKind === 'Lobby' ? lobbyPlaces()
        : sceneKind === 'Wing' && wingId ? wingPlaces(wingId)
        : sceneKind === 'Roulette' ? roulettePlaces() : [], [sceneKind, wingId]);

    useEffect(() => { void fetchVisit(); }, []);
    useEffect(() => {
        const sync = (): void => setFullScreen(document.fullscreenElement !== null);
        document.addEventListener('fullscreenchange', sync);
        return () => document.removeEventListener('fullscreenchange', sync);
    }, []);

    const toggleFullscreen = async (): Promise<void> => {
        try
        {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        }
        catch { announce('Le plein écran est indisponible dans ce navigateur.'); }
    };

    useEffect(() => {
        if ((routeName !== 'lobby' && routeName !== 'wing' && routeName !== 'list') || settingsOpen || helpOpen || coffeeOpen
            || !settings.guideEnabled || settings.guideFrequency === 'discreet') return;
        const delay = settings.guideFrequency === 'chatty' ? 15000 : 30000;
        let timer: number;
        const reset = (): void => {
            window.clearTimeout(timer);
            if (!document.hidden) timer = window.setTimeout(() => guideIdle(wingId), delay);
        };
        const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
        for (const event of events) window.addEventListener(event, reset, { passive: true });
        document.addEventListener('visibilitychange', reset);
        reset();
        return () => {
            window.clearTimeout(timer);
            for (const event of events) window.removeEventListener(event, reset);
            document.removeEventListener('visibilitychange', reset);
        };
    }, [routeName, wingId, settingsOpen, helpOpen, coffeeOpen, settings.guideEnabled, settings.guideFrequency]);

    // Settings → document attributes.
    useEffect(() => {
        const root = document.documentElement;
        root.dataset.effects = settings.reducedEffects ? 'reduced' : 'full';
        root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
        root.style.setProperty('--text-scale', String(settings.textScale));
        root.dataset.textSize = settings.textScale >= 1.5 ? 'large' : 'normal';
    }, [settings]);

    // Context for MUSEA when the visitor changes place.
    useEffect(() => {
        dismissGuide();
        if (sceneKind === 'Lobby') guideWelcome();
        if (wingId)
        {
            store.set((s) => ({ yearFilter: null, visitedWings: s.visitedWings.includes(wingId) ? s.visitedWings : [...s.visitedWings, wingId] }));
            guideWingEnter(wingId);
        }
    }, [sceneKind, wingId]);

    useEffect(() => {
        const titles: Record<string, string> = { lobby: 'Le hall', roulette: 'Roulette du Temps' };
        const wing = wingId ? getWing(wingId) : null;
        if (exhibit) document.title = `${exhibit.title} · Souvenir imaginé · MUSEA 2046`;
        else if (wing) document.title = `Aile ${wing.from}–${wing.to} · MUSEA 2046`;
        else if (titles[route.name]) document.title = `${titles[route.name]} · MUSEA 2046`;
    }, [route.name, wingId, exhibit]);

    const doSpin = useCallback(async (): Promise<void> => {
        if (spinningRef.current) return;
        spinningRef.current = true;
        await fetchVisit();
        if (store.get().balance < 1 && !pendingOp.current)
        {
            sfx.error();
            setSpin({ spinning: false, result: null, error: null });
            announce(t('noToken'));
            guideNoToken();
            spinningRef.current = false;
            return;
        }
        const operation = pendingOp.current ?? { id: newOperationId(), boostWing: store.get().boostWing };
        pendingOp.current = operation;
        setSpin({ spinning: true, result: null, error: null });
        announce('La roue tourne…');
        try
        {
            const result = await spinWheel(operation.id, operation.boostWing);
            await new Promise<void>((resolve) => {
                const timer = window.setTimeout(done, 7000);
                function done (id?: string): void
                {
                    if (id !== undefined && id !== operation.id) return;
                    window.clearTimeout(timer);
                    unsubscribe();
                    resolve();
                }
                const unsubscribe = EventBus.on('game:spin-done', done);
                if (store.get().sceneReady) EventBus.emit('react:spin', result);
                else done();
            });
            pendingOp.current = null;
            setSpin({ spinning: false, result, error: null });
            const ex = catalogue.byId.get(result.exhibitId);
            announce(`Carte ${result.rarity === 'legendaire' ? 'légendaire' : result.rarity} : ${ex ? ex.title + ', ' + ex.year : 'souvenir indisponible'}. Il te reste ${store.get().balance} jeton(s).`);
        }
        catch (error)
        {
            const insufficient = error instanceof VisitError && error.code === 'INSUFFICIENT_TOKENS';
            if (insufficient) pendingOp.current = null;
            sfx.error();
            setSpin({ spinning: false, result: null, error: insufficient ? 'Il te faut un jeton Mémoire pour lancer la roue.' : 'La roue n’a pas répondu. Réessaie pour reprendre le même tirage.' });
        }
        finally { spinningRef.current = false; }
    }, []);

    const runCommand = useCallback((cmd: PlaceCommand | string): void => {
        switch (cmd)
        {
            case 'talk': guideTalk(wingId); break;
            case 'coffee': openCafe(() => setCoffeeOpen(true)); break;
            case 'retro-pc': setRetroPcOpen(true); break;
            case 'start-tour': startTour(catalogue.tours[0]?.id ?? ''); break;
            case 'all-years':
                store.set({ yearFilter: null });
                announce('Toutes les années de l’aile.');
                // Keep the keyboard at the filter after the guide's reset action.
                if (gameAccess.current) gameAccess.current.open = true;
                document.getElementById('year-select')?.focus();
                break;
            case 'terminal': {
                if (gameAccess.current) gameAccess.current.open = true;
                const sel = document.getElementById('year-select');
                sel?.scrollIntoView({ block: 'center', behavior: store.get().settings.reducedEffects ? 'auto' : 'smooth' });
                sel?.focus();
                break;
            }
            case 'spin': void doSpin(); break;
            case 'gallery-previous':
            case 'gallery-next':
                if (wingId) store.set({ gallery: { wingId, index: Math.max(0, Math.min(roomCount - 1, room + (cmd === 'gallery-next' ? 1 : -1))) } });
                break;
        }
    }, [wingId, room, roomCount, doSpin]);

    const activate = useCallback((id: string): void => {
        const place = places.find((p) => p.id === id);
        if (!place) return;
        if (place.href)
        {
            if (place.kind === 'door' || place.kind === 'exit' || place.kind === 'roulette') sfx.door();
            else sfx.blip();
            navigate(place.href);
        }
        else if (place.command) { sfx.blip(); runCommand(place.command); }
    }, [places, runCommand]);

    const onCommand = useCallback((cmd: GameCommand): void => {
        switch (cmd)
        {
            case 'menu': setSettingsOpen(true); break;
            case 'help': setHelpOpen(true); break;
            case 'list': navigate('/expositions'); break;
            case 'hall': navigate('/'); break;
            case 'guide-toggle':
                if (store.get().settings.guideEnabled) { silenceGuide(); announce(t('silenced')); }
                else { updateSettings({ guideEnabled: true }); announce(t('unsilenced')); }
                break;
            case 'sound-toggle': {
                const on = !store.get().settings.sound;
                updateSettings({ sound: on });
                announce(on ? 'Son activé.' : 'Son coupé.');
                if (on) sfx.blip();
                break;
            }
        }
    }, []);

    // Phaser → React events, always calling the latest handlers.
    const onInteract = useEffectEvent((id: string) => {
        if (id === 'gallery-previous' || id === 'gallery-next') runCommand(id);
        else activate(id);
    });
    const onGameCommand = useEffectEvent(onCommand);
    useEffect(() => {
        const offInteract = EventBus.on('game:interact', (id) => onInteract(id));
        const offCommand = EventBus.on('game:command', (command) => onGameCommand(command));
        const offNear = EventBus.on('game:near', (id) => store.set({ nearPlace: id }));
        return () => { offInteract(); offCommand(); offNear(); };
    }, []);

    const onGuideAction = (a: GuideAction): void => { if (a.href) navigate(a.href); else if (a.command) runCommand(a.command); };

    const wing = wingId ? getWing(wingId) : null;
    const description = sceneKind === 'Lobby'
        ? 'Hall du musée : quatre portes, le guide MUSEA, le comptoir Litha et le Salon des Probabilités.'
        : sceneKind === 'Roulette' ? 'Salon des Probabilités : la Roulette du Temps.'
        : wing ? `Aile ${wing.from}–${wing.to}, ${wing.title} : ${inWing.length} ${inWing.length === 1 ? 'vitrine' : 'vitrines'}, ${wing.id === '2006-2015' ? 'l’ordinateur rétro' : 'le terminal des années'} et la sortie vers le hall.` : 'Scène du musée';

    let page: React.ReactNode = null;
    if (!target)
    {
        const pageName = exhibit ? returnRoute.name : route.name;
        if (pageName === 'tours') page = <ToursPage onStart={startTour} />;
        else if (pageName === 'collections') page = <CollectionsPage />;
        else if (pageName === 'about') page = <AboutPage />;
        else if (pageName === 'list' || exhibit) page = <ListPage />;
        else page = <NotFoundPage />;
    }

    const closePlaque = (): void => {
        if (wingId) store.set({ gallery: { wingId, index: room } });
        navigate(paths.plaqueReturn);
    };

    return (
        <>
            <a className="skip-link" href={target ? "#lieu" : "#contenu"} onClick={() => {
                if (target && gameAccess.current) gameAccess.current.open = true;
            }}>Aller aux commandes du lieu</a>
            <Header route={route} onSettings={() => setSettingsOpen(true)} />
            <main id="contenu" className={target ? 'game-main' : undefined} tabIndex={-1}>
                <div className="stage-wrap" hidden={!target}>
                    {target && <div className="game-tools">
                        {document.fullscreenEnabled && <button type="button" className="btn btn--small" aria-pressed={fullScreen}
                            onClick={() => void toggleFullscreen()}>{fullScreen ? 'Quitter le plein écran' : 'Plein écran'}</button>}
                        <details className="game-access" key={wingId ?? sceneKind} ref={gameAccess}>
                            <summary className="btn btn--small">Commandes du lieu</summary>
                            <div className="below">
                                {sceneKind === 'Roulette'
                                    ? <RoulettePanel onSpin={() => void doSpin()} spinning={spin.spinning} result={spin.result} error={spin.error} />
                                    : <PlacesPanel
                                        key={wingId ?? 'lobby'}
                                        title={wing ? `Aile ${wing.from}–${wing.to} · ${wing.title}` : 'Le hall de MUSEA'}
                                        intro={wing ? wing.question : 'Choisis une période à explorer ou commence la visite guidée.'}
                                        places={places}
                                        wingId={wingId ?? undefined}
                                        gallery={room}
                                        galleryCount={roomCount}
                                        onGallery={(direction) => runCommand(direction === -1 ? 'gallery-previous' : 'gallery-next')}
                                        onCommand={(p) => p.command && runCommand(p.command)}
                                    />}
                                <section className="panel key-panel" data-platform="keyboard-help" aria-label="Aide de la scène">
                                    <details className="disclosure">
                                        <summary>Raccourcis clavier</summary>
                                        <KeysHelp scene={sceneKind === 'Roulette' ? 'roulette' : 'explore'} />
                                    </details>
                                </section>
                            </div>
                        </details>
                    </div>}
                    <p className="sr-only" id="keys-summary">{sceneKind === 'Roulette'
                        ? 'Appuie sur Espace pour lancer la roue.'
                        : 'Utilise les flèches pour marcher et E pour interagir.'} Les commandes du lieu sont également accessibles au-dessus de la scène.</p>
                    <div className="stage-frame">
                        <div className="stage">
                            {hasEnteredStage && <StageBoundary>
                                <Suspense fallback={<p className="stage__message" role="status">Préparation de la scène…</p>}>
                                    <PhaserGame target={target} description={description} />
                                </Suspense>
                            </StageBoundary>}
                        </div>
                        <TourBar />
                        <div className="stage-hud">
                            <GuidePanel onAction={onGuideAction} />
                            <MemoryMeter />
                        </div>
                    </div>
                </div>
                {page}
                {!target && !exhibit && <GuidePanel onAction={onGuideAction} />}
                {route.name === 'exhibit' && exhibit && <PlaquePanel key={exhibit.id} exhibit={exhibit} onClose={closePlaque} />}
            </main>
            {settingsOpen && <SettingsDialog scene={sceneKind === 'Roulette' ? 'roulette' : 'explore'} onClose={() => setSettingsOpen(false)} onRecallGuide={() => {
                setSettingsOpen(false);
                updateSettings({ guideEnabled: true, guideCompact: false });
                guideTalk(wingId);
            }} onHall={() => { setSettingsOpen(false); navigate('/'); }} />}
            {helpOpen && <Modal title="Commandes clavier" onClose={() => setHelpOpen(false)}><KeysHelp scene={sceneKind === 'Roulette' ? 'roulette' : 'explore'} /></Modal>}
            {coffeeOpen && <Modal title="Pause café avec le conservateur" onClose={() => setCoffeeOpen(false)}>
                <p className="flush">Choisis ce qui t’intéresse : le conservateur te propose un souvenir à restaurer et t’explique pourquoi.</p>
                <CuratorPanel />
            </Modal>}
            {retroPcOpen && wingId === '2006-2015' && <RetroComputerModal onClose={() => setRetroPcOpen(false)} />}
            <Announcements />
        </>
    );
}

function Announcements ()
{
    const announcement = useStore((s) => s.announcement);
    return <p className="sr-only" role="status">{announcement.text}{announcement.seq % 2 ? ' ' : ''}</p>;
}
