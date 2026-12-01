import { SidebarLayout } from './SidebarLayout';
import { useCallback } from 'react';
import { useRequisicao } from '../hooks/useRequisicao';
import { usuarioService } from '../services/usuarioService';
import { servicoService } from '../services/servicoService';

const Estrelas = ({ nota, total }) => {
  const valor = nota || 0;
  return (
    <div className="d-flex align-items-center gap-2">
      <div className="text-warning" aria-label={`Média ${valor} de 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={`bi ${i <= Math.round(valor) ? 'bi-star-fill' : 'bi-star'}`}></i>
        ))}
      </div>
      <span className="small text-muted">
        {nota ? `${nota.toFixed(1)} (${total})` : 'Sem avaliações'}
      </span>
    </div>
  );
};

export const EquipeAdmin = () => {
  const carregarEquipe = useCallback(() => usuarioService.equipe(), []);
  const carregarServicos = useCallback(() => servicoService.listar(), []);
  const { dados: equipe, carregando, erro } = useRequisicao(carregarEquipe);
  const { dados: servicos } = useRequisicao(carregarServicos);

  const nomeServico = new Map((servicos || []).map((s) => [s.id, s.nome]));

  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="mb-3">
          <span className="page-title-pill">Equipe</span>
          <p className="text-muted mt-2 mb-0">
            Acompanhe técnicos, carga de chamados e avaliações dos solicitantes.
          </p>
        </div>

        {carregando && <p className="text-muted">Carregando equipe...</p>}
        {erro && <div className="alert alert-danger">{erro}</div>}

        {!carregando && !erro && (
          <div className="row g-3">
            {(equipe || []).map((tec) => (
              <div key={tec.id} className="col-12 col-xl-6">
                <div className="card shadow-sm h-100">
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <h5 className="mb-1">{tec.nome}</h5>
                        <div className="text-muted small">{tec.email}</div>
                        {tec.area_atuacao && <div className="small text-muted">{tec.area_atuacao}</div>}
                      </div>
                      <span className={`badge ${tec.status === 'ATIVO' ? 'text-bg-success' : 'text-bg-secondary'}`}>
                        {tec.status}
                      </span>
                    </div>

                    <div className="row g-2 my-2">
                      <div className="col-4">
                        <div className="border rounded p-2 text-center">
                          <div className="fw-bold fs-5">{tec.total_chamados}</div>
                          <div className="small text-muted">Total</div>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="border rounded p-2 text-center">
                          <div className="fw-bold fs-5 text-success">{tec.chamados_concluidos}</div>
                          <div className="small text-muted">Concluídos</div>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="border rounded p-2 text-center">
                          <div className="fw-bold fs-5 text-warning">{tec.chamados_pendentes}</div>
                          <div className="small text-muted">Pendentes</div>
                        </div>
                      </div>
                    </div>

                    <div className="mb-2">
                      <div className="small fw-semibold mb-1">Avaliações</div>
                      <Estrelas nota={tec.media_avaliacao} total={tec.total_avaliacoes} />
                      <div className="mt-2">
                        {[5, 4, 3, 2, 1].map((n) => {
                          const qtd = tec.distribuicao_avaliacoes?.[String(n)] || 0;
                          const pct = tec.total_avaliacoes ? (qtd / tec.total_avaliacoes) * 100 : 0;
                          return (
                            <div key={n} className="d-flex align-items-center gap-2 small mb-1">
                              <span style={{ width: 42 }}>{n} <i className="bi bi-star-fill text-warning"></i></span>
                              <div className="progress flex-grow-1" style={{ height: 8 }}>
                                <div className="progress-bar bg-warning" style={{ width: `${pct}%` }}></div>
                              </div>
                              <span className="text-muted" style={{ width: 24 }}>{qtd}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="small text-muted mb-2">
                      <strong>Serviços:</strong>{' '}
                      {(tec.servicos_ids || []).length
                        ? tec.servicos_ids.map((id) => nomeServico.get(id) || `#${id}`).join(', ')
                        : 'Nenhum serviço atribuído'}
                    </div>

                    {(tec.avaliacoes_recentes || []).length > 0 && (
                      <div>
                        <div className="small fw-semibold mb-1">Comentários recentes</div>
                        {tec.avaliacoes_recentes.map((av) => (
                          <div key={av.ticket_id} className="border rounded p-2 mb-1 small">
                            <div className="d-flex justify-content-between">
                              <span className="text-warning">
                                {'★'.repeat(av.nota)}{'☆'.repeat(5 - av.nota)}
                              </span>
                              <span className="text-muted">#{av.ticket_id}</span>
                            </div>
                            <div className="text-muted">{av.ticket_titulo}</div>
                            {av.comentario && <div>{av.comentario}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {!equipe?.length && <p className="text-muted">Nenhum técnico cadastrado.</p>}
          </div>
        )}
      </div>
    </SidebarLayout>
  );
};
