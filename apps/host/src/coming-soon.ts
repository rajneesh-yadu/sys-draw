/** Placeholder for /javalab until the JavaLab app exists (J01). */
export function mount(el: HTMLElement): () => void {
  const page = document.createElement('main');
  page.setAttribute('data-testid', 'javalab-coming-soon');
  page.style.cssText =
    'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:12px;font-family:system-ui,sans-serif';
  const h1 = document.createElement('h1');
  h1.textContent = 'JavaLab — coming soon';
  h1.style.cssText = 'font-size:1.5rem;font-weight:600;margin:0';
  const p = document.createElement('p');
  p.textContent = 'Java, OOP, design patterns and low-level design, visually. Not built yet.';
  p.style.margin = '0';
  const back = document.createElement('a');
  back.href = '/sysdraw';
  back.textContent = '← Back to SysDraw';
  page.append(h1, p, back);
  el.append(page);
  return () => page.remove();
}
