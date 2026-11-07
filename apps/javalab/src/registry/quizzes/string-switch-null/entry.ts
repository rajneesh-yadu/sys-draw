import { defineQuiz, javaFiles } from '../../kit';

export const stringSwitchNull = defineQuiz({
  id: 'quiz.string-switch-null',
  kind: 'spot-the-bug',
  lesson: 'lesson.core.string-pool',
  prompt: 'This method is called with a user name that may be missing. Which line can blow up?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'if (name.equals("admin")) {',
    'System.out.println(greet("ana"));',
    'return "Welcome back, boss";',
    'return "Hello " + name;',
  ],
  answer: 'if (name.equals("admin")) {',
  explanation:
    'name.equals(...) throws NullPointerException when name is null. Write "admin".equals(name) (or Objects.equals) so a missing name is just "not admin". String concatenation with null is fine: it prints "null".',
  trace: 'trace.json',
});
