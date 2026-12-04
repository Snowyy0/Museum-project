import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { loadDLangVm, type DLangRunResult, type DLangVmClient } from '../dlang/wasmBridge';
import {
    DLANG_CHALLENGES,
    DLANG_SANDBOX_PRESETS,
    verifyChallenge,
    type VerificationResult
} from '../data/dlangChallenges';
import { DGUIDE_LESSONS } from '../data/dlangGuide';

interface Props {
    onClose: () => void;
}

type DesktopView = 'guide' | 'desktop' | 'studio';
type StudioMode = 'challenges' | 'sandbox';

interface SavedStudioState {
    completed: string[];
    drafts: Record<string, string>;
    activeId: string;
    guideDone: boolean;
}

const STORAGE_KEY = 'musea.dlang.studio.v1';

function loadSavedState (): SavedStudioState
{
    const fallback: SavedStudioState = {
        completed: [],
        drafts: {},
        activeId: DLANG_CHALLENGES[0].id,
        guideDone: false
    };
    try
    {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw) as Partial<SavedStudioState>;
        const completed = Array.isArray(parsed.completed)
            ? parsed.completed.filter((id): id is string => typeof id === 'string')
            : [];
        const drafts: Record<string, string> = {};
        if (parsed.drafts && typeof parsed.drafts === 'object')
        {
            for (const [k, v] of Object.entries(parsed.drafts))
            {
                if (typeof v === 'string') drafts[k] = v;
            }
        }
        const activeId = typeof parsed.activeId === 'string' && DLANG_CHALLENGES.some((c) => c.id === parsed.activeId)
            ? parsed.activeId
            : fallback.activeId;
        const guideDone = parsed.guideDone === true;
        return { completed, drafts, activeId, guideDone };
    }
    catch
    {
        return fallback;
    }
}

