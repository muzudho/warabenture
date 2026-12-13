import { appendShogiHandCount } from './number-glyphs.js';
import { readShogiPieceMode } from './shogi-piece-switch.js';

const games = {
  chess: () => import('./vendor/kifuwarabe-studio-0.2.1/chess/config.js'),
  go: () => import('./vendor/kifuwarabe-studio-0.2.1/go/config.js'),
  renju: () => import('./vendor/kifuwarabe-studio-0.2.1/renju/config.js'),
  shogi: () => import('./vendor/kifuwarabe-studio-0.2.1/shogi/config.js'),
};

export async function studioGameOptions(game) {
  if (!Object.hasOwn(games, game)) throw Error('対応していないゲームです。');
  const { gameOptions } = await games[game]();
  if (game !== 'shogi') return gameOptions;
  return {
    ...gameOptions,
    pieceStyle: {
      ...gameOptions.pieceStyle,
      appendHandCount: appendShogiHandCount,
      initialIcons(url) {
        if (['chess', 'shogi'].includes(url.searchParams.get('piece'))) return gameOptions.pieceStyle.initialIcons(url);
        return readShogiPieceMode() === 'icons';
      },
    },
  };
}
