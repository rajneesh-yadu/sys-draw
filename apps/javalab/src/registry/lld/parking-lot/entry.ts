import { defineLldProblem, javaFilesUnder } from '../../kit';

/**
 * Design a parking lot (J15): the complete LLD problem. Folders under `files/`:
 * `starter` (the test-facing API with TODOs), `visible` (copied onto the board), `hidden` and
 * `concurrency` (sent only when scoring), `followups/<id>` (tests a follow-up adds) and
 * `reference/<name>/base` + `reference/<name>/followups/<id>` (two reference solutions and what
 * each follow-up changes in them). Every reference passes all tests at every stage
 * (`problems.runner.test.ts`).
 */
const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const parkingLot = defineLldProblem({
  id: 'lld.parking-lot',
  title: 'Design a parking lot',
  level: 2,
  tags: ['strategy', 'factory', 'observer', 'state', 'concurrency'],
  requirements: {
    functional: [
      'The lot has one or more floors; each floor has parking spots of different sizes.',
      'Vehicles (bike, car, truck) park in a spot that fits them; the driver gets a ticket.',
      'On exit the driver hands in the ticket, pays a fee based on time parked, and the spot is freed.',
      'Pricing can differ (hourly, flat, weekend) and new pricing rules can be added.',
      'Display boards show the number of free spots per floor and type.',
    ],
    nonFunctional: [
      'Several entry and exit gates work at the same time: two vehicles never get the same spot.',
      'New vehicle types, spot types and pricing rules are added with new classes, not by editing existing ones.',
    ],
    outOfScope: [
      'Real payment processing (a Payment interface is enough).',
      'Persistence, UI and networking.',
      'Reservations in advance.',
    ],
  },
  clarifyingQuestions: [
    {
      q: 'How many floors, and how many spots per floor?',
      defaultAnswer: 'Set when the lot is built: a number of floors, the same spots on each',
    },
    {
      q: 'Which vehicle types must be supported?',
      defaultAnswer: 'Bike, car and truck',
      options: ['Bike, car and truck', 'Cars only', 'Bike, car, truck and bus'],
    },
    {
      q: 'Which spot sizes exist, and can a smaller vehicle use a bigger spot?',
      defaultAnswer:
        'Small, medium, large; a bigger spot only when no spot of its own size is free on any floor',
      options: [
        'Small, medium, large; a bigger spot only when no spot of its own size is free on any floor',
        'Small, medium, large; each vehicle only in its own size',
        'One size fits all',
      ],
    },
    {
      q: 'Which spot does a vehicle get?',
      defaultAnswer: 'The lowest floor with a free spot (floors count from 0)',
      options: ['The lowest floor with a free spot (floors count from 0)', 'Any free spot'],
    },
    {
      q: 'How is the fee calculated?',
      defaultAnswer: 'Per started hour, at least one: bike 10, car 20, truck 40',
      options: [
        'Per started hour, at least one: bike 10, car 20, truck 40',
        'Per minute',
        'A flat fee per visit',
      ],
    },
    {
      q: 'What if a vehicle that is already parked arrives again, or a ticket is used twice?',
      defaultAnswer: 'Refuse both with an exception',
      options: ['Refuse both with an exception', 'Ignore it'],
    },
    { q: 'How many entry and exit gates?', defaultAnswer: 'Several, working at the same time' },
    { q: 'Which payment methods?', defaultAnswer: 'Out of scope: the receipt shows the amount' },
    {
      q: 'Are there EV charging spots or monthly passes?',
      defaultAnswer: 'Not at first (follow-ups add them)',
      options: ['Not at first (follow-ups add them)', 'Yes, from the start'],
    },
  ],
  actors: ['Driver', 'Gate (entry/exit)', 'Attendant', 'Admin', 'Display board'],
  useCases: [
    'Park a vehicle and get a ticket',
    'Unpark with the ticket and pay',
    'Show free spots per floor and size',
    'Add a floor or spots',
    'Change pricing',
  ],
  steps: [
    {
      id: 'clarify',
      title: 'Clarify requirements',
      instructions:
        'Before any code, agree on the rules with the interviewer. Check each answer and change any you would ask differently. The tests check the default answers, which are also written at the top of ParkingLot.java.',
      hints: [
        'Interviewers expect questions about scale (floors, spots), vehicle types, which spot a vehicle gets, pricing and concurrency.',
        'Writing the answers down is part of the score: confirm them before you change the code.',
      ],
      check: { kind: 'clarified' },
    },
    {
      id: 'actors',
      title: 'Actors and use cases',
      instructions:
        'Who uses the system, and for what? List the actors and at least three use cases. They become your public methods.',
      hints: [
        'Drivers park and unpark; gates do it on their behalf; an admin changes floors and prices.',
        'Each use case should start with a verb: "Park a vehicle", "Unpark and pay".',
      ],
      check: { kind: 'use-cases', min: 3 },
    },
    {
      id: 'entities',
      title: 'Find the entities',
      instructions:
        'The nouns in the requirements are candidate classes. Click a highlighted noun to create its class. You need at least a Floor and a ParkingSpot besides the starter classes.',
      hints: [
        'Not every noun is a class: "fee" can be a method result, "size" an enum (SpotSize is given).',
        'ParkingLot, Floor, ParkingSpot, Ticket and Vehicle are the core five.',
      ],
      check: {
        kind: 'types-exist',
        types: ['ParkingLot', 'Floor', 'ParkingSpot', 'Ticket', 'Vehicle'],
      },
    },
    {
      id: 'relationships',
      title: 'Relationships',
      instructions:
        'Connect the classes: the lot has floors, a floor has spots, cars, bikes and trucks are vehicles. Draw the lines in the diagram (the code follows) or write the fields.',
      hints: [
        'Composition (filled diamond) means the whole creates and owns the part: a floor makes its spots and they die with it. Aggregation (hollow diamond) means the part is handed in and can live on its own.',
        "Create the floors inside ParkingLot's constructor and the spots inside Floor's: `floors.add(new Floor(...))` in a private List field.",
      ],
      check: {
        kind: 'relations-exist',
        relations: [
          { from: 'ParkingLot', to: 'Floor', kind: 'composition' },
          { from: 'Floor', to: 'ParkingSpot', kind: 'composition' },
          { from: 'Car', to: 'Vehicle', kind: 'inheritance' },
        ],
      },
    },
    {
      id: 'behaviour',
      title: 'Behaviour and APIs',
      instructions:
        'Give each class its responsibilities. ParkingLot keeps park and unpark; a spot knows whether a vehicle fits. Keep pricing out of ParkingSpot.',
      hints: [
        '`boolean canFit(Vehicle v)` belongs to ParkingSpot: it compares sizes.',
        'Who should compute the fee? Not the spot and not the ticket: something that can change on its own.',
      ],
      check: {
        kind: 'methods-exist',
        methods: [
          { type: 'ParkingLot', name: 'park' },
          { type: 'ParkingLot', name: 'unpark' },
          { type: 'ParkingSpot', name: 'canFit' },
        ],
      },
    },
    {
      id: 'patterns',
      title: 'Apply patterns',
      instructions:
        'Pricing will change (hourly, flat, weekend, passes): put it behind a FeeStrategy interface with at least two implementations and give it to the lot. Show the pattern overlay to see the roles.',
      hints: [
        'Strategy: `interface FeeStrategy { long fee(Vehicle v, Duration parked); }`, an HourlyFee and a FlatFee, and a ParkingLot field of type FeeStrategy that it calls in unpark.',
        'Should ParkingLot be a Singleton? Usually not: tests need many lots, and dependency injection gives you one per app anyway.',
        'An Observer (SpotListener + DisplayBoard) keeps display boards in step without the lot knowing about screens.',
      ],
      check: { kind: 'pattern-used', pattern: 'pattern.strategy' },
    },
    {
      id: 'implement',
      title: 'Implement and run',
      instructions:
        'Fill in the methods and run the visible tests (Test, or Run problem tests below). Trace a failing test to see which object held the wrong state.',
      hints: [
        "Find a spot: for each size from the vehicle's own upward, for each floor from 0, take the first free spot of exactly that size.",
        'Started hours: `max(1, ceil(seconds / 3600))`.',
      ],
      check: { kind: 'tests-pass', tests: 'visible' },
    },
    {
      id: 'concurrency',
      title: 'Concurrency',
      instructions:
        'The hidden tests park 100 cars from 8 threads at once, 40 times over. Without synchronisation two cars get the same spot. Fix it, then compare a lot-wide lock with an atomic claim per spot.',
      hints: [
        'Simplest fix: make park and unpark `synchronized`, so finding and taking a spot is one step.',
        'Finer: an `AtomicReference<Vehicle>` per spot and `compareAndSet(null, v)`; a gate that loses the race moves on to the next spot.',
        'Trace the concurrency test (Threads tab) to see two threads reach the same free spot.',
      ],
      check: { kind: 'tests-pass', tests: 'all' },
    },
    {
      id: 'extend',
      title: 'Extend',
      instructions:
        'Start the follow-ups one at a time. Each adds its tests to the board. A good design adds new classes and touches few existing files: the rubric counts them.',
      hints: [
        'New vehicle type: if the rates live in one place, a Van is one new class plus one line.',
        'Monthly passes: a decorator around your FeeStrategy keeps ParkingLot almost unchanged.',
      ],
      check: { kind: 'follow-ups', min: 1 },
    },
  ],
  starter: files('starter'),
  tests: { visible: files('visible'), hidden: files('hidden'), concurrency: files('concurrency') },
  rubric: [
    { id: 'functional', weight: 40, check: 'tests:hidden' },
    { id: 'concurrency', weight: 15, check: 'tests:concurrency' },
    { id: 'new-vehicle-type', weight: 15, check: 'followup-files:2:new-vehicle' },
    { id: 'no-error-findings', weight: 15, check: 'rules:no-errors' },
    { id: 'strategy-pricing', weight: 10, check: 'pattern:strategy' },
    { id: 'clarified', weight: 5, check: 'clarified' },
  ],
  followUps: [
    {
      id: 'new-vehicle',
      title: 'Add a van',
      prompt:
        'A new vehicle type: a Van (`new Van("plate")`, a Vehicle) fits a MEDIUM spot and pays 30 per started hour. Everything else stays the same. Try to change at most two existing files.',
      tests: files('followups/new-vehicle'),
    },
    {
      id: 'monthly-pass',
      title: 'Monthly passes',
      prompt:
        'Regulars can buy a monthly pass: `lot.addMonthlyPass(String plate)`. A vehicle whose plate has a pass at exit time pays 0. A pass does not reserve a spot.',
      tests: files('followups/monthly-pass'),
    },
    {
      id: 'ev-charging',
      title: 'EV charging spots',
      prompt:
        '`lot.addChargingSpots(int floor, int count)` adds MEDIUM charging spots to a floor and `lot.freeChargingSpots()` counts the free ones. An ElectricCar (MEDIUM, 20 per hour) takes a free charging spot first (lowest floor), else a normal spot like a car, and pays 15 more per started hour when it charged. Other vehicles never use charging spots, and freeSpots(...) counts only normal spots.',
      tests: files('followups/ev-charging'),
    },
  ],
  referenceSolutions: [
    {
      name: 'Rate card + lot-wide lock',
      files: files('reference/rate-card/base'),
      notes:
        'Pricing is a FeeStrategy (HourlyFee over a RateCard, FlatFee), display boards are SpotListeners (Observer), floors compose spots. park and unpark are synchronized on the lot: finding and taking a spot is one atomic step, easy to reason about, but every gate waits for every other gate. Rates per vehicle live in one RateCard, so a new vehicle type is a new class plus one line there. Trade-off: the RateCard still names every vehicle class.',
      followUps: [
        {
          id: 'new-vehicle',
          files: files('reference/rate-card/followups/new-vehicle'),
          notes: 'New Van class; RateCard gets one entry (1 existing file changed).',
        },
        {
          id: 'monthly-pass',
          files: files('reference/rate-card/followups/monthly-pass'),
          notes:
            'MonthlyPasses + PassAwareFee, a decorator around any FeeStrategy; ParkingLot wraps its strategy and gains addMonthlyPass (1 existing file changed).',
        },
        {
          id: 'ev-charging',
          files: files('reference/rate-card/followups/ev-charging'),
          notes:
            'Charging is a property of a spot; Floor filters normal vs charging spots; a Chargeable marker lets the lot try charging spots first; the surcharge is added at exit. Touches ParkingSpot, Floor, ParkingLot and RateCard: charging cuts across spot choice and pricing, which is normal for a cross-cutting feature. The review now warns that ParkingLot depends on many classes: the next refactor would move pricing (strategy, passes, charging surcharge) into a class of its own.',
        },
      ],
    },
    {
      name: 'Atomic spot claim + rates on vehicles',
      files: files('reference/atomic-claim/base'),
      notes:
        'No lot-wide lock: each ParkingSpot holds an AtomicReference and is claimed with compareAndSet; a SpotFinder strategy walks the floors and simply moves on when it loses a race; tickets and parked plates live in ConcurrentHashMaps (putIfAbsent refuses a second park). Gates only contend for the very same spot. Each vehicle class knows its hourly rate, so a van touches no existing file. Trade-offs: pricing now lives in the domain classes (a weekend or per-lot price means another strategy anyway, see WeekendFee), and lock-free code is harder to review than one synchronized method.',
      followUps: [
        {
          id: 'new-vehicle',
          files: files('reference/atomic-claim/followups/new-vehicle'),
          notes: 'New Van class with its rate; no existing file changed.',
        },
        {
          id: 'monthly-pass',
          files: files('reference/atomic-claim/followups/monthly-pass'),
          notes:
            'PassHolderFree decorator; ParkingLot wraps its FeeStrategy (1 existing file changed).',
        },
        {
          id: 'ev-charging',
          files: files('reference/atomic-claim/followups/ev-charging'),
          notes:
            'Chargeable interface carries the charging rate; spots get a charging flag; the finder tries charging spots first for chargeable vehicles; floors switch to a CopyOnWriteArrayList because spots can now be added while gates iterate.',
        },
      ],
    },
  ],
});