function persistState (state: SavedStudioState): void
{
    try
    {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    catch
    {
        // Ignore storage quota or private browsing errors.
    }
}

/**
 * Late-2000s beige CRT monitor & Win98/XP desktop modal:
 * 1. `D-Guide.exe` onboarding walks visitors through D syntax with live WASM examples.
 * 2. Classic retro Desktop prompts the visitor to open `D-Studio.exe` (or revisit `D-Guide.exe`).
 * 3. `D-Studio.exe` hosts 6 progressive D-Lang coding challenges + Free Sandbox powered by D/WASM.
 */
export function RetroComputerModal ({ onClose }: Props)
{
    const dialogRef = useRef<HTMLDialogElement>(null);
    const gutterRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<HTMLTextAreaElement>(null);
    const titleId = useId();
    const editorId = useId();
    const downOnBackdrop = useRef(false);

    const initial = useMemo(() => loadSavedState(), []);
    const [view, setView] = useState<DesktopView>(initial.guideDone ? 'desktop' : 'guide');
    const [guideDone, setGuideDone] = useState<boolean>(initial.guideDone);
    const [guideStep, setGuideStep] = useState<number>(0);
    const [guideDemoResult, setGuideDemoResult] = useState<DLangRunResult | null>(null);

    const [mode, setMode] = useState<StudioMode>('challenges');
    const [activeId, setActiveId] = useState<string>(initial.activeId);
    const [completed, setCompleted] = useState<string[]>(initial.completed);
    const [drafts, setDrafts] = useState<Record<string, string>>(initial.drafts);
    const [showHint, setShowHint] = useState(false);

    const [vm, setVm] = useState<DLangVmClient | null>(null);
    const [vmError, setVmError] = useState<string | null>(null);
    const [runResult, setRunResult] = useState<DLangRunResult | null>(null);
    const [verification, setVerification] = useState<VerificationResult | null>(null);

    const activeLesson = DGUIDE_LESSONS[guideStep] ?? DGUIDE_LESSONS[0];

    const activeChallenge = useMemo(
        () => DLANG_CHALLENGES.find((c) => c.id === activeId) ?? DLANG_CHALLENGES[0],
        [activeId]
    );
    const activeIndex = useMemo(
        () => DLANG_CHALLENGES.findIndex((c) => c.id === activeChallenge.id),
        [activeChallenge.id]
    );
    const nextChallenge = activeIndex >= 0 && activeIndex + 1 < DLANG_CHALLENGES.length
        ? DLANG_CHALLENGES[activeIndex + 1]
        : null;

    const currentDraftKey = mode === 'challenges' ? activeChallenge.id : 'sandbox';
    const currentCode = drafts[currentDraftKey] ?? (
        mode === 'challenges' ? activeChallenge.starterCode : DLANG_SANDBOX_PRESETS[0].code
    );

    // Native <dialog> lifecycle (matches Modal.tsx)
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (!dialog.open) dialog.showModal();
        dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        return () => {
            if (dialog.open) dialog.close();
            const target = opener && opener.isConnected && opener !== document.body
                ? opener
                : document.getElementById('game-container');
            window.setTimeout(() => {
                if (!document.querySelector('dialog[open]')) target?.focus();
            }, 0);
        };
    }, []);

    // Load D-in-D WebAssembly module
    useEffect(() => {
        let cancelled = false;
        loadDLangVm()
            .then((client) => {
                if (!cancelled) { setVm(client); setVmError(null); }
            })
            .catch((err: unknown) => {
                if (!cancelled)
                {
                    setVmError(err instanceof Error ? err.message : 'Erreur de chargement du moteur D/WASM.');
                }
            });
        return () => { cancelled = true; };
    }, []);

    // Persist progress, drafts, and onboarding completion
    useEffect(() => {
        persistState({ completed, drafts, activeId, guideDone });
    }, [completed, drafts, activeId, guideDone]);

    const updateCurrentCode = useCallback((nextCode: string): void => {
        setDrafts((prev) => ({ ...prev, [currentDraftKey]: nextCode }));
    }, [currentDraftKey]);

    const finishGuideToDesktop = (): void => {
        setGuideDone(true);
        setGuideDemoResult(null);
        setView('desktop');
    };

    const openGuide = (stepIndex = 0): void => {
        setGuideStep(stepIndex);
        setGuideDemoResult(null);
        setView('guide');
    };

    const goToGuideStep = (nextIndex: number): void => {
        setGuideStep(Math.max(0, Math.min(DGUIDE_LESSONS.length - 1, nextIndex)));
        setGuideDemoResult(null);
    };

    const runGuideExample = (): void => {
        if (!vm) return;
        setGuideDemoResult(vm.run(activeLesson.exampleCode));
    };

    const selectChallenge = (id: string): void => {
        setMode('challenges');
        setActiveId(id);
        setShowHint(false);
        setRunResult(null);
        setVerification(null);
    };

    const switchMode = (nextMode: StudioMode): void => {
        setMode(nextMode);
        setShowHint(false);
        setRunResult(null);
        setVerification(null);
    };

    const handleReset = (): void => {
        const defaultCode = mode === 'challenges'
            ? activeChallenge.starterCode
            : DLANG_SANDBOX_PRESETS[0].code;
        updateCurrentCode(defaultCode);
        setRunResult(null);
        setVerification(null);
    };

    const handleRun = useCallback((): void => {
        if (!vm) return;
        const res = vm.run(currentCode);
        setRunResult(res);
        if (mode === 'challenges')
        {
            const check = verifyChallenge(activeChallenge, currentCode, res);
            setVerification(check);
            if (check.passed)
            {
                setCompleted((prev) => (prev.includes(activeChallenge.id) ? prev : [...prev, activeChallenge.id]));
            }
        }
        else
        {
            setVerification(null);
        }
    }, [vm, currentCode, mode, activeChallenge]);

    const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter')
        {
            e.preventDefault();
            handleRun();
            return;
        }
        if (e.key === 'Tab')
        {
            e.preventDefault();
            const el = e.currentTarget;
            const start = el.selectionStart;
            const end = el.selectionEnd;
            const next = `${currentCode.slice(0, start)}    ${currentCode.slice(end)}`;
            updateCurrentCode(next);
            window.requestAnimationFrame(() => {
                if (editorRef.current)
                {
                    editorRef.current.selectionStart = start + 4;
                    editorRef.current.selectionEnd = start + 4;
                }
            });
        }
    };

    const lineCount = Math.max(10, currentCode.split('\n').length);
    const errorLine = runResult && !runResult.ok ? runResult.errorLine : null;
    const solvedCount = completed.length;
    const totalChallenges = DLANG_CHALLENGES.length;
    const isLastLesson = guideStep === DGUIDE_LESSONS.length - 1;

    const dialogTitleText = view === 'guide'
        ? 'D-Guide.exe — Guide de démarrage Langage D'
        : view === 'desktop'
            ? 'Bureau MUSEA-PC 2006 — Ouvre D-Studio.exe'
            : 'D-Studio.exe — Atelier Langage D (WASM)';

    return (
        <dialog
            ref={dialogRef}
            className="modal modal--enter retro-pc-dialog"
            aria-labelledby={titleId}
            onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
            onPointerUp={(e) => {
                if (downOnBackdrop.current && e.target === e.currentTarget) onClose();
                downOnBackdrop.current = false;
            }}
            onCancel={(e) => { e.preventDefault(); onClose(); }}
        >
            <div className="retro-pc-bezel">
                <div className="retro-pc-screen">
                    <div className="retro-pc-desktop">
                        <span id={titleId} className="sr-only" tabIndex={-1} data-autofocus>
                            {dialogTitleText}
                        </span>

                        {view === 'guide' && (
                            <div className="retro-win retro-win--fixed" role="region" aria-label="D-Guide.exe — Guide de démarrage Langage D">
                                <div className="retro-win__titlebar">
                                    <span className="retro-win__title">
                                        <span className="retro-win__icon retro-win__icon--guide" aria-hidden="true">?</span>
                                        <span>D-Guide.exe — Apprendre la syntaxe D ({guideStep + 1}/{DGUIDE_LESSONS.length})</span>
                                    </span>
                                    <div className="retro-win__controls">
                                        <button
                                            type="button"
                                            className="retro-win__ctrl"
                                            onClick={finishGuideToDesktop}
                                            aria-label="Fermer D-Guide et aller sur le bureau"
                                        >
                                            ×
                                        </button>
                                    </div>
                                </div>

                                <div className="retro-ide__toolbar">
                                    <div className="retro-guide__steps" role="tablist" aria-label="Étapes de D-Guide">
                                        {DGUIDE_LESSONS.map((lesson, idx) => (
                                            <button
                                                key={lesson.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={idx === guideStep}
                                                className={`retro-btn retro-guide__step-pill${idx === guideStep ? ' is-active' : ''}${idx < guideStep ? ' is-seen' : ''}`}
                                                onClick={() => goToGuideStep(idx)}
                                            >
                                                {lesson.step}. {lesson.badge}
                                            </button>
                                        ))}
                                    </div>
                                    <span className={`retro-ide__engine${vm ? ' is-ready' : vmError ? ' is-error' : ''}`}>
                                        {vm ? `Moteur D/WASM ${vm.engineVersion}` : vmError ? 'Moteur indisponible' : 'Chargement D/WASM…'}
                                    </span>
                                </div>

                                <div className="retro-guide__body">
                                    <div className="retro-guide__lesson">
                                        <span className="retro-ide__concept">
                                            Étape {activeLesson.step} sur {DGUIDE_LESSONS.length} · {activeLesson.badge}
                                        </span>
                                        <h2 className="retro-guide__title">{activeLesson.title}</h2>
                                        <p className="retro-guide__summary">{activeLesson.summary}</p>
                                        <ul className="retro-guide__points">
                                            {activeLesson.points.map((pt) => (
                                                <li key={pt}>{pt}</li>
                                            ))}
                                        </ul>
                                        <div className="retro-guide__tip">
                                            <strong>Astuce :</strong> {activeLesson.tip}
                                        </div>
                                    </div>

                                    <div className="retro-guide__demo">
                                        <div className="retro-ide__editor-bar">
                                            <span className="retro-ide__filename">exemple_{activeLesson.step}.d</span>
                                            <button
                                                type="button"
                                                className="retro-btn retro-btn--primary retro-ide__act-btn"
                                                disabled={!vm}
                                                onClick={runGuideExample}
                                            >
                                                ▶ Essayer (D/WASM)
                                            </button>
                                        </div>
                                        <pre className="retro-guide__code"><code>{activeLesson.exampleCode}</code></pre>
                                        <div className="retro-guide__console" role="status" aria-live="polite">
                                            <div className="retro-ide__console-bar">
                                                <span>Sortie en direct</span>
                                                {guideDemoResult && (
                                                    <span className="retro-ide__console-meta">
                                                        {guideDemoResult.ok ? `OK · ${guideDemoResult.steps} étapes` : 'Erreur'}
                                                    </span>
                                                )}
                                            </div>
                                            <pre className={`retro-ide__output${guideDemoResult && !guideDemoResult.ok ? ' is-error' : ''}`}>
                                                {!guideDemoResult
                                                    ? '// Clique sur « Essayer (D/WASM) » pour voir ce code s’exécuter.'
                                                    : guideDemoResult.ok
                                                        ? (guideDemoResult.stdout || '(Aucune sortie.)')
                                                        : (guideDemoResult.error ?? 'Erreur d’exécution.')}
                                            </pre>
                                        </div>
                                    </div>
                                </div>

                                <div className="retro-guide__footer">
                                    <button
                                        type="button"
                                        className="retro-btn"
                                        disabled={guideStep === 0}
                                        onClick={() => goToGuideStep(guideStep - 1)}
                                    >
                                        ← Précédent
                                    </button>
                                    <button
                                        type="button"
                                        className="retro-btn"
                                        onClick={finishGuideToDesktop}
                                    >
                                        Passer → Bureau
                                    </button>
                                    {isLastLesson ? (
                                        <button
                                            type="button"
                                            className="retro-btn retro-btn--primary retro-guide__next"
                                            onClick={finishGuideToDesktop}
                                        >
                                            Terminer → Aller sur le bureau
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className="retro-btn retro-btn--primary retro-guide__next"
                                            onClick={() => goToGuideStep(guideStep + 1)}
                                        >
                                            Suivant →
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {view === 'desktop' && (
                            <div className="retro-desktop-stage" role="region" aria-label="Bureau de l’ordinateur rétro">
                                <div className="retro-desktop-icons">
                                    <button
                                        type="button"
                                        className="retro-desktop-icon retro-desktop-icon--highlight"
                                        onClick={() => setView('studio')}
                                    >
                                        <span className="retro-desktop-icon__glyph retro-desktop-icon__glyph--studio" aria-hidden="true">D</span>
                                        <span className="retro-desktop-icon__label">D-Studio.exe</span>
                                        <span className="retro-desktop-icon__sub">{solvedCount}/{totalChallenges} défis</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="retro-desktop-icon"
                                        onClick={() => openGuide(0)}
                                    >
                                        <span className="retro-desktop-icon__glyph retro-desktop-icon__glyph--guide" aria-hidden="true">?</span>
                                        <span className="retro-desktop-icon__label">D-Guide.exe</span>
                                        <span className="retro-desktop-icon__sub">Guide syntaxe</span>
                                    </button>
                                </div>

                                <div className="retro-desktop-prompt" role="status">
                                    <div className="retro-win__titlebar">
                                        <span className="retro-win__title">
                                            <span className="retro-win__icon" aria-hidden="true">D</span>
                                            <span>Assistant MUSEA-PC 2006</span>
                                        </span>
                                    </div>
                                    <div className="retro-desktop-prompt__body">
                                        <h2 className="retro-desktop-prompt__title">
                                            {solvedCount === totalChallenges
                                                ? 'Bravo ! Les 6 défis en langage D sont validés.'
                                                : 'Prêt à coder ? Ouvre D-Studio.exe !'}
                                        </h2>
                                        <p className="retro-desktop-prompt__text">
                                            {solvedCount === totalChallenges
                                                ? 'Tu peux rouvrir D-Studio.exe pour expérimenter dans le bac à sable ou revoir un défi.'
                                                : 'Tu as parcouru les bases de la syntaxe D dans D-Guide. Clique sur l’icône D-Studio.exe sur le bureau (ou ci-dessous) pour relever les 6 défis en langage D exécutés en WebAssembly.'}
                                        </p>
                                        <div className="retro-desktop-prompt__meta">
                                            <span>Progression : <strong>{solvedCount} / {totalChallenges} défis</strong></span>
                                            <span>{vm ? `Moteur D/WASM ${vm.engineVersion} prêt` : 'Chargement D/WASM…'}</span>
                                        </div>
                                        <div className="retro-desktop-prompt__actions">
                                            <button
                                                type="button"
                                                className="retro-btn retro-btn--primary"
                                                onClick={() => setView('studio')}
                                            >
                                                ▶ Ouvrir D-Studio.exe
                                            </button>
                                            <button
                                                type="button"
                                                className="retro-btn"
                                                onClick={() => openGuide(0)}
                                            >
                                                Revoir D-Guide.exe
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {view === 'studio' && (
                            <div className="retro-win" role="region" aria-label="D-Studio.exe — Atelier Langage D">
                                <div className="retro-win__titlebar">
                                    <span className="retro-win__title">
                                        <span className="retro-win__icon" aria-hidden="true">D</span>
                                        <span>D-Studio.exe — Atelier Langage D (WASM)</span>
                                    </span>
                                    <div className="retro-win__controls">
                                        <button
                                            type="button"
                                            className="retro-win__ctrl"
                                            onClick={() => setView('desktop')}
                                            aria-label="Réduire D-Studio et revenir au bureau"
                                            title="Retour au bureau"
                                        >
                                            _
                                        </button>
                                        <button
                                            type="button"
                                            className="retro-win__ctrl"
                                            onClick={() => setView('desktop')}
                                            aria-label="Fermer D-Studio et revenir au bureau"
                                        >
                                            ×
                                        </button>
                                    </div>
                                </div>

                                <div className="retro-ide__toolbar">
                                    <div className="retro-ide__tabs" role="tablist" aria-label="Mode de D-Studio">
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={mode === 'challenges'}
                                            className={`retro-btn retro-ide__tab${mode === 'challenges' ? ' is-active' : ''}`}
                                            onClick={() => switchMode('challenges')}
                                        >
                                            Défis D ({solvedCount}/{totalChallenges})
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={mode === 'sandbox'}
                                            className={`retro-btn retro-ide__tab${mode === 'sandbox' ? ' is-active' : ''}`}
                                            onClick={() => switchMode('sandbox')}
                                        >
                                            Bac à sable
                                        </button>
                                        <button
                                            type="button"
                                            className="retro-btn retro-ide__tab"
                                            onClick={() => openGuide(0)}
                                        >
                                            ? D-Guide
                                        </button>
                                    </div>

                                    <span
                                        className={`retro-ide__engine${vm ? ' is-ready' : vmError ? ' is-error' : ''}`}
                                        title="Interpréteur écrit en langage D (-betterC) compilé vers WebAssembly avec LDC2"
                                    >
                                        {vm ? `Moteur D/WASM ${vm.engineVersion} prêt` : vmError ? 'Moteur indisponible' : 'Chargement D/WASM…'}
                                    </span>
                                </div>

                                <div className="retro-ide__grid">
                                    <aside className="retro-ide__sidebar" aria-label={mode === 'challenges' ? 'Liste des défis D' : 'Exemples et mémo D'}>
                                        {mode === 'challenges' ? (
                                            <>
                                                <div className="retro-ide__challenge-list">
                                                    {DLANG_CHALLENGES.map((ch) => {
                                                        const isDone = completed.includes(ch.id);
                                                        const isCurrent = ch.id === activeChallenge.id;
                                                        return (
                                                            <button
                                                                key={ch.id}
                                                                type="button"
                                                                className={`retro-ide__ch-btn${isCurrent ? ' is-current' : ''}${isDone ? ' is-done' : ''}`}
                                                                aria-current={isCurrent ? 'step' : undefined}
                                                                onClick={() => selectChallenge(ch.id)}
                                                            >
                                                                <span className="retro-ide__ch-status" aria-hidden="true">
                                                                    {isDone ? '✓' : ch.number}
                                                                </span>
                                                                <span className="retro-ide__ch-label">{ch.title}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>

                                                <div className="retro-ide__brief">
                                                    <div className="retro-ide__brief-head">
                                                        <span className="retro-ide__concept">{activeChallenge.concept}</span>
                                                        {solvedCount === totalChallenges && (
                                                            <span className="retro-ide__all-done">6/6 terminés !</span>
                                                        )}
                                                    </div>
                                                    <h2 className="retro-ide__brief-title">
                                                        Défi {activeChallenge.number} · {activeChallenge.title}
                                                    </h2>
                                                    <p className="retro-ide__brief-text">{activeChallenge.description}</p>
                                                    <div className="retro-ide__expected">
                                                        <span className="retro-ide__expected-label">Sortie attendue :</span>
                                                        <pre>{activeChallenge.expectedPreview}</pre>
                                                    </div>

                                                    {showHint && (
                                                        <div className="retro-ide__hint" role="note">
                                                            <p><strong>Indice :</strong> {activeChallenge.hint}</p>
                                                            <button
                                                                type="button"
                                                                className="retro-btn retro-ide__mini-btn"
                                                                onClick={() => {
                                                                    updateCurrentCode(activeChallenge.solution);
                                                                    setRunResult(null);
                                                                    setVerification(null);
                                                                }}
                                                            >
                                                                Charger la solution
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="retro-ide__sandbox-panel">
                                                <h2 className="retro-ide__brief-title">Bac à sable D</h2>
                                                <p className="retro-ide__brief-text">
                                                    Écris et exécute librement du code en langage D via notre machine virtuelle D compilée en WebAssembly.
                                                </p>
                                                <div className="retro-ide__presets">
                                                    <span className="retro-ide__expected-label">Programmes exemples :</span>
                                                    {DLANG_SANDBOX_PRESETS.map((preset) => (
                                                        <button
                                                            key={preset.id}
                                                            type="button"
                                                            className="retro-btn retro-ide__preset-btn"
                                                            onClick={() => {
                                                                updateCurrentCode(preset.code);
                                                                setRunResult(null);
                                                            }}
                                                        >
                                                            {preset.label}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="retro-ide__cheatsheet">
                                                    <span className="retro-ide__expected-label">Mémo syntaxe D :</span>
                                                    <ul>
                                                        <li><code>auto x = 42;</code> — inférence</li>
                                                        <li><code>writeln(a, b);</code> — sortie</li>
                                                        <li><code>&quot;a&quot; ~ &quot;b&quot;</code> — concaténation</li>
                                                        <li><code>foreach (i; 0 .. n)</code> — boucle</li>
                                                        <li><code>arr[1 .. $]</code> — slice &amp; fin</li>
                                                        <li><code>x.fn(a)</code> — chaînage UFCS</li>
                                                        <li><code>.length .toUpper() .reverse() .join()</code></li>
                                                    </ul>
                                                </div>
                                            </div>
                                        )}
                                    </aside>

                                    <div className="retro-ide__workspace">
                                        <div className="retro-ide__editor-bar">
                                            <label htmlFor={editorId} className="retro-ide__filename">
                                                {mode === 'challenges' ? `defi_${activeChallenge.number}.d` : 'bac_a_sable.d'}
                                            </label>
                                            <div className="retro-ide__actions">
                                                {mode === 'challenges' && (
                                                    <button
                                                        type="button"
                                                        className="retro-btn retro-ide__act-btn"
                                                        aria-expanded={showHint}
                                                        onClick={() => setShowHint((prev) => !prev)}
                                                    >
                                                        {showHint ? 'Masquer indice' : 'Indice'}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className="retro-btn retro-ide__act-btn"
                                                    onClick={handleReset}
                                                >
                                                    Réinitialiser
                                                </button>
                                                <button
                                                    type="button"
                                                    className="retro-btn retro-btn--primary retro-ide__run-btn"
                                                    disabled={!vm}
                                                    onClick={handleRun}
                                                >
                                                    {mode === 'challenges' ? '▶ Exécuter & Vérifier' : '▶ Exécuter'}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="retro-ide__editor-box">
                                            <div ref={gutterRef} className="retro-ide__gutter" aria-hidden="true">
                                                {Array.from({ length: lineCount }, (_, idx) => {
                                                    const ln = idx + 1;
                                                    return (
                                                        <span
                                                            key={ln}
                                                            className={errorLine === ln ? 'is-error' : undefined}
                                                        >
                                                            {ln}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                            <textarea
                                                ref={editorRef}
                                                id={editorId}
                                                className="retro-ide__textarea"
                                                value={currentCode}
                                                onChange={(e) => updateCurrentCode(e.target.value)}
                                                onKeyDown={handleEditorKeyDown}
                                                onScroll={(e) => {
                                                    if (gutterRef.current)
                                                    {
                                                        gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                                                    }
                                                }}
                                                spellCheck={false}
                                                autoCapitalize="off"
                                                autoCorrect="off"
                                                wrap="off"
                                            />
                                        </div>

                                        <div className="retro-ide__console" role="status" aria-live="polite">
                                            <div className="retro-ide__console-bar">
                                                <span className="retro-ide__console-title">Console D/WASM</span>
                                                {runResult && (
                                                    <span className="retro-ide__console-meta">
                                                        {runResult.ok
                                                            ? `OK · ${runResult.steps} étapes`
                                                            : `Erreur ligne ${runResult.errorLine}, col ${runResult.errorCol}`}
                                                    </span>
                                                )}
                                            </div>

                                            {vmError && (
                                                <p className="retro-ide__banner is-fail">{vmError}</p>
                                            )}

                                            {verification && (
                                                <div className={`retro-ide__banner ${verification.passed ? 'is-pass' : 'is-fail'}`}>
                                                    <span>
                                                        <strong>{verification.passed ? '✓ Réussi !' : '✗ À corriger :'}</strong>{' '}
                                                        {verification.message}
                                                    </span>
                                                    {verification.passed && nextChallenge && (
                                                        <button
                                                            type="button"
                                                            className="retro-btn retro-btn--primary retro-ide__next-btn"
                                                            onClick={() => selectChallenge(nextChallenge.id)}
                                                        >
                                                            Défi suivant →
                                                        </button>
                                                    )}
                                                </div>
                                            )}

                                            <pre className={`retro-ide__output${runResult && !runResult.ok ? ' is-error' : ''}`}>
                                                {!runResult
                                                    ? '// Appuie sur « Exécuter » (ou Ctrl+Entrée) pour lancer ton programme D.'
                                                    : runResult.ok
                                                        ? (runResult.stdout || '(Programme exécuté sans sortie console.)')
                                                        : `Erreur ligne ${runResult.errorLine} (col ${runResult.errorCol}) : ${runResult.error ?? 'erreur inconnue'}`}
                                            </pre>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="retro-taskbar">
                            <button
                                type="button"
                                className="retro-btn retro-taskbar__start"
                                onClick={() => setView('desktop')}
                            >
                                Bureau
                            </button>
                            <button
                                type="button"
                                className={`retro-taskbar__tab${view === 'guide' ? ' is-active' : ''}`}
                                onClick={() => openGuide(guideStep)}
                            >
                                D-Guide.exe
                            </button>
                            <button
                                type="button"
                                className={`retro-taskbar__tab${view === 'studio' ? ' is-active' : ''}`}
                                onClick={() => setView('studio')}
                            >
                                D-Studio.exe
                            </button>
                            <span className="retro-taskbar__hint" aria-hidden="true">
                                {view === 'studio' ? 'Ctrl+Entrée : Exécuter' : view === 'guide' ? 'Guide syntaxe D' : 'Clique sur D-Studio.exe'}
                            </span>
                            <span className="retro-taskbar__clock" aria-hidden="true">2006</span>
                        </div>
                    </div>
                </div>

                <div className="retro-pc-chin">
                    <span className="retro-pc-badge">MUSEA-PC 2006 · D-LANG WASM</span>
                    <div className="retro-pc-power">
                        <span className="retro-pc-led" aria-hidden="true" />
                        <button type="button" className="retro-pc-powerbtn" onClick={onClose}>
                            Éteindre
                        </button>
                    </div>
                </div>
            </div>
        </dialog>
    );
}
