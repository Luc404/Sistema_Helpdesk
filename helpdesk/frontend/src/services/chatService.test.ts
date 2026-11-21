import { describe, expect, it } from 'vitest';
import { websocketUrl } from '../services/chatService';

describe('websocketUrl', () => {
  it('nao envia token na query e mantem o grupo', () => {
    const url = new URL(websocketUrl(12));

    expect(url.pathname.endsWith('/ws/chat')).toBe(true);
    expect(url.searchParams.has('token')).toBe(false);
    expect(url.searchParams.get('grupo_id')).toBe('12');
  });
});
