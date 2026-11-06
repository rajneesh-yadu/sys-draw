/**
 * Test fixture: the parking-lot reference solution (files/parking) and its trace, recorded by the
 * J09 runner (`parking.Client`: park a car, then a truck that doesn't fit and is refused with an
 * exception caught in main). Re-record after runner changes; see README.md.
 */
import { TraceSchema, type Trace } from '@/core';

const raw = import.meta.glob<unknown>('./parking-lot/trace.json', {
  eager: true,
  import: 'default',
});

export const parkingLotTrace: Trace = TraceSchema.parse(raw['./parking-lot/trace.json']);
