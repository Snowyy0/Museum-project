import { Scene } from 'phaser';
import { WINGS } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { EventBus } from '../EventBus';
import { makeCharacters } from '../art/characters';
import { makeExhibitArt } from '../art/exhibits';
import { PROP_STEPS } from '../art/props';
import { makeLobbyBackground, makeRoomBackground, makeRouletteBackground } from '../art/backgrounds';
import { setArtUrls } from '../artCache';

/**
 * Generates every texture, one step per frame, and reports real progress to the coffee loader.
 * It does not start a scene: the React shell starts the one matching the URL.
 */
export class Boot extends Scene
{
    private steps: Array<() => void> = [];
    private done = 0;

    constructor ()
    {
        super('Boot');
    }

    async create (): Promise<void>
    {
        EventBus.emit('game:boot-progress', 0.02);
        try { await document.fonts.load('8px "Press Start 2P"'); }
        catch { /* falls back to monospace */ }
        EventBus.emit('game:boot-progress', 0.1);

        const arts = [...new Set(catalogue.exhibits.map((e) => e.art))];
        this.steps = [
            () => makeCharacters(this),
            ...PROP_STEPS.map((step) => () => step(this)),
            ...arts.map((a) => () => makeExhibitArt(this, a)),
            () => makeLobbyBackground(this),
            ...WINGS.map((w) => () => makeRoomBackground(this, w)),
            () => makeRouletteBackground(this),
            () => setArtUrls(arts.map((a) => [a, this.textures.getBase64(`art-${a}`)]))
        ];
        this.events.on('update', this.step, this);
    }

    private step (): void
    {
        // Two steps per frame keeps the coffee animation smooth while staying fast.
        for (let i = 0; i < 2 && this.done < this.steps.length; i++)
        {
            this.steps[this.done]();
            this.done++;
        }
        EventBus.emit('game:boot-progress', 0.1 + 0.9 * (this.done / this.steps.length));
        if (this.done >= this.steps.length)
        {
            this.events.off('update', this.step, this);
            EventBus.emit('game:ready');
            this.scene.stop();
        }
    }
}
