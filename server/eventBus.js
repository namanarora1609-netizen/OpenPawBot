// One fan-in event bus. Every client folds a single SSE stream,
// exactly like the harness architecture of the original app.
import { EventEmitter } from 'node:events';

const bus = new EventEmitter();
bus.setMaxListeners(0);

export function emitEvent(type, payload = {}) {
  bus.emit('event', { type, ...payload, ts: Date.now() });
}

export function subscribe(listener) {
  bus.on('event', listener);
  return () => bus.off('event', listener);
}
