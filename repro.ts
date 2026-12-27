import { mastra } from './src/mastra';
import { parentWorkflow, calls } from './src/mastra/workflows/nested-approval';

const RUN_ID = process.env.RUN_ID ?? 'nest-1';

const store = (await mastra.getStorage()!.getStore('workflows')) as any;
const parent = () => store.loadWorkflowSnapshot({ workflowName: 'parent', runId: RUN_ID });

await (await parentWorkflow.createRun({ runId: RUN_ID })).start({ inputData: { n: 1 } });

const before = await parent();
const nestedRunId = before?.context?.child?.suspendPayload?.__workflow_meta?.runId;
console.log('parent before  =', before?.status, JSON.stringify(before?.suspendedPaths));

// The tail of the path names a step that does not exist. The parent resolves `child`
// correctly and hands the whole path down; the nested run rejects `zzz` — but by then the
// parent has already claimed its own suspension.
const result = await (await parentWorkflow.createRun({ runId: RUN_ID })).resume({
  step: ['child', 'zzz'],
  resumeData: { who: 'ALICE' },
});

console.log('core version   =', (await import('@mastra/core/package.json', { with: { type: 'json' } })).default.version);
console.log('resume status  =', result.status, '(no error thrown to the caller)');
console.log('calls          =', JSON.stringify(calls), '<- no step ran');

const after = await parent();
console.log('parent after   =', after?.status, JSON.stringify(after?.suspendedPaths));
const childAfter = await store.loadWorkflowSnapshot({ workflowName: 'child', runId: nestedRunId });
console.log('child after    =', childAfter?.status, JSON.stringify(childAfter?.suspendedPaths));

console.log('--- recovery attempts ---');
for (const [tag, arg] of [
  ['correct path', { step: ['child', 'ask'], resumeData: { who: 'BOB' } }],
  ['wrapper only', { step: 'child', resumeData: { who: 'BOB' } }],
  ['by label    ', { label: 'inner-approve', resumeData: { who: 'BOB' } }],
] as const) {
  try {
    const r = await (await parentWorkflow.createRun({ runId: RUN_ID })).resume(arg as any);
    console.log(`  ${tag} -> status=${r.status}`);
  } catch (e: any) {
    console.log(`  ${tag} -> THREW ${(e?.message ?? String(e)).split('\n')[0]}`);
  }
}

const end = await parent();
console.log('parent final   =', end?.status, JSON.stringify(end?.suspendedPaths));
console.log('child final    =', (await store.loadWorkflowSnapshot({ workflowName: 'child', runId: nestedRunId }))?.status);

process.exit(0);
