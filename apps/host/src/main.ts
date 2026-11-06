/** Host entry: pick the app for this URL and mount it into #root. */
import { ROUTES } from './apps';
import { resolveRoute } from './routes';

const root = document.getElementById('root');
if (!root) throw new Error('#root element missing from index.html');
root.style.height = '100%';
document.documentElement.style.height = '100%';
document.body.style.height = '100%';
document.body.style.margin = '0';

const resolved = resolveRoute(window.location.pathname, ROUTES);
if (resolved.kind === 'redirect') {
  window.location.replace(`${resolved.to}${window.location.search}${window.location.hash}`);
} else {
  document.title = resolved.route.title;
  void resolved.route
    .load()
    .then((app) => app.mount(root))
    .catch((e: unknown) => {
      console.error(`[host] Could not start ${resolved.route.title}:`, e);
      root.textContent = `${resolved.route.title} failed to load.`;
    });
}
