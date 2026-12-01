# ============================================
# SCHEMAS DE TICKET
# ============================================
# Formato de entrada e saída dos chamados (tickets).
# O model correspondente está em app/models/ticket.py.
# Os enums StatusEnum e PrioridadeEnum são importados de lá para que
# o frontend receba exatamente os mesmos valores usados no banco.

from pydantic import BaseModel, Field
from typing import Literal, Optional
from datetime import datetime
from app.models.ticket import StatusEnum, PrioridadeEnum
from app.schemas.partial import PartialUpdate


TipoProblema = Literal["duvida", "defeito"]
NivelChamado = Literal["N1", "N2", "N3"]


class TicketCreate(BaseModel):
    """Dados enviados ao abrir um chamado.

    O cliente_id NÃO é enviado aqui: ele vem do usuário autenticado
    (current_user) dentro do service.
    """
    titulo: str = Field(..., min_length=3, max_length=200)  # Resumo em uma linha
    descricao: str = Field(..., min_length=5, max_length=5000)  # Detalhamento
    servico_id: int                  # Serviço solicitado
    subservico_id: Optional[int] = None  # Especificação do serviço
    unidade_id: int                  # Unidade relacionada ao chamado
    tipo_problema: TipoProblema      # "duvida" ou "defeito"
    requer_aprovacao_hardware: bool = False     # Troca de hardware precisa de gestor


class TicketUpdate(PartialUpdate):
    """Dados permitidos ao editar um chamado (update parcial seguro)."""
    titulo: Optional[str] = Field(default=None, min_length=3, max_length=200)  # Novo título
    descricao: Optional[str] = Field(default=None, min_length=5, max_length=5000)  # Nova descrição
    status: Optional[StatusEnum] = None   # Nova etapa do atendimento
    servico_id: Optional[int] = None      # Reatribui o serviço
    subservico_id: Optional[int] = None  # Reatribui o subserviço
    unidade_id: Optional[int] = None      # Reatribui a unidade
    tipo_problema: Optional[TipoProblema] = None  # "duvida" ou "defeito"
    tecnico_id: Optional[int] = None      # Define quem vai atender


class NivelUpdate(BaseModel):
    """Correção manual do nível por técnico ou administrador."""
    nivel: NivelChamado



class TicketResponse(BaseModel):
    """Formato retornado pela API para chamados."""
    id: int                    # Identificador do chamado
    titulo: str                # Resumo do problema
    descricao: str             # Detalhamento do problema
    status: StatusEnum         # Etapa atual do atendimento
    prioridade: PrioridadeEnum # Urgência definida pela IA/fallback
    tipo_problema: TipoProblema  # "duvida" ou "defeito"
    data_criacao: datetime     # Quando o chamado foi aberto
    data_atualizacao: datetime # Última alteração de conteúdo ou status
    cliente_id: int            # Quem abriu (vem do token, não do body)
    tecnico_id: Optional[int] = None  # Técnico responsável (pode ser nulo)
    servico_id: int            # Serviço solicitado
    subservico_id: Optional[int] = None  # Subserviço/especificação
    unidade_id: int            # Unidade relacionada
    prioridade_ia: Optional[bool] = None                  # A IA definiu?
    prioridade_confianca: Optional[float] = None          # 0.0 a 1.0
    prioridade_justificativa: Optional[str] = None        # Explicação curta
    prioridade_origem: Optional[str] = None               # IA, HIBRIDA, REGRA ou MANUAL
    prioridade_classificada_em: Optional[datetime] = None # Quando foi classificada
    nivel: Optional[NivelChamado] = None                  # N1, N2 ou N3
    nivel_confianca: Optional[float] = None               # 0.0 a 1.0
    nivel_justificativa: Optional[str] = None             # Explicação curta
    nivel_origem: Optional[str] = None                    # IA, HIBRIDA, REGRA ou MANUAL
    nivel_classificado_em: Optional[datetime] = None      # Quando foi classificado
    resposta_ia: Optional[str] = None
    resolvido_pela_ia: bool = False
    resolucao_validada: bool = False
    resolucao_validada_em: Optional[datetime] = None
    validada_por_id: Optional[int] = None
    feedback_resolucao: Optional[str] = None
    requer_aprovacao_hardware: bool = False
    aprovacao_hardware: Optional[str] = None
    aprovacao_hardware_justificativa: Optional[str] = None
    aprovado_por_id: Optional[int] = None
    aprovado_em: Optional[datetime] = None
    avaliacao_nota: Optional[int] = None
    avaliacao_comentario: Optional[str] = None
    avaliacao_em: Optional[datetime] = None

    class Config:
        # Permite montar o schema a partir de um objeto do SQLAlchemy
        # (o model Ticket) em vez de um dicionário.
        from_attributes = True


