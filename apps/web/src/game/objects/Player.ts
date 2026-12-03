import type { Scene, GameObjects } from 'phaser';
import type { PlayerDir } from '../art/characters';

/** The visitor sprite: direction, walk cycle and idle breathing. */
export class Player
{
    readonly sprite: GameObjects.Sprite;
    private shadow: GameObjects.Ellipse;
    private dir: PlayerDir = 'up';
    private moving = false;

    constructor (scene: Scene, x: number, y: number)
    {
        this.shadow = scene.add.ellipse(x, y, 12, 4, 0x000000, 0.35);
        this.sprite = scene.add.sprite(x, y, 'player', 'up-idle-0').setOrigin(0.5, 1);
        this.sprite.play('player-up-idle');
    }

    setPosition (x: number, y: number): void
    {
        this.sprite.setPosition(Math.round(x), Math.round(y));
        this.shadow.setPosition(Math.round(x), Math.round(y));
        this.sprite.setDepth(y + 0.5);
        this.shadow.setDepth(y + 0.4);
    }

    /** Update facing and animation from a screen-space direction. */
    face (sx: number, sy: number): void
    {
        const moving = sx !== 0 || sy !== 0;
        let dir = this.dir;
        if (moving)
        {
            if (Math.abs(sx) > Math.abs(sy) * 1.2) dir = 'side';
            else dir = sy < 0 ? 'up' : 'down';
            if (sx !== 0) this.sprite.setFlipX(sx < 0 && dir === 'side');
            if (dir !== 'side') this.sprite.setFlipX(false);
        }
        if (dir !== this.dir || moving !== this.moving)
        {
            this.dir = dir;
            this.moving = moving;
            this.sprite.play(`player-${dir}-${moving ? 'walk' : 'idle'}`, true);
        }
    }

    setSpeedFactor (factor: number): void
    {
        this.sprite.anims.timeScale = factor;
    }

    get x (): number { return this.sprite.x; }
    get y (): number { return this.sprite.y; }
}
