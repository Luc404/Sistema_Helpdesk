import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Modal } from '../components/Modal';

afterEach(cleanup);

describe('Modal', () => {
  it('anuncia o titulo e mantem o foco dentro da caixa', () => {
    render(
      <Modal titulo="Chamados" onFechar={() => {}}>
        <button type="button">Conteudo</button>
      </Modal>,
    );

    const dialogo = screen.getByRole('dialog');
    const fechar = screen.getByRole('button', { name: 'Fechar' });
    const conteudo = screen.getByRole('button', { name: 'Conteudo' });

    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(dialogo.getAttribute('aria-labelledby'))?.textContent).toBe('Chamados');
    expect(document.activeElement).toBe(fechar);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(conteudo);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(fechar);
  });

  it('fecha com Escape', () => {
    const onFechar = vi.fn();

    render(
      <Modal titulo="Chamados" onFechar={onFechar}>
        <p>Conteudo</p>
      </Modal>,
    );

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onFechar).toHaveBeenCalledTimes(1);
  });
});
