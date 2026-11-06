# JavaLab — LLD workflow

> Split from `docs/JAVALAB-SPEC.md` (Nov 6, 2026) in J01. This file is now the source of truth for its topic; update it, not the spec.

## The LLD workflow: "design a car parking lot"

Every LLD problem follows the same nine steps an interviewer expects; Guided mode walks you through them, Interview mode times them, and the app checks each step with something concrete.

1. **Clarify requirements.** The app lists clarifying questions with default answers you can change: how many floors, which vehicle types (bike, car, truck, EV), spot sizes, hourly vs flat pricing, multiple entry/exit gates, payment methods. Your answers set which hidden tests apply.
2. **Actors and use cases.** Pick actors (Driver, Attendant, Admin, System) and use cases (park, unpark, pay, show free spots, add floor). Shown as a small use-case list you can edit.
3. **Find the entities.** A noun-extraction helper highlights nouns in the requirements (lot, floor, spot, vehicle, ticket, gate, payment, fee). You drag them onto the class diagram as candidate classes; the app creates empty Java classes.
4. **Relationships.** Draw them in UML: `ParkingLot` _composes_ `Floor` (1..\*), `Floor` _composes_ `ParkingSpot`, `Ticket` _associates_ `Vehicle` and `ParkingSpot`, `Car`/`Bike`/`Truck` _extend_ `Vehicle`. The code updates as you draw. A tip explains composition vs aggregation here.
5. **Behaviour and APIs.** Add method signatures: `Ticket park(Vehicle v)`, `Receipt unpark(Ticket t)`, `boolean canFit(Vehicle v)`. Rule checks flag misplaced responsibilities (e.g. fee calculation inside `ParkingSpot`).
6. **Apply patterns where they earn their place.** `FeeStrategy` (hourly, flat, weekend) via Strategy; `SpotAssignmentStrategy` (nearest, by floor); a `VehicleFactory`; `Observer` for display boards; discuss whether `ParkingLot` should be a Singleton (and why dependency injection is usually better). The app shows the pattern overlay on your diagram.
7. **Implement and run.** Fill in the methods; run the visible JUnit tests. Click a failing test to trace it and watch which object held the wrong state.
8. **Concurrency.** A hidden test parks 100 cars from 8 threads; without synchronisation two cars get the same spot. The threads view shows the race; you fix it with a lock per floor or an atomic spot claim, and compare the options.
9. **Extend.** Follow-up prompts arrive one at a time: "add EV charging spots", "add monthly passes", "add a new vehicle type". The rubric checks how many existing classes you had to modify: a good design adds new classes instead (Open/Closed).

**Scoring (rubric example)**

| Check                                                                  | Weight |
| ---------------------------------------------------------------------- | ------ |
| Hidden functional tests pass                                           | 40%    |
| Concurrency test passes                                                | 15%    |
| Follow-up "new vehicle type" needs changes in at most 2 existing files | 15%    |
| No error-level rule findings (SRP, OCP, encapsulation)                 | 15%    |
| Strategy used for pricing (or an equivalent extensible design)         | 10%    |
| Clarifying questions answered before coding                            | 5%     |

At the end, the app shows your design next to one or two reference solutions with notes on the trade-offs, so you can explain your choices the way an interviewer wants to hear them.
