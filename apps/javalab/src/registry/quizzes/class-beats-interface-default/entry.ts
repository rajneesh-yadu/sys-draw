import { defineQuiz, javaFiles } from '../../kit';

export const classBeatsInterfaceDefault = defineQuiz({
  id: 'quiz.class-beats-interface-default',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['classinterface', 'class', 'interface', 'It does not compile: the methods conflict'],
  answer: 'class',
  explanation:
    'Rule one of default-method resolution: a method from a class (here inherited from Base) always wins over an interface default.',
  trace: 'trace.json',
});
