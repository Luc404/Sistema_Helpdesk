import { beforeEach, describe, expect, it } from 'vitest';
import { authStorage } from '../services/authStorage';

describe('authStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('guarda apenas o perfil do usuario', () => {
    const usuario = { id: 7, role: 'TECNICO' };

    authStorage.save(usuario);

    expect(authStorage.getUser()).toEqual(usuario);
    expect(authStorage.getToken()).toBeNull();
  });

  it('remove o token legado ao limpar a sessao', () => {
    localStorage.setItem('helpdesk_token', 'antigo');
    authStorage.save({ id: 1 });

    authStorage.clear();

    expect(localStorage.getItem('helpdesk_token')).toBeNull();
    expect(localStorage.getItem('helpdesk_user')).toBeNull();
  });
});
