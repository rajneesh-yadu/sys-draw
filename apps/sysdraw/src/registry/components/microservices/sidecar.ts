import { z } from 'zod';
import { defineComponent } from '../../define';
import { scalingHelp } from '../../scaling-help';

export default defineComponent({
  id: 'microservices.sidecar',
  name: 'Sidecar Proxy',
  category: 'microservices',
  tags: ['microservices', 'sidecar', 'proxy', 'mesh', 'control:mtls'],
  icon: 'panel-right',
  ports: [
    { id: 'in', direction: 'in', protocols: ['http1', 'http2', 'grpc', 'tcp'] },
    { id: 'out', direction: 'out', protocols: ['http1', 'http2', 'grpc', 'tcp'] },
  ],
  configSchema: z
    .object({
      mtls: z
        .boolean()
        .describe('Encrypt and authenticate service-to-service traffic with mutual TLS')
        .meta({
          perfEffect: {
            true: {
              read: 1.4,
              write: 1.4,
              why: 'TLS encryption and certificate checks on every request',
            },
          },
        }),
      telemetry: z
        .boolean()
        .describe('Emit metrics and traces for every request')
        .meta({
          perfEffect: {
            true: { read: 1.15, write: 1.15, why: 'records metrics and trace spans per request' },
          },
        }),
      retriesInProxy: z
        .boolean()
        .describe(
          'Retries and timeouts done by the proxy. Not simulated here: set them on the connections',
        )
        .meta({ advanced: true }),
    })
    .meta(
      scalingHelp({
        replicas:
          'One sidecar runs next to every instance of the service it serves; set this to that service’s replica count. Its CPU is taken from those instances.',
      }),
    ),
  defaults: { mtls: true, telemetry: true, retriesInProxy: true },
  instanceTypes: [{ id: 'sidecar', vCpu: 0.5, memGb: 0.25, netGbps: 10, costUsdPerHour: 0.012 }],
  perf: {
    serviceTimeMs: { read: 0.3, write: 0.3 },
    maxConcurrencyPerInstance: 1000,
    scaleCurve: 'linear',
    saturationBehavior: 'queue',
  },
  behaviors: ['configPerf', 'sidecar'],
  docs: {
    summary:
      'A helper process deployed next to each service instance that handles networking concerns — mTLS, retries, timeouts, telemetry — outside the service code.',
    howItWorks:
      'The service talks to localhost; the sidecar forwards the call to the destination’s sidecar, which hands it to that service. Together the sidecars form a service mesh managed by a control plane that pushes routing and security policy. Place it between a service and what it calls: each request pays the proxy’s small service time, and twice per call in a mesh. Java: Envoy (Istio), Linkerd proxy or Dapr next to a Spring Boot app; in-process alternatives are Resilience4j and Micrometer.',
    tradeoffs: [
      'Uniform security and observability for every language without library changes, but extra latency per hop and CPU/memory per pod.',
      'Another moving part to upgrade and debug; a misconfigured mesh can break all traffic.',
      'Not needed for a handful of services — libraries are simpler.',
    ],
    interviewTips: [
      'Say what moves out of code: mTLS, retries with budgets, timeouts, circuit breaking, metrics.',
      'Mention sidecar-less (ambient) meshes and eBPF as ways to cut the per-pod overhead.',
      'Retries in both the app and the proxy multiply: configure them in one place.',
    ],
  },
  security: {
    defaultPorts: [15001, 15006],
    threats: ['Traffic bypassing the sidecar (direct pod IP)', 'Stolen workload certificates'],
    controls: [
      'Strict mTLS mode with deny-by-default policies',
      'Short-lived certificates rotated by the control plane',
    ],
  },
});
