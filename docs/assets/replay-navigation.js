// Legacy article boards share the release's replay navigation implementation.
export * from './vendor/kifuwarabe-studio-0.6.0/shared/replay-navigation.js';
import { addReplayNavigation as mountNavigation } from './vendor/kifuwarabe-studio-0.6.0/shared/replay-navigation.js';

export function addReplayNavigation(input, previous, next, keyframes, options = {}) {
  const segments = options.segments ?? keyframes.map(step => ({ start: step, end: step, label: options.labelFor?.(step) ?? '' }));
  options.track?.replaceChildren();
  return mountNavigation(input, previous, next, segments.map(segment => segment.start), { ...options, segments });
}
