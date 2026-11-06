/**
 * sidecar (M02): a proxy deployed next to every service instance (Envoy, Dapr, Linkerd proxy).
 * It adds its own small service time to each call that passes through it — in a mesh a call
 * crosses TWO (caller-side and callee-side), so the added latency per hop ≈ 2 × S. Its CPU runs on
 * the service's instances. Feature costs (mTLS, telemetry) come from configPerf.
 */
import { fmt } from '../model/format';
import { defineBehavior } from './types';

export const behavior = defineBehavior({
  id: 'sidecar',
  finish({ node, stats }) {
    const s = node.responseServiceMs?.read ?? node.serviceTimeMs.read;
    stats.explain.sidecar =
      `Each call through this sidecar adds ≈ ${fmt(s)} ms (+ queueing ${fmt(stats.wqMs)} ms); a service-to-service call in a mesh passes two sidecars ≈ ${fmt(2 * s)} ms. ` +
      'In exchange retries, timeouts, mTLS and telemetry live outside the service code.';
  },
});
