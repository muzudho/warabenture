import { dotnet } from './_framework/dotnet.js?v=kifuwarabe-1';

const runtime = dotnet.create().then(async ({ getAssemblyExports, getConfig }) => {
  const exports = await getAssemblyExports(getConfig().mainAssemblyName);
  return exports.KifuwarabeReversiPractice.PracticeApi;
});

self.addEventListener('message', async ({ data }) => {
  const { id, command, args = [] } = data;
  try {
    const engine = await runtime;
    const method = { start: engine.Start, play: engine.Play, think: engine.Think, resign: engine.Resign }[command];
    if (!method) throw new Error('対局コマンドが不明です。');
    self.postMessage({ id, state: JSON.parse(method(...args)) });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
