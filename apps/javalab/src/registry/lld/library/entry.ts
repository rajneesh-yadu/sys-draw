import { defineLldProblem, javaFilesUnder } from '../../kit';

/**
 * Design a library management system (J19): loans, fines, reservations with holds, many desks at
 * once. Same folder layout as the parking lot. The design lesson is splitting one big Library
 * class into a facade over small repositories and domain objects (the god-class rule checks it).
 */
const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const library = defineLldProblem({
  id: 'lld.library',
  title: 'Design a library management system',
  level: 2,
  tags: ['repository', 'facade', 'observer', 'strategy', 'concurrency'],
  requirements: {
    functional: [
      'The library has books (by ISBN, with several copies) and members.',
      'A member borrows a copy for a loan period and returns it; a late return adds a fine.',
      'Members have a limit on books held at once, and cannot borrow while they owe fines.',
      'When no copy is free a member can reserve the book; the next returned copy is held for the first member waiting, who is notified.',
      "Staff can see a member's loans and all overdue loans.",
    ],
    nonFunctional: [
      'Several desks lend and take back books at the same time: a copy is never lent twice.',
      'New kinds of membership (different limits, loan periods, fines) are added without rewriting the lending code.',
      'No class should end up knowing everything: books, members and loans are separate responsibilities.',
    ],
    outOfScope: [
      'Payments (a fine is paid by calling payFine).',
      'Search by title or author, and persistence.',
      'Holds that expire if not collected.',
    ],
  },
  clarifyingQuestions: [
    {
      q: 'How long is a loan, and how much is the fine?',
      defaultAnswer: '14 days; 1 per calendar day after the due day',
      options: ['14 days; 1 per calendar day after the due day', '30 days; no fines'],
    },
    {
      q: 'How many books can a member hold?',
      defaultAnswer: '3 at once',
      options: ['3 at once', 'No limit'],
    },
    {
      q: 'Can a member who owes fines borrow?',
      defaultAnswer: 'No, not until the fines are paid',
      options: ['No, not until the fines are paid', 'Yes'],
    },
    {
      q: 'Can a member borrow two copies of the same book?',
      defaultAnswer: 'No',
      options: ['No', 'Yes'],
    },
    {
      q: 'When can a member reserve a book?',
      defaultAnswer: 'Only when no copy is free for them; first come, first served',
      options: ['Only when no copy is free for them; first come, first served', 'Any time'],
    },
    {
      q: 'What happens when a reserved book comes back?',
      defaultAnswer:
        'The copy is held for the first member waiting, who is notified; nobody else can take it',
    },
    {
      q: 'Do holds expire?',
      defaultAnswer: 'Out of scope: a hold lasts until the member borrows the copy',
    },
    {
      q: 'Different kinds of membership, or renewals?',
      defaultAnswer: 'Not at first (follow-ups add them)',
      options: ['Not at first (follow-ups add them)', 'Yes, from the start'],
    },
  ],
  actors: ['Member', 'Librarian (desk)', 'Notifier (email/SMS)'],
  useCases: [
    'Borrow a book',
    'Return a book and pay any fine',
    'Reserve a book that is out',
    "List a member's loans and the overdue loans",
    'Add books and members',
  ],
  steps: [
    {
      id: 'clarify',
      title: 'Clarify requirements',
      instructions:
        'Agree on loan period, limits, fines and how reservations work before any code. The tests check the default answers, which are also written at the top of Library.java.',
      hints: [
        'Reservations hide the tricky part: when a copy comes back and someone waits, is it free for anyone? (No: it is held.)',
      ],
      check: { kind: 'clarified' },
    },
    {
      id: 'actors',
      title: 'Actors and use cases',
      instructions: 'List the actors and at least three use cases.',
      hints: [
        'Members borrow, return and reserve; the desk adds books and members and lists overdue loans.',
      ],
      check: { kind: 'use-cases', min: 3 },
    },
    {
      id: 'entities',
      title: 'Find the entities',
      instructions:
        'Library is only the front desk. Create Book (a title with its copies, loans out, holds and waiting list), Member (limits and fines) and a Catalog that finds books by ISBN.',
      hints: [
        'A Loan (given) links a member to a book with dates. Who creates loans and their ids? A small loan ledger.',
        'Is a copy an object? Here counts are enough: copies, lent, held. With barcodes per copy it would be a class.',
      ],
      check: { kind: 'types-exist', types: ['Library', 'Catalog', 'Book', 'Member'] },
    },
    {
      id: 'relationships',
      title: 'Relationships',
      instructions:
        'The library owns its catalog; the catalog holds the books. Give Library a Catalog field and Catalog a map of Books.',
      hints: [
        'Composition: the catalog is created inside the library (`private final Catalog catalog = new Catalog();`) and never handed out.',
      ],
      check: {
        kind: 'relations-exist',
        relations: [
          { from: 'Library', to: 'Catalog', kind: 'association' },
          { from: 'Catalog', to: 'Book', kind: 'association' },
        ],
      },
    },
    {
      id: 'behaviour',
      title: 'Behaviour and APIs',
      instructions:
        'Write borrow, returnBook and reserve. Put each rule where its data is: "can this copy be lent to this member" belongs to Book, "may this member borrow more" to Member.',
      hints: [
        'Book: `boolean canLendTo(String memberId)`, `void lendTo(String memberId)`, `Optional<String> giveBack()` (who to notify).',
        'Fine: `ChronoUnit.DAYS.between(dueOn, today)`, when positive.',
      ],
      check: {
        kind: 'methods-exist',
        methods: [
          { type: 'Library', name: 'borrow' },
          { type: 'Library', name: 'returnBook' },
          { type: 'Library', name: 'reserve' },
        ],
      },
    },
    {
      id: 'patterns',
      title: 'Apply patterns',
      instructions:
        'Keep Library a Facade: each method a few calls on Catalog, Members and a loan ledger (Repositories). Membership rules (limit, loan days, fine) belong behind a MembershipPolicy interface (Strategy) that each Member holds. The review must not find a god class.',
      hints: [
        'If every method of Library touches a different map, the review sees separate groups of fields: that is the god class. Move each map and the methods that use it into its own class.',
        'The Notifier passed in is an Observer with one listener: the library tells it, never the other way round.',
      ],
      check: { kind: 'no-findings', rules: ['rule.god-class'] },
    },
    {
      id: 'implement',
      title: 'Implement and run',
      instructions:
        'Fill in the methods and run the visible tests. Trace a failing one to see which object held the wrong count.',
      hints: ['available = copies - lent - held.'],
      check: { kind: 'tests-pass', tests: 'visible' },
    },
    {
      id: 'concurrency',
      title: 'Concurrency',
      instructions:
        'The hidden tests let 8 desks lend 10 copies to 80 members at once, and borrow and return the same 4 copies in a loop. Make each use case atomic.',
      hints: [
        'Check-then-act: "is a copy free?" and "take it" must happen as one step.',
        'Simplest: synchronized on every public Library method. Finer: a lock per Book, but borrow also touches the member and the ledger, so lock in a fixed order to avoid deadlocks.',
      ],
      check: { kind: 'tests-pass', tests: 'all' },
    },
    {
      id: 'extend',
      title: 'Extend',
      instructions:
        'Start the follow-ups one at a time. With membership rules behind an interface, premium members are a new class and one new method.',
      hints: ['Renewal needs to know whether anyone waits for the book: ask the Book.'],
      check: { kind: 'follow-ups', min: 1 },
    },
  ],
  starter: files('starter'),
  tests: { visible: files('visible'), hidden: files('hidden'), concurrency: files('concurrency') },
  rubric: [
    { id: 'functional', weight: 40, check: 'tests:hidden' },
    { id: 'concurrency', weight: 15, check: 'tests:concurrency' },
    { id: 'premium-members', weight: 15, check: 'followup-files:2:premium' },
    { id: 'no-god-class', weight: 10, check: 'rule.god-class' },
    { id: 'no-error-findings', weight: 15, check: 'rules:no-errors' },
    { id: 'clarified', weight: 5, check: 'clarified' },
  ],
  followUps: [
    {
      id: 'premium',
      title: 'Premium members',
      prompt:
        '`library.addPremiumMember(id, name)`: premium members hold up to 5 books, loans last 28 days and they pay no fines. Standard members keep their rules; ids are shared (a duplicate id is still refused). Try to change at most two existing files.',
      tests: files('followups/premium'),
    },
    {
      id: 'renewal',
      title: 'Renewals',
      prompt:
        "`Loan renew(String loanId)` pushes the due day back by one loan period of the member's membership and returns the updated loan (same id). A loan can be renewed once; not when it is already overdue, and not when another member is waiting for that book (IllegalStateException). Unknown or returned loans: IllegalArgumentException.",
      tests: files('followups/renewal'),
    },
  ],
  referenceSolutions: [
    {
      name: 'Facade over repositories, one lock',
      files: files('reference/facade/base'),
      notes:
        'Library is a Facade over Catalog (books by ISBN), Members (by id) and a LoanLedger (open loans in borrowing order, ids). Book owns the copy arithmetic, holds and the waiting queue; Member owns fines and asks its MembershipPolicy (Strategy) for limits, loan days and fines, so the base already has the seam premium needs. Every public method is synchronized: each use case is atomic and easy to reason about, at the price of one desk at a time. Trade-offs: loansOf and overdue scan all loans (an index per member would help a big library), and a lock per Book would let desks lending different books work in parallel.',
      followUps: [
        {
          id: 'premium',
          files: files('reference/facade/followups/premium'),
          notes:
            'New PremiumMembership; Members gains addPremium and Library forwards addPremiumMember to it (2 existing files changed). Members creates Member objects, so Library depends only on the repositories and the two domain classes it calls.',
        },
        {
          id: 'renewal',
          files: files('reference/facade/followups/renewal'),
          notes:
            'LoanLedger replaces the loan with a later due day and remembers renewed ids; Library checks overdue and Book.hasWaiting first. The loan keeps its place in the borrowing order.',
        },
      ],
    },
  ],
});
