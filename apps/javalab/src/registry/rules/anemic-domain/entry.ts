import type { CodeModel, Finding } from '@/core';
import { defineRule } from '../../kit';
import {
  accessorOf,
  headerOf,
  isClassLike,
  list,
  methodsOf,
  OBJECT_METHODS,
  reporter,
  ruleFixtures,
  splitCall,
} from '../rule-kit';

const meta = { id: 'rule.anemic-domain', severity: 'info' } as const;
const report = reporter(meta);

/** Data carriers by design: plain getters/setters are expected there. */
const DATA_CARRIER =
  /(Dto|DTO|Request|Response|Event|Command|Query|Message|Config|Configuration|Properties|Options|Settings|Builder|Exception|Error)$/;

function check(model: CodeModel): Finding[] {
  const out: Finding[] = [];
  for (const e of model.types) {
    if (!isClassLike(e) || DATA_CARRIER.test(e.name)) continue;
    if (e.fields.filter((f) => !f.static).length < 2) continue;
    const ms = methodsOf(e).filter((m) => !m.static && !OBJECT_METHODS.has(m.name));
    const accessors = new Map(
      ms.flatMap((m) => (accessorOf(e, m) ? [[m.name, accessorOf(e, m)!]] : [])),
    );
    if (accessors.size < 2 || accessors.size !== ms.length) continue;
    // who does the work: the type calling most of its accessors, with both reads and writes
    let best: { fqn: string; name: string; used: string[] } | undefined;
    for (const u of model.types) {
      if (u.fqn === e.fqn) continue;
      const used = [
        ...new Set(
          u.methods.flatMap((m) =>
            m.calls
              .map(splitCall)
              .filter((c) => c.owner === e.fqn && accessors.has(c.method))
              .map((c) => c.method),
          ),
        ),
      ];
      const sets = used.some((n) => accessors.get(n)!.kind === 'set');
      const gets = used.some((n) => accessors.get(n)!.kind === 'get');
      if (!(sets && gets) && used.length < 3) continue;
      if (!best || used.length > best.used.length) best = { fqn: u.fqn, name: u.name, used };
    }
    if (!best) continue;
    out.push(
      report({
        message: `${e.name} only holds data (getters and setters) while ${best.name} does its work: it calls ${list(best.used.map((n) => `${n}()`))}. Move that logic into ${e.name} so it guards its own state.`,
        file: e.file,
        range: headerOf(e.range),
        types: [e.fqn, best.fqn],
      }),
    );
  }
  return out;
}

export const anemicDomain = defineRule({
  ...meta,
  title: 'Anemic domain model',
  principle: 'oop',
  check,
  explain:
    'An entity with only getters and setters, whose rules all live in a service, is a data bag: nothing stops other code from putting it into an invalid state, and the logic about it is scattered.',
  fixHint:
    'Give the entity behaviour that keeps it valid (order.pay(), spot.occupy(vehicle)) and let the service orchestrate calls instead of reading and writing fields.',
  fixtures: ruleFixtures(
    import.meta.glob('./files/failing/**/*.java', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
    import.meta.glob('./files/passing/**/*.java', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
    ['shop/Order.java:3'],
  ),
});
