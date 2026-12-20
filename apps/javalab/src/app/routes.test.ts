import { describe, expect, it } from 'vitest';
import { basePath, boardIdFromPath, boardPath, shareSlugFromPath } from './routes';

describe('JavaLab routes', () => {
  it('knows whether it runs inside the host', () => {
    expect(basePath('/javalab')).toBe('/javalab');
    expect(basePath('/javalab/board/board_1')).toBe('/javalab');
    expect(basePath('/')).toBe('');
    expect(basePath('/javalabx')).toBe('');
  });
  it('reads and builds board URLs', () => {
    expect(boardIdFromPath('/javalab/board/board_1')).toBe('board_1');
    expect(boardIdFromPath('/board/board_1/')).toBe('board_1');
    expect(boardIdFromPath('/javalab')).toBeUndefined();
    expect(boardIdFromPath('/javalab/board/%E0%A4%A')).toBeUndefined();
    expect(boardPath('/javalab', 'board 1')).toBe('/javalab/board/board%201');
  });
  it('parses /share/<slug> URLs', () => {
    expect(shareSlugFromPath('/javalab/share/abc1234567')).toBe('abc1234567');
    expect(shareSlugFromPath('/share/AbC1234567/')).toBe('abc1234567');
    expect(shareSlugFromPath('/javalab/board/b1')).toBeUndefined();
    expect(shareSlugFromPath('/javalab/share/%E0%A4%A')).toBeUndefined();
  });
});
