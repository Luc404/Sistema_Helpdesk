import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NaoEncontrado } from '../pages/NaoEncontrado';

afterEach(cleanup);

describe('NaoEncontrado', () => {
  it('mostra o titulo da pagina inexistente', () => {
    render(
      <MemoryRouter>
        <NaoEncontrado />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir para o login' }).getAttribute('href')).toBe('/');
  });
});