class TicketDetalheResponse(BaseModel):
    """Formato usado pelas telas que precisam exibir NOMES e não ids.

    Motivo: TicketResponse devolve apenas os ids (cliente_id, servico_id,
    unidade_id), mas as tabelas do frontend mostram "Nome do serviço",
    "Usuário" e "Unidade". Esta versão já resolve os ids para texto,
    evitando que o frontend precise fazer N requisições para montar a lista.
    """
    # Dados do chamado (idênticos ao TicketResponse)
    id: int                    # Identificador do chamado
    titulo: str                # Resumo do problema
    descricao: str             # Detalhamento do problema
    status: StatusEnum         # Etapa atual do atendimento
    prioridade: PrioridadeEnum # Urgência do chamado
    tipo_problema: TipoProblema  # "duvida" ou "defeito"
    data_criacao: datetime     # Quando o chamado foi aberto
    data_atualizacao: datetime # Última alteração

    # Ids (úteis para Links e para o PUT de status)
    cliente_id: int                  # Quem abriu
    tecnico_id: Optional[int] = None # Técnico responsável
    servico_id: int                  # Serviço solicitado
    subservico_id: Optional[int] = None  # Subserviço/especificação
    unidade_id: int                  # Unidade relacionada

    # Nomes resolvidos pelo backend (evitam N requisições no frontend)
    cliente_nome: str                   # Nome de quem abriu
    cliente_setor_id: Optional[int] = None
    cliente_setor: Optional[str] = None # Setor/departamento de quem abriu (nulo se não tiver)
    cliente_setor_gerente_id: Optional[int] = None
    tecnico_nome: Optional[str] = None  # Nome do técnico (nulo se não atribuído)
    servico_nome: str                   # Nome do serviço
    subservico_nome: Optional[str] = None  # Nome do subserviço
    unidade_nome: str                   # Nome da unidade

    # Auditoria da prioridade definida automaticamente
    prioridade_ia: Optional[bool] = None
    prioridade_confianca: Optional[float] = None
    prioridade_justificativa: Optional[str] = None
    prioridade_origem: Optional[str] = None
    prioridade_classificada_em: Optional[datetime] = None
    nivel: Optional[NivelChamado] = None
    nivel_confianca: Optional[float] = None
    nivel_justificativa: Optional[str] = None
    nivel_origem: Optional[str] = None
    nivel_classificado_em: Optional[datetime] = None
    resposta_ia: Optional[str] = None
    resolvido_pela_ia: bool = False
    resolucao_validada: bool = False
    resolucao_validada_em: Optional[datetime] = None
    validada_por_id: Optional[int] = None
    feedback_resolucao: Optional[str] = None
    requer_aprovacao_hardware: bool = False
    aprovacao_hardware: Optional[str] = None
    aprovacao_hardware_justificativa: Optional[str] = None
    aprovado_por_id: Optional[int] = None
    aprovado_em: Optional[datetime] = None

    # Avaliação do atendimento (1 a 5 estrelas) feita após a validação.
    avaliacao_nota: Optional[int] = None
    avaliacao_comentario: Optional[str] = None
    avaliacao_em: Optional[datetime] = None
