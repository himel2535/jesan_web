import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '../../../test/utils';
import { OfflineBanner } from './offline-banner';
import { OFFLINE_FALLBACK, type OfflineContextValue } from './offline-context';

const state = vi.hoisted(() => ({ value: null as unknown as OfflineContextValue }));
vi.mock('./provider', () => ({ useOffline: () => state.value }));

function show(patch: Partial<OfflineContextValue>) {
  state.value = { ...OFFLINE_FALLBACK, ...patch };
  return renderWithIntl(<OfflineBanner />);
}

describe('OfflineBanner: is this device ready to work with no connection?', () => {
  it('says the pages are being kept, and stays quiet once they are', () => {
    const { unmount } = show({
      readiness: { state: 'preparing', missing: [], justReady: false },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Keep the app open and stay online');
    unmount();

    const quiet = show({ readiness: { state: 'ready', missing: [], justReady: false } });
    expect(quiet.container).toBeEmptyDOMElement();
  });

  it('says it is ready, once, just after it became so', () => {
    show({ readiness: { state: 'ready', missing: [], justReady: true } });
    expect(screen.getByRole('status')).toHaveTextContent('Ready for offline work');
  });

  it('names the pages not kept, with why, and can save again', async () => {
    const prepare = vi.fn();
    show({
      prepare,
      readiness: {
        state: 'incomplete',
        missing: [{ path: '/b/cement/sales/new', status: 401 }, { path: '/b/cement/outbox' }],
        justReady: false,
      },
    });
    const bar = screen.getByRole('status');
    expect(bar).toHaveTextContent('2 pages are not saved for offline work yet');
    expect(bar).toHaveTextContent('/sales/new (401)');
    await userEvent.click(screen.getByRole('button', { name: 'Save again' }));
    expect(prepare).toHaveBeenCalledOnce();
  });

  it('with no connection, offline wins over the readiness message', () => {
    show({
      isOnline: false,
      readiness: { state: 'incomplete', missing: [{ path: '/x' }], justReady: false },
    });
    expect(screen.getByRole('status')).toHaveTextContent('You are offline');
  });
});
