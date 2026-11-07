import { defineQuiz } from '../../kit';

export const staticMutableLeak = defineQuiz({
  id: 'quiz.static-mutable-leak',
  kind: 'mcq',
  lesson: 'lesson.core.static-vs-instance',
  prompt: 'Why is a `static List<Order>` cache that only ever grows a common memory leak?',
  options: [
    'Static fields are stored on the stack',
    'Static lists are copied for every thread',
    'The garbage collector never runs on lists',
    'Static fields are GC roots, so everything they reach stays alive until the class is unloaded',
  ],
  answer:
    'Static fields are GC roots, so everything they reach stays alive until the class is unloaded',
  explanation:
    "A class's static fields are reachable as long as the class is loaded (for application classes: as long as the app runs). Bound such caches, or use a proper cache with eviction.",
});
