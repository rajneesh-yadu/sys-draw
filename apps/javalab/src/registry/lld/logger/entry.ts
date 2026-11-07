import { defineLldProblem, javaFilesUnder } from '../../kit';

/**
 * Design a logging framework (J19): levels inherited along dotted names, several outputs with
 * their own minimum level and format, thread-safe. Same folder layout as the parking lot.
 */
const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const logger = defineLldProblem({
  id: 'lld.logger',
  title: 'Design a logging framework',
  level: 2,
  tags: ['strategy', 'chain-of-responsibility', 'singleton', 'decorator', 'concurrency'],
  requirements: {
    functional: [
      'Code gets a named logger ("com.shop.orders") and logs messages at DEBUG, INFO, WARN or ERROR, with {} placeholders for arguments.',
      'Each logger name can have a level; names without one inherit it from their parent ("com.shop"), up to the root.',
      'Records go to one or more outputs (sinks: console, file...), each with its own minimum level and format (plain text, JSON).',
      'Levels can be changed while the program runs.',
    ],
    nonFunctional: [
      'Many threads log at the same time: no line is lost or mixed with another, and outputs need not be thread-safe themselves.',
      'New formats and new kinds of outputs are added as new classes.',
      'Logging below the level costs almost nothing.',
    ],
    outOfScope: [
      'Configuration files and log rotation.',
      'Stack traces and MDC (per-request context).',
      'Real files and sockets: a Sink receives the finished lines.',
    ],
  },
  clarifyingQuestions: [
    {
      q: 'How do logger names relate?',
      defaultAnswer: 'Dotted names form a tree: com.shop is the parent of com.shop.orders',
      options: [
        'Dotted names form a tree: com.shop is the parent of com.shop.orders',
        'Every name is independent',
      ],
    },
    {
      q: "What is a logger's level if none is set for its name?",
      defaultAnswer: "The nearest parent's level, else the root's (INFO)",
      options: ["The nearest parent's level, else the root's (INFO)", 'Always INFO'],
    },
    {
      q: 'Which formats are needed?',
      defaultAnswer: 'Plain text and JSON, chosen per output',
      options: ['Plain text and JSON, chosen per output', 'Plain text only'],
    },
    {
      q: 'Can an output have its own minimum level?',
      defaultAnswer: 'Yes, e.g. the console gets INFO and above, an error file only ERROR',
      options: ['Yes, e.g. the console gets INFO and above, an error file only ERROR', 'No'],
    },
    {
      q: 'How are {} placeholders filled?',
      defaultAnswer:
        'With the arguments in order; a {} without an argument stays, extra arguments are ignored',
    },
    {
      q: 'Is the framework used from several threads?',
      defaultAnswer: 'Yes: no lost lines, an output is never written by two threads at once',
      options: ['Yes: no lost lines, an output is never written by two threads at once', 'No'],
    },
    {
      q: 'Should LoggerFactory be a Singleton?',
      defaultAnswer: 'No: the tests create several; an app can keep one and inject it',
      options: ['No: the tests create several; an app can keep one and inject it', 'Yes'],
    },
    {
      q: 'Asynchronous logging?',
      defaultAnswer: 'Not at first (a follow-up adds it)',
      options: ['Not at first (a follow-up adds it)', 'Yes, from the start'],
    },
  ],
  actors: ['Application code', 'Operator (changes levels)', 'Output (console, file)'],
  useCases: [
    'Get a logger by name',
    'Log a message at a level',
    'Set the level for a name',
    'Add an output with its own level and format',
  ],
  steps: [
    {
      id: 'clarify',
      title: 'Clarify requirements',
      instructions:
        'Agree on the level rules, the formats and threading before any code. The tests check the default answers, which are also written at the top of LoggerFactory.java.',
      hints: [
        'Ask how names relate (is com.shop the parent of com.shopping? no) and what happens when a level changes at runtime.',
      ],
      check: { kind: 'clarified' },
    },
    {
      id: 'actors',
      title: 'Actors and use cases',
      instructions: 'List who uses the framework and for what: at least three use cases.',
      hints: [
        'Application code logs; an operator turns levels up and down; outputs receive lines.',
      ],
      check: { kind: 'use-cases', min: 3 },
    },
    {
      id: 'entities',
      title: 'Find the entities',
      instructions:
        'Besides the given types you need something that pairs one sink with its minimum level and its formatter. Call it Appender.',
      hints: [
        'LoggerFactory (names → loggers, levels, appenders), Logger (one name), Appender (level + formatter + sink), LogRecord (given).',
        'Where do levels live? A Logger only needs to ask "what is my effective level now"; a small Levels class can answer by walking up the dotted name.',
      ],
      check: { kind: 'types-exist', types: ['LoggerFactory', 'Logger', 'Appender'] },
    },
    {
      id: 'relationships',
      title: 'Relationships',
      instructions:
        'An Appender is handed its sink and formatter: give it a field of each type, set from its constructor.',
      hints: [
        'Handed in through the constructor means aggregation (hollow diamond): the sink lives on its own, the appender just uses it.',
      ],
      check: {
        kind: 'relations-exist',
        relations: [
          { from: 'Appender', to: 'Formatter', kind: 'association' },
          { from: 'Appender', to: 'Sink', kind: 'association' },
        ],
      },
    },
    {
      id: 'behaviour',
      title: 'Behaviour and APIs',
      instructions:
        'Logger.info builds a LogRecord when the level allows it and hands it on; each Appender decides with `append(LogRecord)` whether its minimum is reached and writes the formatted line.',
      hints: [
        'Check the level first and build the message only after: logging below the level should cost almost nothing.',
        'Effective level: try the full name, then cut at the last dot, until the root "".',
      ],
      check: {
        kind: 'methods-exist',
        methods: [
          { type: 'LoggerFactory', name: 'getLogger' },
          { type: 'Logger', name: 'info' },
          { type: 'Appender', name: 'append' },
        ],
      },
    },
    {
      id: 'patterns',
      title: 'Apply patterns',
      instructions:
        'The format is a Strategy: the Appender holds a Formatter and calls it, never asking which one it has. Records pass through the appenders like a chain of responsibility. Show the pattern overlay to see the roles.',
      hints: [
        'Strategy: `private final Formatter formatter;` in Appender, set in the constructor, `formatter.format(record)` in append.',
        'Singleton? A static LoggerFactory.getInstance() makes tests share state and hides the dependency; most frameworks keep one factory but let you build your own.',
      ],
      check: { kind: 'pattern-used', pattern: 'pattern.strategy' },
    },
    {
      id: 'implement',
      title: 'Implement and run',
      instructions:
        'Fill in the methods and run the visible tests. Trace a failing test to follow a record from the Logger to the sink.',
      hints: ['JSON: escape backslashes first, then quotes, then newlines.'],
      check: { kind: 'tests-pass', tests: 'visible' },
    },
    {
      id: 'concurrency',
      title: 'Concurrency',
      instructions:
        'The hidden tests log 16,000 lines from 8 threads into sinks that are plain ArrayLists, and ask 8 threads for the same 200 loggers at once. Make both safe.',
      hints: [
        'One logger per name under contention: a ConcurrentHashMap and computeIfAbsent.',
        'Lock per appender around sink.write, not around the whole framework: two threads can still write to two different sinks at once.',
        'The list of appenders is read on every log call and changed almost never: CopyOnWriteArrayList.',
      ],
      check: { kind: 'tests-pass', tests: 'all' },
    },
    {
      id: 'extend',
      title: 'Extend',
      instructions:
        'Start the follow-ups one at a time. With formats behind an interface and sinks as plain interfaces, both should be new classes only.',
      hints: [
        'Asynchronous logging is a Decorator: a Sink that wraps another Sink and writes to it from its own thread.',
      ],
      check: { kind: 'follow-ups', min: 1 },
    },
  ],
  starter: files('starter'),
  tests: { visible: files('visible'), hidden: files('hidden'), concurrency: files('concurrency') },
  rubric: [
    { id: 'functional', weight: 40, check: 'tests:hidden' },
    { id: 'concurrency', weight: 15, check: 'tests:concurrency' },
    { id: 'new-classes-only', weight: 15, check: 'followup-files:1' },
    { id: 'no-error-findings', weight: 15, check: 'rules:no-errors' },
    { id: 'strategy-format', weight: 10, check: 'pattern:strategy' },
    { id: 'clarified', weight: 5, check: 'clarified' },
  ],
  followUps: [
    {
      id: 'key-value',
      title: 'Key=value format',
      prompt:
        'Add `new KeyValueFormatter()`: `time=2026-03-04T09:00:00Z level=WARN logger=com.shop message="Low stock"`, with backslashes and quotes in the message escaped (`\\\\`, `\\"`). It must work as a sink format. Try not to change any existing file.',
      tests: files('followups/key-value'),
    },
    {
      id: 'async-sink',
      title: 'Asynchronous sink',
      prompt:
        '`new AsyncSink(Sink target)` is itself a Sink (and AutoCloseable): write() only queues the line and returns at once; a background thread writes the lines to the target in order. `flush()` blocks until every line queued so far is written; `close()` flushes and stops the thread (no checked exception), after which write() throws IllegalStateException.',
      tests: files('followups/async-sink'),
    },
  ],
  referenceSolutions: [
    {
      name: 'Appenders with a lock each',
      files: files('reference/appenders/base'),
      notes:
        'LoggerFactory owns three small parts: Levels (a ConcurrentHashMap of levels, walked up the dotted name), a Dispatcher (CopyOnWriteArrayList of Appenders) and the loggers (computeIfAbsent). An Appender = minimum level + Formatter (Strategy) + Sink; it formats outside its lock and writes inside it, so a slow sink blocks only threads writing to that sink. Loggers are cheap views that ask Levels each time, so level changes apply at once. Trade-off: every log call walks the name (a cache would need invalidating on setLevel), and a slow sink still slows the threads that log to it (the async follow-up fixes that).',
      followUps: [
        {
          id: 'key-value',
          files: files('reference/appenders/followups/key-value'),
          notes: 'One new Formatter class; nothing else changes.',
        },
        {
          id: 'async-sink',
          files: files('reference/appenders/followups/async-sink'),
          notes:
            'AsyncSink decorates any Sink with a queue and one worker thread; flush puts a latch in the queue and waits for the worker to reach it. Nothing else changes: to the framework it is just another sink.',
        },
      ],
    },
  ],
});
