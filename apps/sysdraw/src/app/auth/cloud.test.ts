import { describe, expect, it } from 'vitest';
import { initSysDrawCloud, shareSlugFromPath, sysdrawBasePath } from './cloud';

describe('SysDraw cloud helpers & share route parsing', () => {
  it('detects host prefix and parses /share/<slug> paths', () => {
    expect(sysdrawBasePath('/sysdraw')).toBe('/sysdraw');
    expect(sysdrawBasePath('/sysdraw/share/abc1234567')).toBe('/sysdraw');
    expect(sysdrawBasePath('/share/abc1234567')).toBe('');

    expect(shareSlugFromPath('/sysdraw/share/abc1234567')).toBe('abc1234567');
    expect(shareSlugFromPath('/share/AbC1234567/')).toBe('abc1234567');
    expect(shareSlugFromPath('/sysdraw')).toBeUndefined();
    expect(shareSlugFromPath('/sysdraw/share/%E0%A4%A')).toBeUndefined();
  });

  it('returns unconfigured auth controller when env vars are missing', async () => {
    const cloud = await initSysDrawCloud({});
    expect(cloud.backend).toBeNull();
    expect(cloud.auth.store.getState().status).toBe('unconfigured');
    cloud.auth.dispose();
  });
});
