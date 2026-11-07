import { defineQuiz, javaFiles } from '../../kit';

export const initOverridableCall = defineQuiz({
  id: 'quiz.init-overridable-call',
  kind: 'predict-output',
  lesson: 'lesson.core.initialization-order',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'widget\nlabel hello',
    'label null\nlabel hello',
    'widget\nwidget',
    'label hello\nlabel hello',
  ],
  answer: 'label null\nlabel hello',
  explanation:
    "Widget's constructor runs before Label's field initialisers, but render() is dispatched to Label: text is still null. Never call overridable methods from a constructor.",
  trace: 'trace.json',
});
