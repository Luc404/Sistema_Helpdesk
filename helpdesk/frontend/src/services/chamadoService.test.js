import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/api';
import { chamadoService } from '../services/chamadoService';

vi.mock('../services/api', () => ({ api: { get: vi.fn() } }));

describe('chamadoService.listarPaginado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envia pagina e por_pagina e le o total do header', async () => {
    api.get.mockResolvedValue({
      data: [{ id: 1 }],
      headers: { 'x-total-count': '42' },
    });

    const resultado = await chamadoService.listarPaginado(2, 9, true);

    expect(api.get).toHaveBeenCalledWith('/tickets/detalhes', {
      params: { pagina: 2, por_pagina: 9 },
    });
    expect(resultado.total).toBe(42);
    expect(resultado.itens).toHaveLength(1);
  });

  it('usa a rota simplificada quando detalhado e falso', async () => {
    api.get.mockResolvedValue({ data: [], headers: {} });

    const resultado = await chamadoService.listarPaginado(1, 10);

    expect(api.get).toHaveBeenCalledWith('/tickets/', {
      params: { pagina: 1, por_pagina: 10 },
    });
    expect(resultado.total).toBe(0);
  });
});
