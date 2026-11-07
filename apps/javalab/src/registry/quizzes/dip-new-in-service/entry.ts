import { defineQuiz, javaFiles } from '../../kit';

export const dipNewInService = defineQuiz({
  id: 'quiz.dip-new-in-service',
  kind: 'spot-the-bug',
  topic: 'oop',
  prompt: 'Which line makes OrderService impossible to unit-test without a real database?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'void place(String order) { repo.save(order); }',
    'private final OrderRepository repo = new PostgresOrderRepository();',
    'new OrderService().place("o-1");',
    'interface OrderRepository { void save(String order); }',
  ],
  answer: 'private final OrderRepository repo = new PostgresOrderRepository();',
  explanation:
    'The high-level service creates its low-level dependency itself (Dependency Inversion). Take an OrderRepository in the constructor, and the test can pass a fake.',
  trace: 'trace.json',
});
