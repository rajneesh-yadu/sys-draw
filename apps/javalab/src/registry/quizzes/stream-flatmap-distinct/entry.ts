import { defineQuiz, javaFiles } from '../../kit';

export const streamFlatmapDistinct = defineQuiz({
  id: 'quiz.stream-flatmap-distinct',
  kind: 'predict-output',
  topic: 'modern',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['[java,jvm,jvm,gc]', '[java,jvm,gc]', '[gc,java,jvm]', '[[java, jvm], [jvm, gc], []]'],
  answer: '[gc,java,jvm]',
  explanation:
    'flatMap turns the stream of lists into one stream of strings; distinct removes the second jvm; joining takes a delimiter, prefix and suffix.',
  trace: 'trace.json',
});
