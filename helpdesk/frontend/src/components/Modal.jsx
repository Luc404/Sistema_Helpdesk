import { useEffect, useId, useRef } from 'react';

export const Modal = ({ titulo, onFechar, children }) => {
  const dialogoRef = useRef(null);
  const onFecharRef = useRef(onFechar);
  const tituloId = useId();

  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    const elementoAnterior = document.activeElement;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focaveis = () =>
      Array.from(
        dialogoRef.current?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) || [],
      );

    (focaveis()[0] || dialogoRef.current)?.focus();

    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        onFecharRef.current();
        return;
      }

      if (evento.key !== 'Tab') return;

      const elementos = focaveis();

      if (elementos.length === 0) {
        evento.preventDefault();
        dialogoRef.current?.focus();
        return;
      }

      const primeiro = elementos[0];
      const ultimo = elementos[elementos.length - 1];
      const atual = elementos.indexOf(document.activeElement);

      if (evento.shiftKey) {
        evento.preventDefault();
        (atual <= 0 ? ultimo : elementos[atual - 1]).focus();
      } else {
        evento.preventDefault();
        (atual === -1 || atual === elementos.length - 1
          ? primeiro
          : elementos[atual + 1]
        ).focus();
      }
    };

    window.addEventListener('keydown', aoTeclar);

    return () => {
      window.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = overflowAnterior;

      if (elementoAnterior instanceof HTMLElement) {
        elementoAnterior.focus();
      }
    };
  }, []);

  return (
    <>
      <div
        ref={dialogoRef}
        className="modal fade show d-block"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        onMouseDown={onFechar}
      >
        <div
          className="modal-dialog modal-dialog-centered modal-lg"
          role="document"
          onMouseDown={(evento) => evento.stopPropagation()}
        >
          <div className="modal-content">
            <div className="modal-header bg-secondary text-white">
              <h5 className="modal-title fw-bold" id={tituloId}>
                {titulo}
              </h5>
              <button
                type="button"
                className="btn-close btn-close-white"
                aria-label="Fechar"
                onClick={onFechar}
              ></button>
            </div>

            <div className="modal-body">{children}</div>
          </div>
        </div>
      </div>

      <div className="modal-backdrop fade show"></div>
    </>
  );
};
