/**
 * J14 through the real shell: the review runs on every CodeModel change, the Findings tab lists
 * the J-F9 Open/Closed finding with its Strategy suggestion and jumps to the code, the diagram
 * shows finding badges, and a detected pattern can be coloured on the class diagram.
 */
import 'fake-indexeddb/auto';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createDexieAdapter } from '@repo/platform';
import { STORAGE_SCOPE } from '@/core';
import { mount } from '../mount';

afterEach(() => {
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

async function start() {
  window.history.replaceState(null, '', '/javalab');
  const el = document.createElement('div');
  document.body.append(el);
  let unmount!: () => void;
  await act(async () => {
    unmount = await mount(el, {
      adapter: createDexieAdapter('findings', { scope: STORAGE_SCOPE }),
      delayMs: 5,
    });
  });
  await screen.findByRole('textbox', { name: /^Source of / });
  return () => {
    act(() => unmount());
    el.remove();
  };
}

const drawerTab = (name: RegExp) =>
  within(screen.getByRole('tablist', { name: 'Views' })).getByRole('tab', { name });

const SWITCHING = [
  'enum VehicleType { CAR, BIKE, TRUCK }',
  '',
  'record Vehicle(String plate, VehicleType type) {}',
  '',
  'interface FeeStrategy { int feeFor(int hours); }',
  'class HourlyFee implements FeeStrategy { public int feeFor(int hours) { return 40 * hours; } }',
  'class FlatFee implements FeeStrategy { public int feeFor(int hours) { return 100; } }',
  '',
  'class Checkout {',
  '    private final FeeStrategy pricing;',
  '    Checkout(FeeStrategy pricing) { this.pricing = pricing; }',
  '    int total(int hours) { return pricing.feeFor(hours); }',
  '}',
  '',
  'class FeeCalculator {',
  '    int calculate(Vehicle vehicle, int hours) {',
  '        switch (vehicle.type()) {',
  '            case CAR: return 20 * hours;',
  '            case BIKE: return 10 * hours;',
  '            default: return 40 * hours;',
  '        }',
  '    }',
  '}',
  '',
  'public class Main {',
  '    public static void main(String[] args) {',
  '        System.out.println(new FeeCalculator().calculate(new Vehicle("KA-01", VehicleType.CAR), 2));',
  '    }',
  '}',
  '',
].join('\n');

describe('design review in the shell (J14)', () => {
  it(
    'lists findings, jumps to code, and overlays a detected pattern on the diagram',
    { timeout: 20000 },
    async () => {
      const stop = await start();
      const editor = screen.getByRole('textbox', { name: 'Source of Main.java' });
      fireEvent.change(editor, { target: { value: SWITCHING } });

      // the engine ran on the new CodeModel: one warning
      await waitFor(() => expect(screen.getByTestId('findings-count')).toHaveTextContent('1'));
      fireEvent.click(drawerTab(/^Findings/));
      const panel = screen.getByTestId('findings-panel');
      expect(within(panel).getByTestId('findings-summary')).toHaveTextContent(
        '1 finding · 1 warning',
      );
      const row = within(panel).getByTestId('finding');
      expect(row).toHaveAttribute('data-rule', 'rule.switch-on-type');
      expect(row).toHaveTextContent('Switch on type');
      expect(row).toHaveTextContent('Open/Closed');
      expect(row).toHaveTextContent('switches on vehicle.type() (CAR and BIKE)');
      expect(within(row).getByTestId('suggested-pattern')).toHaveTextContent(
        'Suggested refactor: Strategy.',
      );

      // jump to code
      fireEvent.click(within(row).getByRole('button', { name: 'Main.java:17' }));
      expect(JSON.parse(editor.getAttribute('data-select')!)).toMatchObject({ startLine: 17 });

      // the diagram badges the type with the finding (after elk's first layout)
      const box = await screen.findByTestId('uml-box-FeeCalculator', {}, { timeout: 8000 });
      expect(within(box).getByTestId('uml-badge')).toHaveTextContent('1');
      expect(within(box).getByTestId('uml-badge')).toHaveAttribute('data-severity', 'warn');

      // a detected Strategy can be shown on the diagram
      const strategy = within(panel).getByTestId('pattern-strategy:Checkout');
      expect(strategy).toHaveTextContent('high');
      fireEvent.click(within(strategy).getByRole('button', { name: 'Show on diagram' }));
      expect(screen.getByTestId('pattern-legend')).toHaveTextContent('Strategy · high confidence');
      expect(screen.getByTestId('uml-box-Checkout')).toHaveAttribute('data-role', 'Context');
      expect(screen.getByTestId('uml-box-FeeStrategy')).toHaveAttribute('data-role', 'Strategy');
      expect(screen.getByTestId('uml-box-HourlyFee')).toHaveAttribute(
        'data-role',
        'ConcreteStrategy',
      );
      expect(screen.getByTestId('uml-box-FeeCalculator')).not.toHaveAttribute('data-role');
      expect(screen.getByRole('combobox', { name: 'Pattern overlay' })).toHaveValue(
        'strategy:Checkout',
      );

      // turning it off from the diagram's selector
      fireEvent.change(screen.getByRole('combobox', { name: 'Pattern overlay' }), {
        target: { value: '' },
      });
      expect(screen.queryByTestId('pattern-legend')).toBeNull();
      expect(within(strategy).getByRole('button', { name: 'Show on diagram' })).toBeInTheDocument();

      // fixing the code clears the finding on the next parse
      fireEvent.change(editor, {
        target: {
          value: SWITCHING.replace(
            /switch[\s\S]*?\n {8}\}\n/,
            'return new HourlyFee().feeFor(hours);\n',
          ),
        },
      });
      await waitFor(() => expect(screen.queryByTestId('findings-count')).toBeNull());
      expect(
        within(screen.getByTestId('findings-panel')).getByTestId('findings-summary'),
      ).toHaveTextContent(/^No findings: 12 review rules checked \d+ types\.$/);
      stop();
    },
  );
});
