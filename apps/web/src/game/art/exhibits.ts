import { rect, px, ellipse, line, type Ctx } from './canvas';

// 24×24 original pixel illustrations, one per exhibit `art` key. Each has a faded grey twin for
// unrestored memories: `art-<key>` and `art-<key>-grey`.
// Paintings fill their 24×24 canvas edge-to-edge; statues sit grounded on a sculpted plinth collar;
// showcase / bell-jar / orrery pieces remain crisp floating museum artifacts.

export const ART_SIZE = 24;

const ART: Record<string, (ctx: Ctx) => void> = {
    // 2008 · STATUE — Sculpted articulated ivory-marble & bronze mechanical hand on a carved wrist plinth.
    hand (c) {
        // Sculpted bronze base collar so it rests naturally on the marble museum pedestal.
        rect(c, 5, 20, 14, 3, '#8c6230'); rect(c, 6, 19, 12, 2, '#d4a254');
        // Sculpted palm in warm ivory & brushed pewter.
        rect(c, 7, 11, 10, 9, '#d7d2c6'); rect(c, 7, 11, 2, 8, '#f0ece1'); rect(c, 15, 12, 2, 7, '#a89f8e');
        // Articulated fingers with copper joint rings.
        [[7, 3], [10, 1], [13, 2], [16, 4]].forEach(([x, y]) => {
            rect(c, x, y, 2, 9, '#ebe6da');
            rect(c, x, y + 4, 2, 1, '#c87d43');
            px(c, x, y, '#ffffff');
        });
        // Sculpted articulated thumb.
        rect(c, 4, 10, 3, 2, '#ebe6da'); rect(c, 3, 8, 2, 3, '#ebe6da'); px(c, 5, 10, '#c87d43');
        // Horological bronze spring & glowing cyan artisan jewel in the palm.
        rect(c, 9, 14, 6, 2, '#d97a38'); rect(c, 10, 14, 4, 1, '#ffd38a');
        px(c, 11, 17, '#78f2eb'); px(c, 13, 17, '#78f2eb');
    },

    // 2011 · PAINTING — Warm sunlit hand-painted park fountain & water-route map canvas.
    fountain (c) {
        // Painted golden-hour sky & sunlit park lawn backdrop (full 24×24 museum canvas).
        rect(c, 0, 0, 24, 13, '#4c7ba6'); rect(c, 0, 8, 24, 5, '#7da8c9');
        rect(c, 0, 13, 24, 11, '#3b6b45'); rect(c, 0, 15, 24, 9, '#4c8252');
        // Sun & park tree silhouettes.
        ellipse(c, 19, 4, 2, 2, '#ffe08a');
        ellipse(c, 4, 12, 4, 3, '#2d5737'); ellipse(c, 20, 12, 4, 3, '#2d5737');
        // Classical stone park fountain & sparkling water plume.
        ellipse(c, 12, 19, 8, 3, '#9aa8b5'); ellipse(c, 12, 18, 6, 2, '#3fa3e0');
        rect(c, 11, 9, 2, 9, '#cfd8e0'); rect(c, 9, 8, 6, 2, '#e8eef2');
        rect(c, 11, 4, 2, 4, '#7fd0ff');
        px(c, 9, 5, '#bfe9ff'); px(c, 14, 5, '#bfe9ff'); px(c, 10, 3, '#ffffff'); px(c, 13, 3, '#ffffff');
        // Hand-inked parchment map inset & red footpath line.
        rect(c, 1, 1, 7, 5, '#f4e8c8'); line(c, 2, 4, 6, 2, '#c0392b'); px(c, 6, 2, '#2d7fb8');
    },

    // 2014 · SHOWCASE — Warm vintage oak & brass neighborhood radio.
    radio (c) {
        rect(c, 4, 9, 16, 11, '#8a5a3a'); rect(c, 5, 10, 14, 9, '#b88052');
        rect(c, 4, 9, 16, 1, '#d9a46c');
        ellipse(c, 9, 15, 3, 3, '#3a2a20'); ellipse(c, 9, 15, 1, 1, '#6a5040');
        rect(c, 14, 12, 4, 2, '#ffd38a'); rect(c, 14, 15, 4, 1, '#3a2a20'); rect(c, 14, 17, 4, 1, '#3a2a20');
        line(c, 16, 9, 20, 2, '#c3ced8'); px(c, 20, 2, '#ff6b6b');
        [[3, 4], [1, 6], [21, 8], [18, 5]].forEach(([x, y]) => px(c, x, y, '#78f2eb'));
    },

    // 2017 · SHOWCASE — Architectural solar-roof school maquette.
    solar (c) {
        rect(c, 2, 6, 20, 10, '#1d3f8f');
        for (let x = 2; x < 22; x += 5) rect(c, x, 6, 1, 10, '#8fb7ff');
        rect(c, 2, 11, 20, 1, '#8fb7ff'); rect(c, 2, 6, 20, 1, '#c8dcff');
        rect(c, 11, 16, 2, 5, '#9aa9b8'); rect(c, 7, 21, 10, 2, '#6b7a89');
        ellipse(c, 19, 3, 2, 2, '#ffd38a'); px(c, 19, 3, '#fff5cc');
    },

    // 2021 · PAINTING — Contemporary graphic art canvas of smart glasses & expressive hands in sign dialogue.
    signs (c) {
        // Bold modern gallery background blocks (full 24×24 contemporary canvas).
        rect(c, 0, 0, 24, 24, '#1b2838');
        rect(c, 0, 0, 12, 12, '#24384d');
        ellipse(c, 12, 12, 9, 9, '#234759');
        // Luminous cyan-gold communication wave connecting the two hands.
        line(c, 6, 15, 12, 6, '#5fd3c4'); line(c, 12, 6, 18, 15, '#ffd38a');
        px(c, 12, 4, '#fff1d5'); px(c, 10, 5, '#78f2eb'); px(c, 14, 5, '#ffd38a');
        // Minimalist smart-glasses motif across the center.
        rect(c, 3, 8, 18, 6, '#141920'); rect(c, 4, 9, 6, 4, '#5fd3c4'); rect(c, 14, 9, 6, 4, '#5fd3c4');
        rect(c, 10, 10, 4, 1, '#141920'); px(c, 5, 10, '#e8fffd'); px(c, 15, 10, '#e8fffd');
        // Two expressive painted hands in warm ochre & terracotta.
        rect(c, 3, 17, 5, 6, '#f2c29b'); rect(c, 2, 15, 1, 4, '#f2c29b'); rect(c, 8, 15, 1, 4, '#f2c29b');
        rect(c, 16, 16, 5, 7, '#d39268'); rect(c, 15, 14, 1, 4, '#d39268'); rect(c, 21, 15, 1, 4, '#d39268');
    },

    // 2024 · BELL-JAR — Heat-stable cactus-sugar vaccine specimen vial & cargo bike motif.
    vial (c) {
        rect(c, 9, 3, 6, 2, '#c3ced8'); rect(c, 10, 5, 4, 3, '#e8f6ff');
        rect(c, 8, 8, 8, 12, '#e8f6ff'); rect(c, 9, 12, 6, 7, '#ff8fb1'); rect(c, 9, 12, 6, 1, '#ffd0de');
        rect(c, 8, 20, 8, 1, '#9aa9b8');
        ellipse(c, 4, 19, 2, 2, '#3a3a3a'); ellipse(c, 20, 19, 2, 2, '#3a3a3a'); line(c, 4, 19, 20, 19, '#5fd3c4'); px(c, 18, 16, '#5fd3c4');
    },

    // 2028 · BELL-JAR — Frugal solar AI chip sprouting green leaves inside its botanical cloche.
    chip (c) {
        rect(c, 6, 5, 12, 12, '#2d6a4f'); rect(c, 8, 7, 8, 8, '#1b4332');
        for (let i = 0; i < 4; i++)
        {
            rect(c, 4, 6 + i * 3, 2, 1, '#ffd38a'); rect(c, 18, 6 + i * 3, 2, 1, '#ffd38a');
            rect(c, 7 + i * 3, 3, 1, 2, '#ffd38a'); rect(c, 7 + i * 3, 17, 1, 2, '#ffd38a');
        }
        rect(c, 10, 9, 4, 4, '#78f2eb'); px(c, 11, 10, '#e8fffd');
        rect(c, 11, 19, 2, 4, '#4caf50'); px(c, 9, 19, '#8bd17c'); px(c, 14, 20, '#8bd17c');
    },

    // 2032 · STATUE — Sculpted commemorative seed-exchange bench monument with living tomato vine.
    bench (c) {
        // Carved travertine monument base so the sculpture sits squarely on the pedestal.
        rect(c, 2, 20, 20, 3, '#7d7863'); rect(c, 3, 19, 18, 2, '#a8a288');
        // Sculpted oak & bronze bench slats.
        rect(c, 3, 11, 18, 3, '#b5783a'); rect(c, 3, 6, 18, 3, '#cc8d4b');
        rect(c, 3, 9, 1, 2, '#6b4422'); rect(c, 20, 9, 1, 2, '#6b4422');
        rect(c, 4, 14, 2, 6, '#4c3828'); rect(c, 18, 14, 2, 6, '#4c3828');
        // Heirloom seed packets & sprouting tomato vine sculpture.
        rect(c, 8, 9, 3, 2, '#f2e6c8'); px(c, 9, 8, '#e74c3c'); px(c, 14, 9, '#f1c40f'); px(c, 15, 9, '#8e5a2b');
        rect(c, 10, 17, 4, 3, '#5c3c22');
        px(c, 11, 15, '#4caf50'); px(c, 12, 14, '#6bd475'); px(c, 13, 15, '#e74c3c'); px(c, 10, 16, '#6bd475');
    },

    // 2035 · ORRERY — Orbital school station with solar wings & glowing Earth beneath.
    station (c) {
        rect(c, 9, 9, 6, 6, '#ebe7dc'); rect(c, 10, 10, 4, 4, '#78f2eb');
        rect(c, 1, 10, 8, 4, '#1d3f8f'); rect(c, 15, 10, 8, 4, '#1d3f8f');
        for (let x = 1; x < 9; x += 2) px(c, x, 11, '#8fb7ff');
        for (let x = 15; x < 23; x += 2) px(c, x, 11, '#8fb7ff');
        rect(c, 11, 3, 2, 6, '#c3ced8'); rect(c, 11, 15, 2, 4, '#c3ced8');
        ellipse(c, 5, 20, 3, 2, '#4caf50'); px(c, 4, 19, '#3fa3e0'); px(c, 18, 3, '#fff'); px(c, 21, 6, '#fff');
    },

    // 2038 · PAINTING — Grand Art-Deco celestial diptych canvas (gold human voice vs cyan AI voice).
    archive (c) {
        // Deep celestial indigo canvas backdrop (full 24×24).
        rect(c, 0, 0, 24, 24, '#101836');
        // Left illuminated parchment-gold panel (Human archivist voice).
        rect(c, 1, 2, 10, 20, '#2a243b'); rect(c, 2, 3, 8, 18, '#e8dcc0');
        rect(c, 2, 3, 8, 2, '#d4a24c');
        for (let y = 7; y < 19; y += 3) rect(c, 3, y, 6, 1, '#6e5232');
        ellipse(c, 6, 19, 2, 1, '#d4a24c');
        // Right celestial cyan-indigo panel (AI co-annotator voice).
        rect(c, 13, 2, 10, 20, '#142b47'); rect(c, 14, 3, 8, 18, '#0c233a');
        rect(c, 14, 3, 8, 2, '#5fd3c4');
        for (let y = 7; y < 19; y += 3) rect(c, 15, y, 6, 1, '#78f2eb');
        ellipse(c, 18, 19, 2, 1, '#78f2eb');
        // Golden dialogue bridge spark between the two voices.
        rect(c, 11, 10, 2, 4, '#f0c060'); px(c, 11, 11, '#ffffff'); px(c, 12, 12, '#78f2eb');
    },

    // 2041 · STATUE — Sculpted ivory-marble & verdigris-bronze architectural relief of the breathing city.
    city (c) {
        // Carved obsidian-and-gold sculpture plinth collar.
        rect(c, 1, 21, 22, 3, '#1f2b4d'); rect(c, 2, 20, 20, 1, '#f0c060');
        // Sculpted ivory & slate-bronze terraced towers.
        rect(c, 2, 10, 5, 10, '#6a8ba8'); rect(c, 8, 4, 6, 16, '#c8d4de'); rect(c, 15, 7, 6, 13, '#7b9cb8');
        // Warm glowing refuge windows.
        for (let y = 7; y < 19; y += 3)
        {
            px(c, 10, y, '#ffd38a'); px(c, 12, y, '#ffd38a');
            px(c, 17, y + 2, '#ffd38a'); px(c, 4, y + 3, '#ffd38a');
        }
        // Verdigris emerald canopy gardens crowning every roof.
        rect(c, 8, 2, 6, 2, '#56c271'); rect(c, 15, 5, 6, 2, '#56c271'); rect(c, 2, 8, 5, 2, '#56c271');
        ellipse(c, 21, 18, 2, 2, '#56c271'); px(c, 11, 1, '#9ff0b8');
    },

    // 2046 · SHOWCASE — Deep-space golden Kuiper probe carrying the child's smiling-sun drawing.
    probe (c) {
        ellipse(c, 12, 12, 4, 4, '#d9dee4'); ellipse(c, 12, 12, 2, 2, '#f0c060');
        rect(c, 2, 11, 6, 2, '#9aa9b8'); rect(c, 16, 11, 6, 2, '#9aa9b8');
        line(c, 12, 8, 12, 2, '#d9dee4'); ellipse(c, 12, 2, 2, 1, '#ffe7a8');
        // Child's postcard drawing attached to the probe.
        rect(c, 14, 15, 6, 5, '#fff9eb'); px(c, 15, 17, '#ff6b6b'); px(c, 18, 16, '#f0c060'); px(c, 17, 18, '#3fa3e0');
        [[3, 3], [20, 4], [5, 20], [21, 21], [1, 16]].forEach(([x, y]) => px(c, x, y, '#ffe7a8'));
    }
};

const canvases = new Map<string, HTMLCanvasElement>();
const urls = new Map<string, string>();

export function exhibitCanvas (art: string): HTMLCanvasElement
{
    const cached = canvases.get(art);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ART_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const draw = Object.prototype.hasOwnProperty.call(ART, art) ? ART[art] : undefined;
    if (draw) draw(ctx);
    else { rect(ctx, 6, 6, 12, 12, '#ffd38a'); rect(ctx, 9, 9, 6, 6, '#121016'); }
    canvases.set(art, canvas);
    return canvas;
}

export function getArtUrl (art: string): string | undefined
{
    try
    {
        const url = urls.get(art) ?? exhibitCanvas(art).toDataURL();
        urls.set(art, url);
        return url;
    }
    catch { return undefined; }
}
