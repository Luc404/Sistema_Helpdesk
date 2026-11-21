import { useEffect, useRef, useState } from 'react';
import { WS_BASE } from '../services/config';

const RECONEXAO_INICIAL_MS = 1000;
const RECONEXAO_MAXIMA_MS = 30000;

export const useChamadosTempoReal = () => {
  const [chamados, setChamados] = useState([]);
  const [conectado, setConectado] = useState(false);
  const [acessoNegado, setAcessoNegado] = useState(false);

  const socketRef = useRef(null);

  useEffect(() => {
    let cancelado = false;
    let temporizadorReconexao = null;
    let socket = null;
    let tentativas = 0;

    const abrirConexao = () => {
      if (cancelado) return;

      socket = new WebSocket(`${WS_BASE}/ws/tickets`);
      socketRef.current = socket;

      socket.onopen = () => {
        if (cancelado) return;
        tentativas = 0;
        setAcessoNegado(false);
        setConectado(true);
      };

      socket.onmessage = (evento) => {
        if (cancelado) return;

        try {
          const lista = JSON.parse(evento.data);
          if (Array.isArray(lista)) setChamados(lista);
        } catch {
          console.error('[useChamadosTempoReal] mensagem websocket inválida', evento.data);
        }
      };

      socket.onerror = () => {
        if (socket && socket.readyState !== WebSocket.CLOSED) socket.close();
      };

      socket.onclose = (evento) => {
        if (cancelado) return;

        setConectado(false);

        if (evento.code === 1008) {
          setAcessoNegado(true);
          return;
        }

        const espera = Math.min(RECONEXAO_MAXIMA_MS, RECONEXAO_INICIAL_MS * 2 ** tentativas);
        tentativas += 1;
        temporizadorReconexao = setTimeout(abrirConexao, espera);
      };
    };

    abrirConexao();

    return () => {
      cancelado = true;

      if (temporizadorReconexao) clearTimeout(temporizadorReconexao);
      if (socket) socket.close();
      socketRef.current = null;
    };
  }, []);

  return { chamados, conectado, acessoNegado };
};
