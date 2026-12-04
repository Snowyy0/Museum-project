import { Scene } from 'phaser';
import { WINGS } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { EventBus } from '../EventBus';
import { makeCharacters } from '../art/characters';
import { exhibitCanvas } from '../art/exhibits';
import { PROP_STEPS } from '../art/props';
import { makeLobbyBackground, makeRoomBackground } from '../art/backgrounds';
import { CASINO_ART_STEPS } from '../../casino/stage';
import { greyCopy } from '../art/canvas';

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
        if (!this.sys.isActive()) return;
        EventBus.emit('game:boot-progress', 0.1);

        const arts = [...new Set(catalogue.exhibits.map((e) => e.art))];
        this.steps = [
            () => makeCharacters(this),
            ...PROP_STEPS.map((step) => () => step(this)),
            ...arts.map((art) => () => {
                const key = 'art-' + art;
                this.textures.addCanvas(key, exhibitCanvas(art));
                greyCopy(this, key, key + '-grey');
            }),
            () => makeLobbyBackground(this),
            ...WINGS.map((w) => () => makeRoomBackground(this, w)),
            ...CASINO_ART_STEPS.map((step) => () => step(this))
        ];
        this.events.on('update', this.step, this);
    }

    private step (): void
    {
        // Two steps per frame keeps the coffee animation smooth while staying fast.
        for (let i = 0; i < 2 && this.done < this.steps.length; i++)
        {
            try { this.steps[this.done](); }
            catch (error)
            {
                this.events.off('update', this.step, this);
                EventBus.emit('game:boot-error', error);
                this.scene.stop();
                return;
            }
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
