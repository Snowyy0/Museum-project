import { BlendModes, type GameObjects } from 'phaser';
import { exhibitsInWing, getWing, type Exhibit, type Wing as WingInfo, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { ExploreScene } from './ExploreScene';
import { Player } from '../objects/Player';
import { SpeechBubble, wingIntroText } from '../objects/SpeechBubble';
import { corner, rightWall, leftWall, screenDirToGrid, GRID } from '../iso';
import { CASE } from '../art/props';
import { EXIT_TILES } from '../art/backgrounds';
import { DISPLAY_SPECS, ROOM_THEMES, displayKindFor, displayTextureKey, type RoomTheme } from '../art/roomThemes';
import { wingPlaces } from '../../places';
import { CASE_SLOTS, galleryCount, galleryExhibits } from '../galleryLayout';
import { store, type State } from '../../state/store';
import { sfx } from '../../sfx';

interface Footprint { gx: number; gy: number; w: number; d: number }

const TERMINAL: Footprint = { gx: 9, gy: 5, w: 1, d: 1 };
const RETRO_PC: Footprint = { gx: 8, gy: 8, w: 1, d: 1 };
const PROJECTOR: Footprint = { gx: 1, gy: 4, w: 1, d: 1 };
const BENCH: Footprint = { gx: 8, gy: 8, w: 1, d: 2 };
const PLANTS: Footprint[] = [{ gx: 0, gy: 0, w: 1, d: 1 }, { gx: 10, gy: 0, w: 1, d: 1 }, { gx: 0, gy: 5, w: 1, d: 1 }];
const SPAWN = { gx: 1.1, gy: (EXIT_TILES.from + EXIT_TILES.to) / 2 };

interface CaseView {
    exhibit: Exhibit;
    slot: Footprint;
    art: GameObjects.Image;
    artScale: number;
    glow: GameObjects.Image;
    marker: GameObjects.Image;
    parts: GameObjects.Image[];
    restored: boolean;
}

function distToRect (x: number, y: number, f: Footprint): number
{
    const dx = Math.max(f.gx - x, 0, x - (f.gx + f.w));
    const dy = Math.max(f.gy - y, 0, y - (f.gy + f.d));
    return Math.hypot(dx, dy);
}

/** An isometric decade gallery with era-themed architecture, museum displays (paintings, statues, showcases), and exit. */
export class Wing extends ExploreScene
{
    private wing!: WingInfo;
    private theme!: RoomTheme;
    private totalRooms = 1;
    private gallery = 0;
    private gx = SPAWN.gx;
    private gy = SPAWN.gy;
    private cases: CaseView[] = [];
    private screenFx!: GameObjects.Graphics;
    private neon!: GameObjects.Graphics;
    private miniMusea!: GameObjects.Sprite;
    private speechBubble!: SpeechBubble;
    private screenPhase = 0;
    private yearFilter: number | null | undefined = undefined;
    private syncing = false;

    constructor ()
    {
        super('Wing');
    }

    matches (wingId: WingId, gallery: number): boolean
    {
        return this.wing?.id === wingId && this.gallery === gallery;
    }

    private hasRetroPc (): boolean
    {
        return this.wing?.id === '2006-2015' && this.gallery === 0;
    }

    create (data: { wingId: WingId; gallery: number; focusExhibit?: string }): void
    {
        const wing = getWing(data.wingId);
        if (!wing) { this.scene.stop(); return; }
        this.wing = wing;
        this.theme = ROOM_THEMES[wing.id];
        this.gallery = data.gallery;
        this.screenPhase = 0;
        this.cases = [];
        this.yearFilter = undefined;
        this.add.image(0, 0, `room-${this.wing.id}`).setOrigin(0).setDepth(-1000);
        this.setupExplore();

        this.decorateWalls();
        const exhibits = exhibitsInWing(catalogue, wing.id);
        this.totalRooms = galleryCount(exhibits.length);
        this.buildCases(galleryExhibits(exhibits, this.gallery));
        this.addGallerySigns(this.totalRooms);
        this.buildFurniture();

        const places = wingPlaces(this.wing.id);
        for (const view of this.cases)
        {
            const place = places.find((p) => p.id === `case-${view.exhibit.id}`);
            if (!place) continue;
            const top = corner(view.slot.gx, view.slot.gy);
            const bottom = corner(view.slot.gx + 2, view.slot.gy + 2);
            this.addSpot({
                place, promptX: bottom.x, promptY: bottom.y - CASE.H - 4, reach: 0.95,
                distance: () => distToRect(this.gx, this.gy, view.slot),
                hit: { x: bottom.x - 40, y: top.y - CASE.P - CASE.G, w: 80, h: CASE.H }
            });
        }
        const terminal = places.find((p) => p.id === 'terminal');
        const retroPcPlace = places.find((p) => p.id === 'retro-pc');
        const guide = places.find((p) => p.id === 'guide');
        const exit = places.find((p) => p.id === 'exit');
        const t = corner(TERMINAL.gx + 1, TERMINAL.gy + 1);
        if (!this.hasRetroPc() && terminal) this.addSpot({ place: terminal, promptX: t.x, promptY: t.y - 50, reach: 0.95, distance: () => distToRect(this.gx, this.gy, TERMINAL), hit: { x: t.x - 12, y: t.y - 42, w: 24, h: 42 } });
        if (this.hasRetroPc() && retroPcPlace)
        {
            const pc = corner(RETRO_PC.gx + 1, RETRO_PC.gy + 1);
            this.addSpot({
                place: retroPcPlace, promptX: pc.x, promptY: pc.y - 52, reach: 1.0,
                distance: () => distToRect(this.gx, this.gy, RETRO_PC),
                hit: { x: pc.x - 18, y: pc.y - 46, w: 36, h: 46 }
            });
        }
        const pr = corner(PROJECTOR.gx + 0.5, PROJECTOR.gy + 0.5);
        if (guide) this.addSpot({ place: guide, promptX: pr.x, promptY: pr.y - 62, reach: 1.05, distance: () => distToRect(this.gx, this.gy, PROJECTOR), hit: { x: pr.x - 16, y: pr.y - 56, w: 32, h: 60 } });
        const exitRect: Footprint = { gx: 0, gy: EXIT_TILES.from, w: 0.1, d: EXIT_TILES.to - EXIT_TILES.from };
        const ex = leftWall((EXIT_TILES.from + EXIT_TILES.to) / 2, 0);
        if (exit) this.addSpot({ place: exit, promptX: ex.x, promptY: ex.y - 40, reach: 1.1, distance: () => distToRect(this.gx, this.gy, exitRect), hit: { x: ex.x - 26, y: ex.y - 60, w: 44, h: 62 } });

        this.gx = SPAWN.gx;
        this.gy = SPAWN.gy;
        const s = corner(this.gx, this.gy);
        this.player = new Player(this, s.x, s.y);
        this.player.setPosition(s.x, s.y);
        this.player.face(1, 0);
        this.player.face(0, 0);
        if (data.focusExhibit) this.focusExhibit(data.focusExhibit);

        this.syncing = true;
        this.introduce();
        this.onStore(store.get());
        this.syncing = false;
    }

    introduce (): void
    {
        if (!this.wing) return;
        this.speechBubble?.show(wingIntroText(this.wing, this.gallery, this.totalRooms, store.get().restored));
    }

    private addGallerySigns (total: number): void
    {
        if (total === 1) return;
        const font = { fontFamily: '"Press Start 2P"', fontSize: '8px', color: this.theme.signText, backgroundColor: '#121016', padding: { x: 6, y: 6 } };
        this.add.text(630, 10, `Salle ${this.gallery + 1}/${total}`, font).setOrigin(1, 0);
        const signs = [
            { enabled: this.gallery > 0, id: 'gallery-previous', label: 'Salle précédente', x: 554, arrow: '<' },
            { enabled: this.gallery + 1 < total, id: 'gallery-next', label: 'Salle suivante', x: 602, arrow: '>' }
        ];
        for (const { enabled, id, label, x, arrow } of signs)
        {
            if (!enabled) continue;
            this.add.rectangle(x, 55, 44, 44, 0x121016).setStrokeStyle(1, this.theme.signOuter);
            this.add.text(x, 55, arrow, font).setOrigin(0.5);
            this.addSpot({
                place: { id, label, kind: 'door' }, promptX: x, promptY: 82,
                distance: () => Infinity, reach: 0, hit: { x: x - 22, y: 33, w: 44, h: 44 }
            });
        }
    }

    /** Stand in front of an exhibit's display (deep links and guided tour stops). */
    focusExhibit (id: string): void
    {
        const view = this.cases.find((c) => c.exhibit.id === id);
        if (!view) return;
        if (distToRect(this.gx, this.gy, view.slot) <= 0.95) return;
        this.gx = view.slot.gx + 1;
        this.gy = view.slot.gy + view.slot.d + 0.55;
        const p = corner(this.gx, this.gy);
        this.player?.setPosition(p.x, p.y);
        this.player?.face(0, -1);
        this.player?.face(0, 0);
    }

    private decorateWalls (): void
    {
        const theme = this.theme;
        // Era-styled year header sign over the central wall display.
        const sp = rightWall(6, 84);
        const sign = this.add.graphics().setDepth(-900);
        const radius = this.wing.id === '2016-2025' ? 3 : this.wing.id === '2036-2046' ? 2 : 14;
        sign.fillStyle(theme.signOuter).fillRoundedRect(sp.x - 46, sp.y - 16, 92, 28, { tl: radius, tr: radius, bl: 2, br: 2 });
        sign.fillStyle(theme.signInner).fillRoundedRect(sp.x - 42, sp.y - 12, 84, 22, { tl: Math.max(1, radius - 3), tr: Math.max(1, radius - 3), bl: 1, br: 1 });
        sign.lineStyle(1, theme.signBorder).strokeRoundedRect(sp.x - 40, sp.y - 10, 80, 18, { tl: Math.max(1, radius - 5), tr: Math.max(1, radius - 5), bl: 1, br: 1 });
        this.add.image(sp.x, sp.y - 20, `emblem-${this.wing.id}`).setDepth(-899);
        this.add.text(sp.x, sp.y, `${this.wing.from}–${this.wing.to}`, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: theme.signText }).setOrigin(0.5).setDepth(-899);

        // Hall sign over the exit.
        const hp = leftWall((EXIT_TILES.from + EXIT_TILES.to) / 2, 64);
        const hall = this.add.graphics().setDepth(-900);
        hall.fillStyle(theme.hallOuter).fillRect(hp.x - 26, hp.y - 8, 52, 14);
        hall.fillStyle(theme.hallInner).fillRect(hp.x - 24, hp.y - 6, 48, 10);
        this.add.text(hp.x, hp.y - 1, 'HALL', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: theme.hallText }).setOrigin(0.5).setDepth(-899);

        // Era-themed wall sconces with flickering light.
        const sconceKey = `sconce-${this.wing.id}`;
        for (const p of [rightWall(3.7, 52), rightWall(8.3, 52), leftWall(3.45, 52), leftWall(6.6, 52)])
        {
            this.add.image(p.x, p.y, sconceKey).setDepth(-890);
            const g = this.add.image(p.x, p.y - 3, 'glow').setScale(0.75).setTint(theme.sconceGlowHex).setAlpha(theme.sconceGlowAlpha).setBlendMode(BlendModes.ADD).setDepth(-880);
            this.flicker(g, theme.sconceGlowAlpha);
        }

        // Animated era-specific wall display and pulsing floor trim.
        this.screenFx = this.add.graphics().setDepth(-895);
        this.neon = this.add.graphics().setDepth(-896).setBlendMode(BlendModes.ADD);
        const a = corner(0, 0);
        const b = corner(GRID, 0);
        const c = corner(0, GRID);
        this.neon.lineStyle(3, theme.trimGlowHex, 0.45).lineBetween(a.x, a.y - 1, b.x, b.y - 1).lineBetween(a.x, a.y - 1, c.x, c.y - 1);
        this.addAmbient({ targets: this.neon, alpha: 0.22, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.time.addEvent({ delay: 110, loop: true, callback: () => { if (!this.reduced) this.drawScreen(); } });
        this.drawScreen();

        // Atmospheric particles tuned to the era (warm dust / light specks / bio-spores / stardust).
        const particleKey = this.wing.id === '2036-2046' ? 'sparkle' : 'dust';
        this.addEmitter(this.add.particles(320, 200, particleKey, {
            x: { min: -220, max: 220 }, y: { min: -110, max: 110 }, lifespan: 5200,
            speedX: { min: -3, max: 3 }, speedY: theme.particleSpeedY,
            alpha: { start: 0, end: 0.55, ease: 'Sine.easeInOut' },
            scale: { min: 0.4, max: this.wing.id === '2036-2046' ? 0.65 : 0.8 },
            tint: theme.particleTints, frequency: theme.particleFreq
        }).setDepth(5000));
    }

    private drawScreen (): void
    {
        const g = this.screenFx;
        g.clear();
        this.screenPhase += this.reduced ? 0 : 0.35;
        const t0 = 4.5;
        const t1 = 7.5;

        if (this.wing.id === '2006-2015')
        {
            // Retro 2000s equalizer bars + amber/blue CRT oscilloscope wave.
            for (let i = 0; i <= 18; i++)
            {
                const t = t0 + ((t1 - t0) * i) / 18;
                const bars = 6 + Math.abs(Math.sin(i * 0.8 + this.screenPhase)) * 16;
                const p0 = rightWall(t, 31);
                const p1 = rightWall(t, 31 + bars);
                g.lineStyle(2, i % 4 === 0 ? 0xff9c5a : 0xffd38a, 0.9).lineBetween(p0.x, p0.y, p1.x, p1.y);
            }
            for (let i = 0; i < 16; i++)
            {
                const ta = t0 + ((t1 - t0) * i) / 16;
                const tb = t0 + ((t1 - t0) * (i + 1)) / 16;
                const ha = 56 + Math.sin(i * 1.1 + this.screenPhase) * 5;
                const hb = 56 + Math.sin((i + 1) * 1.1 + this.screenPhase) * 5;
                const a = rightWall(ta, ha);
                const b = rightWall(tb, hb);
                g.lineStyle(1, 0x78c8ff, 0.95).lineBetween(a.x, a.y, b.x, b.y);
            }
            const scan = 29 + ((this.screenPhase * 5) % 38);
            const s0 = rightWall(4.35, scan);
            const s1 = rightWall(7.65, scan);
            g.lineStyle(1, 0xffe8c2, 0.2).lineBetween(s0.x, s0.y, s1.x, s1.y);
        }
        else if (this.wing.id === '2016-2025')
        {
            // Clean contemporary data visualization: subtle grid + smooth turquoise/gold eco-energy curves.
            for (const h of [37, 46, 55, 63])
            {
                const a = rightWall(4.4, h);
                const b = rightWall(7.6, h);
                g.lineStyle(1, 0x264b57, 0.7).lineBetween(a.x, a.y, b.x, b.y);
            }
            for (let i = 0; i < 20; i++)
            {
                const ta = t0 + ((t1 - t0) * i) / 20;
                const tb = t0 + ((t1 - t0) * (i + 1)) / 20;
                const h1a = 44 + Math.sin(i * 0.45 + this.screenPhase * 0.6) * 8;
                const h1b = 44 + Math.sin((i + 1) * 0.45 + this.screenPhase * 0.6) * 8;
                const a1 = rightWall(ta, h1a);
                const b1 = rightWall(tb, h1b);
                g.lineStyle(2, 0x5fd3c4, 0.95).lineBetween(a1.x, a1.y, b1.x, b1.y);

                const h2a = 52 + Math.cos(i * 0.35 - this.screenPhase * 0.4) * 5;
                const h2b = 52 + Math.cos((i + 1) * 0.35 - this.screenPhase * 0.4) * 5;
                const a2 = rightWall(ta, h2a);
                const b2 = rightWall(tb, h2b);
                g.lineStyle(1, 0xf2c068, 0.9).lineBetween(a2.x, a2.y, b2.x, b2.y);
            }
        }
        else if (this.wing.id === '2026-2035')
        {
            // Solarpunk organic botanical waves & pulsing bioluminescent pollen rings.
            for (let i = 0; i < 20; i++)
            {
                const ta = t0 + ((t1 - t0) * i) / 20;
                const tb = t0 + ((t1 - t0) * (i + 1)) / 20;
                const ha = 44 + Math.sin(i * 0.6 + this.screenPhase * 0.7) * 9;
                const hb = 44 + Math.sin((i + 1) * 0.6 + this.screenPhase * 0.7) * 9;
                const a = rightWall(ta, ha);
                const b = rightWall(tb, hb);
                g.lineStyle(2, 0x7bd98c, 0.9).lineBetween(a.x, a.y, b.x, b.y);

                const h2a = 49 + Math.cos(i * 0.55 + this.screenPhase * 0.5) * 7;
                const h2b = 49 + Math.cos((i + 1) * 0.55 + this.screenPhase * 0.5) * 7;
                const a2 = rightWall(ta, h2a);
                const b2 = rightWall(tb, h2b);
                g.lineStyle(1, 0xb48cff, 0.95).lineBetween(a2.x, a2.y, b2.x, b2.y);
            }
            for (let k = 0; k < 5; k++)
            {
                const tk = 4.8 + ((k * 0.6 + this.screenPhase * 0.15) % 2.4);
                const hk = 36 + Math.sin(k * 2.1 + this.screenPhase) * 12 + 10;
                const p = rightWall(tk, hk);
                g.fillStyle(k % 2 === 0 ? 0xb48cff : 0x9ff0b8, 0.9).fillCircle(p.x, p.y, 1.8);
            }
        }
        else
        {
            // 2036-2046: Panoramic celestial observatory starfield, orbiting planet & golden constellation arcs.
            for (let i = 0; i < 16; i++)
            {
                const tk = 4.45 + ((i * 0.73 + this.screenPhase * 0.04) % 3.1);
                const hk = 32 + ((i * 11) % 33);
                const p = rightWall(tk, hk);
                const twinkle = 0.5 + 0.5 * Math.sin(this.screenPhase * 1.4 + i);
                g.fillStyle(i % 3 === 0 ? 0xffe7a8 : i % 3 === 1 ? 0x8fd6ff : 0xffffff, twinkle).fillRect(p.x, p.y, 2, 2);
            }
            const center = rightWall(6.0, 48);
            g.lineStyle(1, 0xf0c060, 0.45).strokeEllipse(center.x, center.y, 38, 14);
            g.fillStyle(0xf0c060, 0.95).fillCircle(center.x, center.y, 5);
            g.fillStyle(0xffe7a8, 0.9).fillCircle(center.x - 1, center.y - 1, 2.5);
            const orbitAng = this.screenPhase * 0.55;
            const ox = center.x + Math.cos(orbitAng) * 19;
            const oy = center.y + Math.sin(orbitAng) * 7;
            g.fillStyle(0x8fd6ff, 1).fillCircle(ox, oy, 2);
        }
    }

    private buildCases (exhibits: readonly Exhibit[]): void
    {
        exhibits.forEach((exhibit, i) => {
            const slot = CASE_SLOTS[i];
            const bottom = corner(slot.gx + slot.w, slot.gy + slot.d);
            const depth = bottom.y;
            const kind = displayKindFor(exhibit.art, this.wing.id, i);
            const spec = DISPLAY_SPECS[kind];

            const back = this.add.image(bottom.x, bottom.y, displayTextureKey(this.wing.id, kind, 'back')).setOrigin(0.5, 1).setDepth(depth);
            const artY = bottom.y - spec.artOffsetY;
            const glow = this.add.image(bottom.x, artY + spec.glowOffsetY, 'glow').setScale(0.78, 0.55).setTint(this.wing.accent).setAlpha(0).setBlendMode(BlendModes.ADD).setDepth(depth + 0.05);
            const art = this.add.image(bottom.x, artY, `art-${exhibit.art}-grey`).setScale(spec.artScale).setDepth(depth + 0.1);
            const front = this.add.image(bottom.x, bottom.y, displayTextureKey(this.wing.id, kind, 'front')).setOrigin(0.5, 1).setDepth(depth + 0.2);
            const parts: GameObjects.Image[] = [back, front];

            if (spec.hasGlint)
            {
                const glint = this.add.image(bottom.x, bottom.y, displayTextureKey(this.wing.id, kind, 'glint')).setOrigin(0.5, 1).setDepth(depth + 0.21).setAlpha(0);
                this.addAmbient({ targets: glint, alpha: 0.85, duration: 380, yoyo: true, repeat: -1, repeatDelay: 2600 + i * 900, delay: i * 700 });
            }
            if (spec.floatAmp > 0)
            {
                this.addAmbient({ targets: art, y: artY - spec.floatAmp, duration: 1600 + i * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            }

            const marker = this.add.image(bottom.x, bottom.y - CASE.H - 8, 'arrow').setDepth(9000).setVisible(false);
            this.addAmbient({ targets: marker, y: marker.y - 4, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.cases.push({ exhibit, slot, art, artScale: spec.artScale, glow, marker, parts, restored: false });
        });
    }

    private buildFurniture (): void
    {
        if (this.hasRetroPc())
        {
            const pc = corner(RETRO_PC.gx + 1, RETRO_PC.gy + 1);
            this.add.image(pc.x, pc.y - 2, 'retro-pc').setOrigin(0.5, 1).setDepth(pc.y);
            const crtGlow = this.add.rectangle(pc.x - 4, pc.y - 34, 13, 9, 0x6cb8ff, 0.16).setDepth(pc.y + 0.1).setBlendMode(BlendModes.ADD);
            this.time.addEvent({ delay: 140, loop: true, callback: () => crtGlow.setAlpha(this.reduced ? 0.16 : 0.1 + Math.random() * 0.18) });
        }
        else
        {
            const t = corner(TERMINAL.gx + 1, TERMINAL.gy + 1);
            this.add.image(t.x, t.y - 6, `terminal-${this.wing.id}`).setOrigin(0.5, 1).setDepth(t.y);
            const scr = this.add.rectangle(t.x, t.y - 34, 16, 11, this.theme.trimGlowHex, 0.12).setDepth(t.y + 0.1).setBlendMode(BlendModes.ADD);
            this.time.addEvent({ delay: 90, loop: true, callback: () => scr.setAlpha(this.reduced ? 0.12 : 0.05 + Math.random() * 0.24) });
        }

        const pr = corner(PROJECTOR.gx + 1, PROJECTOR.gy + 1);
        const pc = corner(PROJECTOR.gx + 0.5, PROJECTOR.gy + 0.5);
        this.add.image(pc.x, pc.y + 2, `projector-${this.wing.id}`).setDepth(pr.y);
        const beam = this.add.image(pc.x, pc.y - 18, 'glow').setScale(0.8, 1.4).setTint(0x78f2eb).setAlpha(0.3).setBlendMode(BlendModes.ADD).setDepth(pr.y + 0.1);
        this.addAmbient({ targets: beam, alpha: 0.45, duration: 1100, yoyo: true, repeat: -1 });
        this.miniMusea = this.add.sprite(pc.x, pc.y - 2, 'musea', '0').setOrigin(0.5, 1).setScale(1.1).setAlpha(0.9).setDepth(pr.y + 0.2);
        this.miniMusea.play('musea-idle');
        this.addAmbient({ targets: this.miniMusea, y: pc.y - 6, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.flicker(this.miniMusea, 0.9);
        this.speechBubble = new SpeechBubble(this, { anchorX: pc.x, anchorY: pc.y - 54, maxWidth: 224, align: 'left', depth: 9600 });

        if (!this.hasRetroPc())
        {
            const b = corner(BENCH.gx + BENCH.w, BENCH.gy + BENCH.d);
            this.add.image(b.x + 10, b.y + 4, `iso-bench-${this.wing.id}`).setOrigin(0.5, 1).setDepth(b.y);
        }
        const plantKey = `plant-${this.wing.id}`;
        for (const p of PLANTS)
        {
            const c = corner(p.gx + 0.5, p.gy + 0.5);
            this.add.image(c.x, c.y + 4, plantKey).setOrigin(0.5, 1).setDepth(corner(p.gx + 1, p.gy + 1).y);
        }
    }

    protected onStore (s: State): void
    {
        const effectsChanged = this.reduced !== s.settings.reducedEffects;
        super.onStore(s);
        if (effectsChanged) this.drawScreen();
        for (const view of this.cases)
        {
            const restored = s.restored.includes(view.exhibit.id);
            if (restored !== view.restored) this.setRestored(view, restored, !this.syncing);
        }
        if (s.yearFilter !== this.yearFilter)
        {
            this.yearFilter = s.yearFilter;
            for (const view of this.cases)
            {
                const match = this.yearFilter === null || view.exhibit.year === this.yearFilter;
                const alpha = match ? 1 : 0.35;
                view.art.setAlpha(alpha);
                view.parts.forEach((p) => p.setAlpha(match ? 1 : 0.55));
                view.marker.setVisible(this.yearFilter !== null && match);
            }
        }
        if (!s.settings.guideEnabled) this.speechBubble?.hide(true);
        const bubbleShown = this.speechBubble?.isVisible() ?? false;
        const effectiveMood = s.mascotMood !== 'idle' ? s.mascotMood : bubbleShown || s.guide.message ? 'talk' : 'idle';
        this.miniMusea?.play(this.reduced ? 'musea-idle' : `musea-${effectiveMood}`, true);
    }

    /** The memory comes back: colour returns to the artwork, with sparkles unless effects are reduced. */
    private setRestored (view: CaseView, restored: boolean, animate: boolean): void
    {
        view.restored = restored;
        view.art.setTexture(`art-${view.exhibit.art}${restored ? '' : '-grey'}`);
        if (!restored) { view.glow.setAlpha(0); return; }
        if (!animate || this.reduced)
        {
            view.glow.setAlpha(0.45);
            return;
        }
        sfx.restore();
        view.art.setScale(view.artScale * 0.6);
        this.tweens.add({ targets: view.art, scale: view.artScale, duration: 520, ease: 'Back.easeOut' });
        view.glow.setAlpha(1);
        this.tweens.add({ targets: view.glow, alpha: 0.45, duration: 900 });
        this.addAmbient({ targets: view.glow, alpha: 0.7, duration: 1200, yoyo: true, repeat: -1, delay: 900 });
        const burst = this.add.particles(view.art.x, view.art.y, 'sparkle', {
            speed: { min: 20, max: 70 }, lifespan: 800, scale: { start: 1, end: 0 }, tint: [0xffd38a, this.wing.accent, 0x78f2eb],
            blendMode: BlendModes.ADD, emitting: false
        }).setDepth(9500);
        burst.explode(28);
        this.time.delayedCall(1000, () => burst.destroy());
        this.rewardFeedback(160, 255, 241, 213);
    }

    protected playerScreen (): { x: number; y: number }
    {
        return corner(this.gx, this.gy);
    }

    private blocked (x: number, y: number): boolean
    {
        if (x < 0.3 || y < 0.3 || x > GRID - 0.3 || y > GRID - 0.3) return true;
        const solid = [
            ...this.cases.map((view) => view.slot),
            ...(this.hasRetroPc() ? [RETRO_PC] : [TERMINAL, BENCH]),
            PROJECTOR,
            ...PLANTS
        ];
        return solid.some((f) => x > f.gx - 0.22 && x < f.gx + f.w + 0.22 && y > f.gy - 0.22 && y < f.gy + f.d + 0.22);
    }

    protected moveBy (sx: number, sy: number, dist: number): number
    {
        const d = screenDirToGrid(sx * dist, sy * dist);
        // Walking into the exit arch leaves the wing.
        if (this.gx + d.x < 0.3 && d.x < 0 && this.gy > EXIT_TILES.from && this.gy < EXIT_TILES.to)
        {
            this.interact('exit');
            return 0;
        }
        const ox = this.gx;
        const oy = this.gy;
        if (!this.blocked(this.gx + d.x, this.gy)) this.gx += d.x;
        if (!this.blocked(this.gx, this.gy + d.y)) this.gy += d.y;
        const p = corner(this.gx, this.gy);
        this.player.setPosition(p.x, p.y);
        const o = corner(ox, oy);
        return Math.hypot(p.x - o.x, p.y - o.y);
    }
}
