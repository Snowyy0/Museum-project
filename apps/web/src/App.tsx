import { useCallback, useEffect, useRef, useState } from 'react';
import { getWing, wingForYear, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { PhaserGame } from './PhaserGame';
import type { SceneTarget } from './game/main';
import { EventBus } from './game/EventBus';
import type { GameCommand } from './game/scenes/ExploreScene';
import { parseRoute, usePathname, navigate } from './router';
import { useStore, store, announce, updateSettings, silenceGuide, dismissGuide, type GuideAction, type SpinResult } from './state/store';
import { lobbyPlaces, wingPlaces, roulettePlaces, type Place, type PlaceCommand } from './places';
import { guideWelcome, guideWingEnter, guideTalk, guideNoToken, t } from './guide';
import { spinWheel, newOperationId, VisitError } from './api/visitApi';
import { sfx } from './sfx';
import { Header } from './components/Header';
import { GuidePanel, MemoryMeter, TourBar } from './components/Overlays';
import { PlacesPanel } from './components/PlacesPanel';
import { PlaquePanel } from './components/PlaquePanel';
import { SettingsDialog } from './components/SettingsDialog';
import { KeysHelp } from './components/KeysHelp';
import { Modal } from './components/Modal';
import { CuratorPanel } from './components/Curator';
import { RoulettePanel } from './components/RoulettePanel';
import { DiceOverlay, rollDice } from './components/Dice';
import { dealBluff, answerBluff } from './state/bluffActions';
import { useEasterEggs } from './easterEggs';
import { ListPage, ToursPage, CollectionsPage, AboutPage, NotFoundPage, startTour } from './components/Pages';

interface SpinState { spinning: boolean; result: SpinResult | null; error: string | null }

export default function App ()
{
    const pathname = usePathname();
    const route = parseRoute(pathname);
    const state = useStore();
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);
    const [coffeeOpen, setCoffeeOpen] = useState(false);
    const [spin, setSpin] = useState<SpinState>({ spinning: false, result: null, error: null });
    const spinningRef = useRef(false);
    const pendingOp = useRef<string | null>(null);
    // Remember where we came from so the lobby places the visitor in front of that door.
    const paths = useRef({ current: pathname, previous: '' });
    if (paths.current.current !== pathname) paths.current = { current: pathname, previous: paths.current.current };
    const fromPath = paths.current.previous || undefined;

    const exhibit = route.name === 'exhibit' ? catalogue.byId.get(route.id) : undefined;
    const wingId: WingId | null = route.name === 'wing' ? route.wingId : exhibit ? (wingForYear(exhibit.year)!.id as WingId) : null;
    const target: SceneTarget | null =
        route.name === 'lobby' ? { key: 'Lobby', from: fromPath }
        : wingId ? { key: 'Wing', wingId, focusExhibit: exhibit?.id }
        : route.name === 'roulette' ? { key: 'Roulette' }
        : null;
    const sceneKind = target?.key ?? null;
    const places: Place[] = sceneKind === 'Lobby' ? lobbyPlaces() : sceneKind === 'Wing' ? wingPlaces(wingId!) : sceneKind === 'Roulette' ? roulettePlaces() : [];

    // Settings → document attributes.
    useEffect(() => {
        const root = document.documentElement;
        root.dataset.effects = state.settings.reducedEffects ? 'reduced' : 'full';
        root.dataset.contrast = state.settings.highContrast ? 'high' : 'normal';
        root.style.setProperty('--text-scale', String(state.settings.textScale));
    }, [state.settings]);

    // Context for MUSEA when the visitor changes place.
    useEffect(() => {
        dismissGuide();
        if (sceneKind === 'Lobby') guideWelcome();
        if (wingId)
        {
            store.set((s) => ({ yearFilter: null, visitedWings: s.visitedWings.includes(wingId) ? s.visitedWings : [...s.visitedWings, wingId] }));
            guideWingEnter(wingId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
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
        if (store.get().balance < 1 && !pendingOp.current)
        {
            sfx.error();
            setSpin({ spinning: false, result: null, error: 'Il te faut un jeton Mémoire pour lancer la roue.' });
            guideNoToken();
            return;
        }
        const op = pendingOp.current ?? newOperationId();
        pendingOp.current = op;
        spinningRef.current = true;
        setSpin({ spinning: true, result: null, error: null });
        announce('La roue tourne…');
        try
        {
            const result = await spinWheel(op);
            await new Promise<void>((resolve) => {
                const timer = window.setTimeout(done, 7000);
                function done (id?: string): void
                {
                    if (id !== undefined && id !== op) return;
                    window.clearTimeout(timer);
                    EventBus.off('game:spin-done', done);
                    resolve();
                }
                EventBus.on('game:spin-done', done);
                EventBus.emit('react:spin', result);
            });
            pendingOp.current = null;
            setSpin({ spinning: false, result, error: null });
            const ex = catalogue.byId.get(result.exhibitId)!;
            announce(`Carte ${result.rarity === 'legendaire' ? 'légendaire' : result.rarity} : ${ex.title}, ${ex.year}. Il te reste ${result.balance} jeton(s).`);
        }
        catch (error)
        {
            const insufficient = error instanceof VisitError && error.code === 'INSUFFICIENT_TOKENS';
            if (insufficient) pendingOp.current = null;
            sfx.error();
            setSpin({ spinning: false, result: null, error: insufficient ? 'Il te faut un jeton Mémoire pour lancer la roue.' : 'La roue n’a pas répondu. Réessaie : le même tirage sera rejoué.' });
        }
        finally { spinningRef.current = false; }
    }, []);

    const runCommand = useCallback((cmd: PlaceCommand | string): void => {
        switch (cmd)
        {
            case 'talk': guideTalk(wingId); break;
            case 'coffee': setCoffeeOpen(true); break;
            case 'start-tour': startTour(catalogue.tours[0]?.id ?? ''); break;
            case 'terminal': {
                const sel = document.getElementById('year-select');
                sel?.scrollIntoView({ block: 'center', behavior: store.get().settings.reducedEffects ? 'auto' : 'smooth' });
                sel?.focus();
                break;
            }
            case 'spin': void doSpin(); break;
            case 'all-years': store.set({ yearFilter: null }); announce('Toutes les années de l’aile.'); break;
        }
    }, [wingId, doSpin]);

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
            case 'dice': rollDice(); break;
            case 'bluff-deal': dealBluff(); break;
            case 'bluff-true': void answerBluff(true); break;
            case 'bluff-false': void answerBluff(false); break;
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
    const handlers = useRef({ activate, onCommand });
    handlers.current = { activate, onCommand };
    useEffect(() => {
        const onInteract = (id: string): void => handlers.current.activate(id);
        const onCmd = (c: GameCommand): void => handlers.current.onCommand(c);
        const onNear = (id: string | null): void => store.set({ nearPlace: id });
        EventBus.on('game:interact', onInteract);
        EventBus.on('game:command', onCmd);
        EventBus.on('game:near', onNear);
        return () => { EventBus.off('game:interact', onInteract); EventBus.off('game:command', onCmd); EventBus.off('game:near', onNear); };
    }, []);

    const egg = useEasterEggs();

    const onGuideAction = (a: GuideAction): void => { if (a.href) navigate(a.href); else if (a.command) runCommand(a.command); };

    const wing = wingId ? getWing(wingId) : null;
    const description = sceneKind === 'Lobby'
        ? 'Hall du musée : quatre portes, le guide MUSEA, le comptoir Litha et le Salon des Probabilités.'
        : sceneKind === 'Roulette' ? 'Salon des Probabilités : la Roulette du Temps.'
        : wing ? `Aile ${wing.from}–${wing.to}, ${wing.title} : trois vitrines, le terminal des années et la sortie vers le hall.` : 'Scène du musée';

    let page: React.ReactNode = null;
    if (!target)
    {
        if (route.name === 'list') page = <ListPage />;
        else if (route.name === 'tours') page = <ToursPage onStart={startTour} />;
        else if (route.name === 'collections') page = <CollectionsPage />;
        else if (route.name === 'about') page = <AboutPage />;
        else page = <NotFoundPage />;
    }

    const live = state.announcement.text + (state.announcement.seq % 2 ? ' ' : '');

    return (
        <>
            <a className="skip-link" href="#lieu">Aller aux commandes du lieu</a>
            <Header route={route} onSettings={() => setSettingsOpen(true)} onDice={rollDice} />
            <main id="contenu">
                <div className="stage-wrap" hidden={!target}>
                    <div className="stage-frame">
                        <div className="stage">
                            <PhaserGame target={target} visible={!!target} description={description} />
                        </div>
                        <TourBar />
                        <GuidePanel onAction={onGuideAction} />
                        <MemoryMeter />
                    </div>
                    <div className="below">
                        {sceneKind === 'Roulette'
                            ? <RoulettePanel onSpin={() => void doSpin()} spinning={spin.spinning} result={spin.result} error={spin.error} />
                            : <PlacesPanel
                                key={wingId ?? 'lobby'}
                                title={wing ? `Aile ${wing.from}–${wing.to} · ${wing.title}` : 'Le hall de MUSEA'}
                                intro={wing ? wing.question : 'Quatre portes ouvrent sur quatre décennies. Choisis une porte, parle à MUSEA ou commence la visite guidée.'}
                                places={places}
                                wingId={wingId ?? undefined}
                                onCommand={(p) => p.command && runCommand(p.command)}
                            />}
                        <section className="panel" aria-labelledby="keys-title">
                            <h2 id="keys-title">Commandes</h2>
                            <p id="keys-summary">Clique dans la scène ou atteins-la avec Tab. Flèches ou ZQSD pour marcher, E pour interagir, Échap pour la pause. Tout est aussi faisable avec les boutons de cette page.</p>
                            <KeysHelp scene={sceneKind === 'Roulette' ? 'roulette' : 'explore'} />
                        </section>
                    </div>
                </div>
                {page}
                {route.name === 'exhibit' && exhibit && <PlaquePanel key={exhibit.id} exhibit={exhibit} onClose={() => navigate(`/ailes/${wingId}`)} />}
            </main>
            {settingsOpen && <SettingsDialog scene={sceneKind === 'Roulette' ? 'roulette' : 'explore'} onClose={() => setSettingsOpen(false)} onHall={() => { setSettingsOpen(false); navigate('/'); }} />}
            {helpOpen && <Modal title="Commandes clavier" onClose={() => setHelpOpen(false)}><KeysHelp scene={sceneKind === 'Roulette' ? 'roulette' : 'explore'} /></Modal>}
            {coffeeOpen && <Modal title="Pause café avec le conservateur" onClose={() => setCoffeeOpen(false)}>
                <p style={{ margin: 0 }}>Choisis ce qui t’intéresse : le conservateur te propose un souvenir à restaurer et t’explique pourquoi.</p>
                <CuratorPanel headingLevel="h3" />
            </Modal>}
            <DiceOverlay />
            {egg && <p className="egg dialogue pixel" role="note">{egg}</p>}
            <p className="sr-only" role="status" aria-live="polite">{live}</p>
        </>
    );
}
