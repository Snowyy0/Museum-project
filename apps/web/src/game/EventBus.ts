import { Events } from 'phaser';

// Used to emit events between React components and Phaser scenes.
// game:*  → emitted by Phaser for React.   react:* → emitted by React for Phaser.
export const EventBus = new Events.EventEmitter();
