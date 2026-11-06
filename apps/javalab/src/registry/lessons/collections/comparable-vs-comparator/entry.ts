import { defineLesson, javaFiles } from '../../../kit';

export const comparableVsComparator = defineLesson({
  id: 'lesson.collections.comparable-vs-comparator',
  title: 'Comparable vs Comparator',
  track: 'collections',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 28,
      text: 'Three employees in insertion order: Asha (id 3), Ravi (id 1), Meera (id 2). Employee implements `Comparable`: its natural order is by id.',
    },
    {
      step: 30,
      text: '`Collections.sort` asks the elements themselves: it calls `compareTo` on pairs of employees. A negative result means "this one first".',
    },
    {
      step: 77,
      text: 'Sorted by natural order (id 1, 2, 3): Ravi, Meera, Asha. A class can have only one natural order.',
    },
    {
      step: 78,
      text: 'A Comparator is an order defined outside the class. `comparingInt(Employee::salary)` is a lambda object on the heap that extracts a key.',
    },
    {
      step: 79,
      text: 'The sort calls the comparator, which calls `salary()` on both employees. `reversed()` flips the result, `thenComparing(name)` breaks ties.',
    },
    {
      step: 85,
      text: 'Ravi and Meera both earn 90, so the tie-breaker compares names.',
    },
    {
      step: 125,
      text: 'Highest salary first, ties by name: Asha, Meera, Ravi. Same objects, a different order, and Employee did not change.',
    },
  ],
  predict: [
    {
      id: 'quiz.comparable-vs-comparator-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'Ravi Meera Asha\nAsha Meera Ravi',
        'Asha Ravi Meera\nAsha Meera Ravi',
        'Ravi Meera Asha\nAsha Ravi Meera',
        'Asha Meera Ravi\nRavi Meera Asha',
      ],
      answer: 'Ravi Meera Asha\nAsha Meera Ravi',
      explanation:
        'Natural order is by id (Ravi 1, Meera 2, Asha 3). The comparator sorts by salary descending, then by name, so Meera comes before Ravi.',
    },
    {
      id: 'quiz.comparable-vs-comparator-02',
      kind: 'spot-the-bug',
      prompt:
        'A colleague writes `compareTo` as `return this.salary - other.salary;`. What can go wrong?',
      options: [
        'Nothing, it is the idiomatic form',
        'Integer overflow for large or negative values gives the wrong sign',
        'It sorts in descending order',
        'It throws for equal salaries',
      ],
      answer: 'Integer overflow for large or negative values gives the wrong sign',
      explanation:
        'Subtracting ints can overflow (e.g. Integer.MAX_VALUE - (-1)). Use Integer.compare or Comparator.comparingInt.',
    },
  ],
  interviewQs: [
    'Comparable vs Comparator: when do you use each, and can a class have both?',
    'What does "consistent with equals" mean for compareTo, and which collections care?',
    'Sort employees by department, then salary descending, then name, in one statement.',
  ],
});
