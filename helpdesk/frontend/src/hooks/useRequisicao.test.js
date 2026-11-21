import { describe, expect, it } from 'vitest';
import { extrairErro } from '../hooks/useRequisicao';

describe('extrairErro', () => {
  it('preserva o detail do FastAPI', () => {
    const erro = { response: { data: { detail: 'E-mail ja cadastrado.' } } };

    expect(extrairErro(erro)).toBe('E-mail ja cadastrado.');
  });

  it('e idempotente', () => {
    const erro = { response: { data: { detail: 'Servico indisponivel.' } } };

    expect(extrairErro(extrairErro(erro))).toBe('Servico indisponivel.');
  });

  it('aproveita mensagens de situacao', () => {
    const erro = { response: { data: { valido: false, mensagem: 'Token expirado.' } } };

    expect(extrairErro(erro)).toBe('Token expirado.');
  });
});
