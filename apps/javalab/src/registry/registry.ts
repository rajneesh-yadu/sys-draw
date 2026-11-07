/** The app's registry: everything discovered under src/registry, validated at import time. */
import { buildRegistry, type RegistryFolder } from './build';
import * as debug from './debug';
import * as lessons from './lessons';
import * as lld from './lld';
import * as patterns from './patterns';
import * as quizzes from './quizzes';
import * as renderers from './renderers';
import * as rules from './rules';

export const REGISTRY_FOLDERS: readonly RegistryFolder[] = [
  { kind: 'lesson', folder: 'lessons', ...lessons },
  { kind: 'pattern', folder: 'patterns', ...patterns },
  { kind: 'lldProblem', folder: 'lld', ...lld },
  { kind: 'rule', folder: 'rules', ...rules },
  { kind: 'renderer', folder: 'renderers', ...renderers },
  { kind: 'quiz', folder: 'quizzes', ...quizzes },
  { kind: 'debugItem', folder: 'debug', ...debug },
];

export const registry = buildRegistry(REGISTRY_FOLDERS);
