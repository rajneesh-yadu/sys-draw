import { defineQuiz, javaFiles } from '../../kit';

export const catchOrderError = defineQuiz({
  id: 'quiz.catch-order-error',
  kind: 'spot-the-bug',
  lesson: 'lesson.core.checked-vs-unchecked',
  prompt: 'Which line stops this from compiling?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'new FileReader("missing.txt").close();',
    'import java.io.FileReader;',
    '} catch (IOException e) {',
    '} catch (FileNotFoundException e) {',
  ],
  answer: '} catch (FileNotFoundException e) {',
  explanation:
    'FileNotFoundException is a subclass of IOException, so the earlier catch already handles it: the second catch is unreachable, which is a compile error. Catch the narrow type first.',
});
