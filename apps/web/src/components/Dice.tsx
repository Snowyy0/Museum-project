import { useEffect, useState } from 'react';
import { exhibitPath } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { navigate } from '../router';
import { store, announce } from '../state/store';
import { requestFeedback } from '../game/feedback';

// Random mode « Coup de dés »: a die rolls and the museum opens a plaque at random.

const PIPS: Record<number, Array<[number, number]>> = {
    1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]
};

let trigger: (() => void) | null = null;
export function rollDice (): void { trigger?.(); }

export function DiceOverlay ()
{
    const [face, setFace] = useState<number | null>(null);
    useEffect(() => {
        trigger = () => {
            if (face !== null) return;
            const s = store.get();
            const pool = catalogue.exhibits.filter((e) => !s.restored.includes(e.id));
            const list = pool.length ? pool : catalogue.exhibits;
            const target = list[Math.floor(Math.random() * list.length)];
            const final = 1 + Math.floor(Math.random() * 6);
            requestFeedback('dice');
            announce(`Coup de dés : ${final}. Le hasard t’envoie vers « ${target.title} ».`);
            const go = (): void => { setFace(null); navigate(exhibitPath(target.id)); };
            if (s.settings.reducedEffects) { go(); return; }
            let n = 0;
            const id = window.setInterval(() => {
                n++;
                setFace(n >= 7 ? final : 1 + Math.floor(Math.random() * 6));
                if (n >= 7) { window.clearInterval(id); window.setTimeout(go, 450); }
            }, 80);
        };
        return () => { trigger = null; };
    }, [face]);
    if (face === null) return null;
    return (
        <div className="dice" aria-hidden="true">
            <svg viewBox="0 0 30 30" width="96" height="96" shapeRendering="crispEdges">
                <rect x="1" y="1" width="28" height="28" fill="#fff1d5" stroke="#121016" strokeWidth="2" />
                {PIPS[face].map(([x, y], i) => <rect key={i} x={6 + x * 7} y={6 + y * 7} width="4" height="4" fill={face === 1 ? '#b3243a' : '#121016'} />)}
            </svg>
        </div>
    );
}
