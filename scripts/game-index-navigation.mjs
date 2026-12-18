import { renderSiteTrail, gameNames } from '../docs/assets/site-navigation.js';

export { gameNames };

export function gameIndexTrail(game, label, { tournament = false } = {}) {
  const pathname = game ? `/${game}/${tournament ? 'official-games/event/' : ''}` : '/';
  return renderSiteTrail(pathname, label);
}
