import { updateCreationHistory } from './creation-history.mjs';
const result = await updateCreationHistory();
console.log(`Creation history: ${result.added} new pages, ${result.recent} recent headlines.`);
