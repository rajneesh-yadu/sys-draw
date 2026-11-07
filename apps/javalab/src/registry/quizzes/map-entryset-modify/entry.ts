import { defineQuiz, javaFiles } from '../../kit';

export const mapEntrysetModify = defineQuiz({
  id: 'quiz.map-entryset-modify',
  kind: 'spot-the-bug',
  lesson: 'lesson.collections.fail-fast-iterators',
  prompt: 'This cleanup throws ConcurrentModificationException. Which line causes it?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'if (stock.get(item) == 0) {',
    'stock.remove(item);',
    'for (String item : stock.keySet()) {',
    'System.out.println(stock);',
  ],
  answer: 'stock.remove(item);',
  explanation:
    "Removing through the map while iterating its key set is a structural change the iterator does not know about. Use stock.values().removeIf(v -> v == 0) or an explicit iterator's remove().",
  trace: 'trace.json',
});
