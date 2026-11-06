import { describe, expect, it } from 'vitest';
import { mount } from './coming-soon';

describe('/javalab placeholder', () => {
  it('shows "coming soon" and unmounts cleanly', () => {
    const el = document.createElement('div');
    const unmount = mount(el);
    expect(el.textContent).toContain('JavaLab — coming soon');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/sysdraw');
    unmount();
    expect(el.childElementCount).toBe(0);
  });
});
