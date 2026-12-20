import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createCloudAuth,
  type AccessCheckResult,
  type BoardShareState,
  type CloudAuthDriver,
  type CloudSyncBackend,
  type CloudUser,
} from '../cloud';
import { CloudAccountMenu } from './CloudAccountMenu';
import { CloudAuthGate } from './CloudAuthGate';
import { ShareBoardDialog } from './ShareBoardDialog';
import { SharedBoardBanner } from './SharedBoardBanner';

afterEach(cleanup);

const OWNER: CloudUser = {
  id: 'u-1',
  email: 'owner@algokram.com',
  displayName: 'Rajneesh',
  avatarUrl: null,
};

function makeDriver(
  user: CloudUser | null,
  access: AccessCheckResult,
): CloudAuthDriver & { signInSpy: ReturnType<typeof vi.fn>; signOutSpy: ReturnType<typeof vi.fn> } {
  const signInSpy = vi.fn().mockResolvedValue(undefined);
  const signOutSpy = vi.fn().mockResolvedValue(undefined);
  return {
    signInSpy,
    signOutSpy,
    getUser: async () => user,
    checkAccess: async () => access,
    signInWithOAuth: signInSpy,
    signOut: signOutSpy,
    onAuthChange: () => () => {},
  };
}

describe('CloudAuthGate', () => {
  it('blocks unauthenticated users in owner_only mode and renders configured providers', async () => {
    const driver = makeDriver(null, { mode: 'owner_only', authenticated: false, allowed: false });
    const auth = createCloudAuth(driver, {
      defaultMode: 'owner_only',
      enabledProviders: ['google', 'github', 'linkedin_oidc', 'twitter'],
    });
    await auth.init();

    render(
      <CloudAuthGate auth={auth} appTitle="SysDraw">
        <div>Secret canvas</div>
      </CloudAuthGate>,
    );

    expect(screen.queryByText('Secret canvas')).not.toBeInTheDocument();
    expect(screen.getByTestId('cloud-auth-gate')).toBeInTheDocument();
    expect(screen.getByTestId('auth-provider-google')).toHaveTextContent('Continue with Google');
    expect(screen.getByTestId('auth-provider-linkedin_oidc')).toHaveTextContent(
      'Continue with LinkedIn',
    );
    expect(screen.getByTestId('auth-provider-twitter')).toHaveTextContent('Continue with X');

    fireEvent.click(screen.getByTestId('auth-provider-github'));
    await waitFor(() => expect(driver.signInSpy).toHaveBeenCalledWith('github', expect.any(String)));
    auth.dispose();
  });

  it('shows access-denied card for non-allowlisted accounts', async () => {
    const driver = makeDriver(OWNER, { mode: 'owner_only', authenticated: true, allowed: false });
    const auth = createCloudAuth(driver);
    await auth.init();

    render(
      <CloudAuthGate auth={auth} appTitle="SysDraw">
        <div>Secret canvas</div>
      </CloudAuthGate>,
    );

    expect(screen.getByTestId('cloud-auth-denied')).toHaveTextContent('owner@algokram.com');
    expect(screen.queryByText('Secret canvas')).not.toBeInTheDocument();
    auth.dispose();
  });

  it('renders children when allowed (or unconfigured)', async () => {
    const driver = makeDriver(OWNER, { mode: 'owner_only', authenticated: true, allowed: true });
    const auth = createCloudAuth(driver);
    await auth.init();

    render(
      <CloudAuthGate auth={auth} appTitle="SysDraw">
        <div>Secret canvas</div>
      </CloudAuthGate>,
    );

    expect(screen.getByText('Secret canvas')).toBeInTheDocument();
    auth.dispose();
  });
});

describe('CloudAccountMenu & ShareBoardDialog & SharedBoardBanner', () => {
  it('renders nothing when unconfigured and shows account dialog when allowed', async () => {
    const unconfigured = createCloudAuth(null);
    const { container, unmount } = render(<CloudAccountMenu auth={unconfigured} />);
    expect(container).toBeEmptyDOMElement();
    unmount();

    const driver = makeDriver(OWNER, { mode: 'owner_only', authenticated: true, allowed: true });
    const auth = createCloudAuth(driver);
    await auth.init();

    render(<CloudAccountMenu auth={auth} />);
    fireEvent.click(screen.getByTestId('cloud-account-btn'));
    expect(screen.getByTestId('cloud-account-dialog')).toHaveTextContent('owner@algokram.com');
    auth.dispose();
  });

  it('creates and revokes a read-only share link via ShareBoardDialog', async () => {
    const driver = makeDriver(OWNER, { mode: 'public', authenticated: true, allowed: true });
    const auth = createCloudAuth(driver);
    await auth.init();

    let shareState: BoardShareState | null = null;
    const beforePublish = vi.fn().mockResolvedValue(undefined);
    const backend = {
      getBoardShare: vi.fn(async () => shareState),
      setBoardShare: vi.fn(async (_u, _s, boardId, input) => {
        shareState = {
          boardId,
          isPublic: input.isPublic,
          shareSlug: input.shareSlug ?? shareState?.shareSlug ?? null,
        };
        return shareState;
      }),
    } as unknown as CloudSyncBackend;

    render(
      <ShareBoardDialog
        open
        onClose={() => {}}
        auth={auth}
        backend={backend}
        scope="sysdraw"
        appPrefix="/sysdraw"
        boardId="b1"
        boardName="Enterprise RAG"
        onBeforePublish={beforePublish}
      />,
    );

    await waitFor(() => expect(screen.getByTestId('share-enable-btn')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('share-enable-btn'));

    await waitFor(() => expect(screen.getByTestId('share-url-input')).toBeInTheDocument());
    expect(beforePublish).toHaveBeenCalledTimes(1);
    expect((screen.getByTestId('share-url-input') as HTMLInputElement).value).toMatch(
      /\/sysdraw\/share\/[a-z0-9]+$/,
    );

    fireEvent.click(screen.getByTestId('share-revoke-btn'));
    await waitFor(() => expect(screen.getByTestId('share-enable-btn')).toBeInTheDocument());
    auth.dispose();
  });

  it('renders SharedBoardBanner and triggers clone callback', () => {
    const onClone = vi.fn();
    render(
      <SharedBoardBanner
        boardName="URL Shortener"
        onClone={onClone}
        workspaceHref="/sysdraw"
      />,
    );
    expect(screen.getByTestId('shared-board-banner')).toHaveTextContent('URL Shortener');
    fireEvent.click(screen.getByTestId('clone-shared-board-btn'));
    expect(onClone).toHaveBeenCalledTimes(1);
  });
});
