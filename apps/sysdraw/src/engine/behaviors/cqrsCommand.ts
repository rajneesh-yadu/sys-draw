/**
 * cqrsCommand (M02): the CQRS write model (command side). Commands validate invariants and
 * persist through the write store; the read side is updated asynchronously (the read model's
 * `projection` behavior). Explains the split and flags queries that still hit the write model.
 */
import { fmt, pct } from '../model/format';
import { defineBehavior } from './types';

export const behavior = defineBehavior({
  id: 'cqrsCommand',
  finish({ node, stats, model }) {
    const readModels = (model.out.get(node.id) ?? []).filter((e) =>
      model.nodes.get(e.target)?.behaviors.includes('projection'),
    ).length;
    const total = stats.rps.read + stats.rps.write;
    const readShare = total > 0 ? stats.rps.read / total : 0;
    stats.explain.cqrs =
      `Command side: ${fmt(stats.rps.write)} commands/s` +
      (readModels > 0
        ? `, ${readModels} read model(s) updated asynchronously (eventual consistency).`
        : '; no read model connected — connect one so queries scale separately.') +
      (readShare > 0
        ? ` ${pct(readShare)} of its traffic is queries: in CQRS they belong on the read model.`
        : '');
  },
});
