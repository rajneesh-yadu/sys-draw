/** Parser fixtures (J05): small Java projects with the model each must produce. */
import f01 from './f01-parking';
import f02 from './f02-sealed';
import f03 from './f03-members';
import f04 from './f04-multiplicity';
import f05 from './f05-ownership';
import f06 from './f06-packages';
import f07 from './f07-calls';
import f08 from './f08-observer';
import f09 from './f09-syntax';
import f10 from './f10-semantic';
import type { ModelFixture } from './types';

export type { ModelFixture, TypeExpectation } from './types';
export const MODEL_FIXTURES: ModelFixture[] = [f01, f02, f03, f04, f05, f06, f07, f08, f09, f10];
