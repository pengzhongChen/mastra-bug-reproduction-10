import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';

/** Every step invocation, in call order. */
export const calls: string[] = [];

/** The step that suspends inside the nested workflow. */
const innerAsk = createStep({
  id: 'ask',
  inputSchema: z.any(),
  outputSchema: z.any(),
  suspendSchema: z.object({ q: z.string() }),
  resumeSchema: z.object({ who: z.string() }),
  execute: async ({ resumeData, suspend }) => {
    if (!resumeData) {
      calls.push('ask:suspend');
      await suspend({ q: 'inner' }, { resumeLabel: 'inner-approve' });
      return { who: 'none' };
    }
    calls.push(`ask<-${resumeData.who}`);
    return { who: resumeData.who };
  },
});

/** The nested workflow, run as a step of the parent. */
export const childWorkflow = createWorkflow({
  id: 'child',
  inputSchema: z.any(),
  outputSchema: z.any(),
})
  .then(innerAsk)
  .commit();

export const parentWorkflow = createWorkflow({
  id: 'parent',
  inputSchema: z.object({ n: z.number() }),
  outputSchema: z.any(),
})
  .then(childWorkflow)
  .commit();
