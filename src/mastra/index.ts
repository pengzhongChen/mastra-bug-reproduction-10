import { Mastra } from '@mastra/core';
import { InMemoryStore } from '@mastra/core/storage';
import { parentWorkflow, childWorkflow } from './workflows/nested-approval';

export const mastra = new Mastra({
  workflows: { parent: parentWorkflow, child: childWorkflow },
  storage: new InMemoryStore(),
});
