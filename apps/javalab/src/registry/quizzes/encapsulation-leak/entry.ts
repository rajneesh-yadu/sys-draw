import { defineQuiz, javaFiles } from '../../kit';

export const encapsulationLeak = defineQuiz({
  id: 'quiz.encapsulation-leak',
  kind: 'spot-the-bug',
  topic: 'oop',
  prompt: 'Team is meant to cap its members at 3. How does main get 4 members in?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'getMembers returns the internal list, so callers can bypass join',
    'join should be synchronized',
    'members should not be final',
    'ArrayList ignores its size limit',
  ],
  answer: 'getMembers returns the internal list, so callers can bypass join',
  explanation:
    'A private field is not encapsulated if a getter hands out the mutable object. Return List.copyOf(members) or Collections.unmodifiableList(members).',
  trace: 'trace.json',
});
