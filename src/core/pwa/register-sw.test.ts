import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './register-sw';

describe('registerServiceWorker', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('registers at once when the page has already loaded (the provider mounts late)', () => {
    const register = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { serviceWorker: { register } });
    Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true });
    registerServiceWorker();
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('waits for load while the page is still loading', () => {
    const register = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { serviceWorker: { register } });
    Object.defineProperty(document, 'readyState', { value: 'loading', configurable: true });
    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    expect(register).toHaveBeenCalledWith('/sw.js');
  });
});
