import { mountStudio } from './vendor/kifuwarabe-studio-0.4.0/shared/studio.js';
import { studioGameOptions } from './studio-game-options.js?v=0.4.0';
import { samples } from './commentary-samples.js';

const game = document.querySelector('[data-commentary-app]').dataset.commentaryApp;
const { format, ...options } = await studioGameOptions(game);
const samplePath = `/play-ground/${game}-commentary/v1/`;
const kifu = {
  go: '/go/game-analysis/20261129-1003-maru-vs-kifuwarabe/maru-vs-kifuwarabe.sgf',
  shogi: '/shogi/game-analysis/20150503-1032-gasho-vs-kifuwarabe/WCSC25_L1_GAS_KFW.csa',
};

await mountStudio({
  ...options,
  format,
  sample: samples[game],
  example: {
    kifu: kifu[game] ?? samplePath + 'example.' + format.toLowerCase(),
    commentary: samplePath + 'example.md',
    teme: game === 'shogi' ? '7' : '4',
  },
});
