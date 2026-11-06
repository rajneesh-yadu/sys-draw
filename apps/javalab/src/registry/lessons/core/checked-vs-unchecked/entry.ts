import { defineLesson, javaFiles } from '../../../kit';

export const checkedVsUnchecked = defineLesson({
  id: 'lesson.core.checked-vs-unchecked',
  title: 'Checked vs unchecked exceptions',
  track: 'core',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 0,
      text: 'Checked exceptions (Exception but not RuntimeException) must be caught or declared with `throws`. Unchecked ones (RuntimeException and its subclasses) need neither.',
    },
    { step: 8, text: 'pay(30): both checks pass.' },
    { step: 14, text: 'The balance is now 20.' },
    {
      step: 18,
      text: 'pay(40) asks for more than the balance. That is a normal business situation the caller can recover from, so Wallet signals it with a checked exception the compiler forces callers to handle.',
    },
    {
      step: 25,
      text: 'throw: pay stops here, before `balance -= amount`, and the JVM looks up the stack for a matching catch.',
    },
    {
      step: 26,
      text: 'Caught in main. The exception object carries `shortBy`, the detail the caller needs.',
    },
    {
      step: 29,
      text: "This try only catches IllegalArgumentException, but pay still declares the checked exception. The compiler can't know -5 is safe, so main must catch it or declare it: that's why main says `throws InsufficientFundsException`.",
    },
    {
      step: 32,
      text: 'A negative amount is a bug in the caller, so it is an unchecked IllegalArgumentException. pay does not need to declare it.',
    },
    {
      step: 36,
      text: 'The balance is still 20: neither failed call changed state, because the checks run before the update.',
    },
  ],
  predict: [
    {
      id: 'quiz.checked-vs-unchecked-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'short by 20\nbug: amount must be positive\nbalance 20',
        'short by 20\nbug: amount must be positive\nbalance -20',
        'short by 10\nbug: amount must be positive\nbalance 20',
        'short by 20\nbalance 20',
      ],
      answer: 'short by 20\nbug: amount must be positive\nbalance 20',
      explanation:
        'pay(30) leaves 20; pay(40) is 20 short and throws before changing the balance; pay(-5) throws IllegalArgumentException.',
    },
    {
      id: 'quiz.checked-vs-unchecked-02',
      kind: 'spot-the-bug',
      prompt: 'This version of main does not compile. Which line is the problem?',
      files: [
        {
          path: 'checked/Main.java',
          content:
            'package checked;\n\npublic class Main {\n    public static void main(String[] args) {\n        Wallet wallet = new Wallet(50);\n        try {\n            wallet.pay(30);\n            wallet.pay(40);\n        } catch (InsufficientFundsException e) {\n            System.out.println("short by " + e.shortBy);\n        }\n        try {\n            wallet.pay(-5);\n        } catch (IllegalArgumentException e) {\n            System.out.println("bug: " + e.getMessage());\n        }\n        System.out.println("balance " + wallet.balance);\n    }\n}\n',
        },
      ],
      options: [
        'wallet.pay(30);',
        'wallet.pay(40);',
        'wallet.pay(-5);',
        'System.out.println("balance " + wallet.balance);',
      ],
      answer: 'wallet.pay(-5);',
      explanation:
        'pay declares `throws InsufficientFundsException`, and this call is only inside a catch for IllegalArgumentException: "unreported exception InsufficientFundsException; must be caught or declared to be thrown".',
    },
  ],
  interviewQs: [
    'When would you design a checked exception and when an unchecked one? Why do many modern libraries (and Spring) prefer unchecked?',
    'Error vs Exception: should you ever catch OutOfMemoryError or StackOverflowError?',
    'Can an overriding method throw a broader checked exception than the method it overrides? Why not?',
  ],
});
