import { defineQuiz, javaFiles } from '../../kit';

export const superCallChain = defineQuiz({
  id: 'quiz.super-call-chain',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'Vehicle(car)\nCar()',
    'Vehicle(unknown)\nVehicle()\nCar()',
    'Vehicle()\nVehicle(car)\nCar()',
    'Car()\nVehicle(car)',
  ],
  answer: 'Vehicle(car)\nCar()',
  explanation:
    'Car() calls super("car") explicitly, so Vehicle(String) runs and the no-arg Vehicle() is never used. Every constructor starts with this(...) or super(...), implicit or not.',
  trace: 'trace.json',
});
