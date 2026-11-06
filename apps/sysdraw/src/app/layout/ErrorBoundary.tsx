/**
 * S21: error boundaries around every shell region — the platform UI-kit boundary (M01), logging
 * as "[sysdraw] <region> crashed:".
 */
import { ErrorBoundary as PlatformErrorBoundary, type ErrorBoundaryProps } from '@repo/platform/ui';

export { ErrorFallback } from '@repo/platform/ui';

export function ErrorBoundary(props: Omit<ErrorBoundaryProps, 'app'>) {
  return <PlatformErrorBoundary app="sysdraw" {...props} />;
}
