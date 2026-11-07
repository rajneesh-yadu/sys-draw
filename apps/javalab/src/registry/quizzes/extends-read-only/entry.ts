import { defineQuiz, javaFiles } from '../../kit';

export const extendsReadOnly = defineQuiz({
  id: 'quiz.extends-read-only',
  kind: 'spot-the-bug',
  lesson: 'lesson.collections.wildcards-pecs',
  prompt: 'Which line does not compile?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'static double sum(List<? extends Number> nums) {',
    'System.out.println(sum(new ArrayList<>(List.of(1, 2))));',
    'nums.add(0);',
    'for (Number n : nums) total += n.doubleValue();',
  ],
  answer: 'nums.add(0);',
  explanation:
    'List<? extends Number> could be a List<Double>, so the compiler cannot let you add an Integer (only null). You can read Numbers from it, not write.',
});
