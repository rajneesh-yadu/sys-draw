import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const bankDeadlock = defineDebugItem({
  id: 'debug.bank-deadlock',
  title: 'Transfers freeze the bank',
  level: 3,
  bug: 'deadlock',
  topic: 'concurrency',
  symptom:
    'Under load the payment service stops answering. A thread dump shows two threads BLOCKED forever: "pay-1" holds the lock on account 1 and waits for account 2, while "pay-2" holds account 2 and waits for account 1.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'Draw who holds which lock: what happens when A→B and B→A start at the same moment?',
    'If every thread took the two locks in the same global order, could a cycle form?',
  ],
  explanation:
    'transfer(from, to) locks `from` and then `to`. Two opposite transfers take the same two locks in opposite orders, so each can end up holding one and waiting for the other: a cycle in the wait-for graph, a deadlock. Acquire the locks in one global order (here by account id), so a cycle cannot form; the Threads view shows the cycle in red on the buggy version.',
  solution: files('solution'),
  related: [],
});
