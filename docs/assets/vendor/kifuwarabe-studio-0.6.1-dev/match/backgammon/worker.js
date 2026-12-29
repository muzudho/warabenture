import { dotnet } from './_framework/dotnet.js';
import { characters } from '../lobby.js?v=felt-1';

const runtime = dotnet.create().then(async ({ getAssemblyExports, getConfig }) => {
  const exports = await getAssemblyExports(getConfig().mainAssemblyName);
  return exports.FeltPractice.PracticeApi;
});

self.addEventListener('message', async ({ data }) => {
  const { id, command, args = [] } = data;
  try {
    const engine = await runtime;
    const methods = {
      start(game, key, humanFirst) {
        const opponent = characters[key];
        if (game !== 'backgammon' || !opponent) throw Error('対局条件が不明です。');
        return engine.Start(opponent.id, opponent.name, humanFirst);
      },
      play: engine.Play, think: engine.Think, resign: engine.Resign,
    };
    if (!Object.hasOwn(methods, command)) throw Error('対局コマンドが不明です。');
    self.postMessage({ id, state: JSON.parse(methods[command](...args)) });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
