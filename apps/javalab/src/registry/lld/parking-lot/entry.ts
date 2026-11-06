import { defineLldProblem } from '../../kit';

/**
 * Requirements only (J03). Guided steps, starter code, tests, follow-ups, rubric and reference
 * solutions arrive in J15.
 */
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
      defaultAnswer: '3 floors, 50 spots each',
    },
    { q: 'Which vehicle types must be supported?', defaultAnswer: 'Bike, car and truck' },
    {
      q: 'Which spot sizes exist, and can a smaller vehicle use a bigger spot?',
      defaultAnswer:
        'Small, medium, large; a vehicle may use a bigger spot if its own size is full',
    },
    { q: 'How is the fee calculated?', defaultAnswer: 'Hourly, rounded up, rate by vehicle type' },
    { q: 'How many entry and exit gates?', defaultAnswer: '2 entry and 2 exit gates' },
    { q: 'Which payment methods?', defaultAnswer: 'Cash and card' },
    { q: 'Are there EV charging spots?', defaultAnswer: 'Not at first (a follow-up adds them)' },
  ],
  steps: [],
  starter: [],
  tests: { visible: [], hidden: [] },
  rubric: [],
  followUps: [],
  referenceSolutions: [],
});
