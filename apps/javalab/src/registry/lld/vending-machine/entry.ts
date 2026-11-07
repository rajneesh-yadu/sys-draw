import { defineLldProblem, javaFilesUnder } from '../../kit';

/**
 * Design a vending machine (J19): the State pattern problem. Same folder layout as the parking
 * lot (see its entry.ts). No concurrency tests: one machine serves one customer at a time.
 */
const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const vendingMachine = defineLldProblem({
  id: 'lld.vending-machine',
  title: 'Design a vending machine',
  level: 2,
  tags: ['state', 'strategy'],
  requirements: {
    functional: [
      'The machine holds products in slots (A1, B2...), each with a price and a number of items.',
      'A customer selects a product, inserts coins (1, 2, 5, 10) and gets the product once the price is covered, plus change.',
      'The customer can cancel and gets the inserted coins back.',
      'Change comes out of the coins in the machine; if exact change is impossible the sale is cancelled and the coins are returned.',
      'An operator restocks slots and loads coins for change.',
    ],
    nonFunctional: [
      'What a button does depends on where the customer is (nothing selected, paying, out of service): adding a new situation should not mean editing every method.',
      'The machine never loses or invents coins: every coin is either in the cash box or back with the customer.',
    ],
    outOfScope: [
      'Hardware (motors, coin validators): the coins arrive as Coin values.',
      'Banknotes and several products in one sale.',
      'Persistence and remote monitoring.',
    ],
  },
  clarifyingQuestions: [
    {
      q: 'Does the customer pay first or select first?',
      defaultAnswer: 'Select first, then insert coins',
      options: ['Select first, then insert coins', 'Insert coins first, then select'],
    },
    {
      q: 'Which coins are accepted?',
      defaultAnswer: '1, 2, 5 and 10',
      options: ['1, 2, 5 and 10', 'Any amount'],
    },
    {
      q: 'When is the product dispensed?',
      defaultAnswer: 'As soon as the inserted coins cover the price',
      options: ['As soon as the inserted coins cover the price', 'When the customer presses "buy"'],
    },
    {
      q: 'How is change paid?',
      defaultAnswer:
        'From the coins in the machine (including the ones just inserted), largest first',
      options: [
        'From the coins in the machine (including the ones just inserted), largest first',
        'Never: exact money only',
      ],
    },
    {
      q: 'And if exact change is impossible?',
      defaultAnswer: 'Cancel the sale and return the inserted coins',
      options: ['Cancel the sale and return the inserted coins', 'Keep the difference'],
    },
    {
      q: 'What if the product is sold out, or the code is unknown?',
      defaultAnswer: 'Refuse the selection with an exception; nothing is selected',
    },
    {
      q: 'Can the operator restock while a customer is paying?',
      defaultAnswer: 'No: only between sales',
      options: ['No: only between sales', 'Yes, at any time'],
    },
    {
      q: 'Card payments or a maintenance mode?',
      defaultAnswer: 'Not at first (follow-ups add them)',
      options: ['Not at first (follow-ups add them)', 'Yes, from the start'],
    },
  ],
  actors: ['Customer', 'Operator', 'Card reader'],
  useCases: [
    'Select a product',
    'Insert coins and get the product with change',
    'Cancel and get the coins back',
    'Restock a slot',
    'Load coins for change',
  ],
  steps: [
    {
      id: 'clarify',
      title: 'Clarify requirements',
      instructions:
        'Agree on the flow before any code: what comes first, when the product drops, how change works and what happens when it cannot. The tests check the default answers, which are also written at the top of VendingMachine.java.',
      hints: [
        'The interesting questions are about the edges: no change, sold out, cancel half-way, an operator arriving mid-sale.',
      ],
      check: { kind: 'clarified' },
    },
    {
      id: 'actors',
      title: 'Actors and use cases',
      instructions:
        'List who uses the machine and what for. At least three use cases; each becomes a public method.',
      hints: ['The customer and the operator use different buttons: keep their methods apart.'],
      check: { kind: 'use-cases', min: 3 },
    },
    {
      id: 'entities',
      title: 'Find the entities',
      instructions:
        'Besides the given Product, Coin and Sale, the machine needs a place for its stock (Inventory) and for its coins (CashBox). Create them.',
      hints: [
        'Inventory knows products and counts per slot; CashBox knows how many coins of each kind it holds and how to pay change.',
        'Keeping coins and stock out of VendingMachine leaves it with one job: reacting to the customer.',
      ],
      check: { kind: 'types-exist', types: ['VendingMachine', 'Inventory', 'CashBox'] },
    },
    {
      id: 'relationships',
      title: 'Relationships',
      instructions:
        'The machine owns its inventory and its cash box: give VendingMachine a field of each type.',
      hints: [
        'They are created with the machine and never handed out to callers: composition (`private final CashBox cashBox = new CashBox();`).',
      ],
      check: {
        kind: 'relations-exist',
        relations: [
          { from: 'VendingMachine', to: 'Inventory', kind: 'association' },
          { from: 'VendingMachine', to: 'CashBox', kind: 'association' },
        ],
      },
    },
    {
      id: 'behaviour',
      title: 'Behaviour and APIs',
      instructions:
        'Write select, insert and cancel. Notice how each one starts with "if nothing is selected... else if...": the same question in every method.',
      hints: [
        'Paying change: for each coin from the largest, take as many as fit in the amount left and are in the box. If something is left over, take nothing.',
        'Try the change first, and only then take the product out of stock: a failed sale must leave both untouched.',
      ],
      check: {
        kind: 'methods-exist',
        methods: [
          { type: 'VendingMachine', name: 'select' },
          { type: 'VendingMachine', name: 'insert' },
          { type: 'VendingMachine', name: 'cancel' },
        ],
      },
    },
    {
      id: 'patterns',
      title: 'Apply patterns',
      instructions:
        'Replace the if/else on "where is the customer" with the State pattern: a MachineState interface with one class per situation (idle, product selected), each answering select/insert/cancel and switching the machine to the next state.',
      hints: [
        '`interface MachineState { void select(VendingMachine m, String code); Optional<Sale> insert(VendingMachine m, Coin c); List<Coin> cancel(VendingMachine m); }`',
        'A state moves the machine on: `machine.setState(new HasSelectionState())`. The machine itself just forwards: `state.select(this, code)`.',
        'Where does the sale in progress (product, coins) live: in the machine, or inside the state object? Both work; compare the two reference solutions at the end.',
      ],
      check: { kind: 'pattern-used', pattern: 'pattern.state' },
    },
    {
      id: 'implement',
      title: 'Implement and run',
      instructions:
        'Fill in the methods and run the visible tests. Trace a failing test to see which state the machine was in.',
      hints: ['A sold-out selection must leave the machine in its idle state.'],
      check: { kind: 'tests-pass', tests: 'visible' },
    },
    {
      id: 'extend',
      title: 'Extend',
      instructions:
        'Start the follow-ups one at a time. A maintenance mode is a new state: with the State pattern it is one new class and a couple of lines.',
      hints: [
        'A default method on the state interface can refuse an action for every state except the ones that override it.',
      ],
      check: { kind: 'follow-ups', min: 1 },
    },
  ],
  starter: files('starter'),
  tests: { visible: files('visible'), hidden: files('hidden') },
  rubric: [
    { id: 'functional', weight: 50, check: 'tests:hidden' },
    { id: 'maintenance', weight: 20, check: 'followup-files:2:maintenance' },
    { id: 'no-error-findings', weight: 15, check: 'rules:no-errors' },
    { id: 'state-pattern', weight: 10, check: 'pattern:state' },
    { id: 'clarified', weight: 5, check: 'clarified' },
  ],
  followUps: [
    {
      id: 'maintenance',
      title: 'Maintenance mode',
      prompt:
        '`machine.startMaintenance()` closes the machine to customers: select, insert and cancel throw IllegalStateException, while restock and loadCoins still work. `machine.endMaintenance()` opens it again. Maintenance can only start between sales, and start/end must alternate (IllegalStateException otherwise). Try to change at most two existing files.',
      tests: files('followups/maintenance'),
    },
    {
      id: 'card-payment',
      title: 'Card payments',
      prompt:
        'Add `interface CardReader { boolean charge(int amount); }` and `machine.connectCardReader(CardReader)`. After selecting, `Sale payByCard()` charges the price: approved gives the product with no change; declined throws PaymentDeclinedException (a RuntimeException you add) and keeps the selection. payByCard with nothing selected, with coins already inserted, or with no reader connected throws IllegalStateException.',
      tests: files('followups/card-payment'),
    },
  ],
  referenceSolutions: [
    {
      name: 'Shared states, sale data in the machine',
      files: files('reference/state-objects/base'),
      notes:
        'MachineState with IdleState and HasSelectionState; the machine forwards each customer action to its state and offers small package-private helpers (startSale, addCoin, endSale) that the states call. Inventory and CashBox are composed. The states hold no fields, so one instance per state could be shared; the price is that the selected product and inserted coins sit in the machine even when no sale is in progress (null / empty).',
      followUps: [
        {
          id: 'maintenance',
          files: files('reference/state-objects/followups/maintenance'),
          notes:
            'New MaintenanceState. MachineState gets default startMaintenance/endMaintenance (allowed only when admin work is allowed, i.e. between sales); VendingMachine gains the two methods (2 existing files changed).',
        },
        {
          id: 'card-payment',
          files: files('reference/state-objects/followups/card-payment'),
          notes:
            'New CardReader and PaymentDeclinedException. payByCard is another state action: a default "select first" in MachineState, the real work in HasSelectionState, and a forwarding method plus the reader in VendingMachine. The review now warns that VendingMachine\'s methods fall into unrelated groups (customer actions, card reader, helpers for the states): the price of keeping sale data in the context. The second solution, with the data in the states, has no such warning.',
        },
      ],
    },
    {
      name: 'Immutable state records carrying the sale',
      files: files('reference/state-records/base'),
      notes:
        'Ready and Paying are records; Paying holds the product and the coins paid so far, and every coin creates a new Paying. The machine keeps only its inventory, cash box and current state, so there is no half-reset sale data to forget. Default methods on MachineState refuse every action, so each state overrides only what it allows. Trade-off: a new object per coin (cheap here), and the states need the machine passed in to switch it.',
      followUps: [
        {
          id: 'maintenance',
          files: files('reference/state-records/followups/maintenance'),
          notes:
            'New Maintenance record; MachineState gets startMaintenance/endMaintenance defaults; VendingMachine forwards them (2 existing files changed).',
        },
        {
          id: 'card-payment',
          files: files('reference/state-records/followups/card-payment'),
          notes:
            'Paying.payByCard charges the reader and finishes the sale; the reader is connected to the machine; MachineState refuses by default.',
        },
      ],
    },
  ],
});
