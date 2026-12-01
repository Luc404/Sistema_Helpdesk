# ============================================
# MODEL DE TICKET (tabela "tickets")
# ============================================
# Representa um chamado de suporte aberto por um usuário.
# Contém o problema/solicitação, status, prioridade, tipo e os envolvidos
# (cliente que abriu, técnico responsável, serviço e unidade relacionados).

import enum
from sqlalchemy import (
    Boolean,
    Column,
    Integer,
    String,
    ForeignKey,
    Enum as SQLEnum,
    Float,
    Text,
    DateTime,
)
from sqlalchemy.orm import relationship
from app.database import Base
from datetime import datetime, timezone


class StatusEnum(str, enum.Enum):
    """Etapa em que o chamado se encontra."""
    ABERTO = "ABERTO"                    # Aberto, aguardando atendimento
    EM_ANDAMENTO = "EM_ANDAMENTO"        # Aguardando validação do solicitante
    CONCLUIDO = "CONCLUIDO"              # Concluído após o solicitante validar
    CANCELADO = "CANCELADO"              # Cancelado


class PrioridadeEnum(str, enum.Enum):
    """Nível de urgência do chamado."""
    BAIXA = "BAIXA"  # Pode esperar na fila
    MEDIA = "MEDIA"  # Urgência normal (é o padrão da API)
    ALTA = "ALTA"    # Precisa de atendimento rápido


class NivelEnum(str, enum.Enum):
    """Nível de complexidade/atendimento do chamado."""
    N1 = "N1"  # Resolvível com orientação automática
    N2 = "N2"  # Exige atendimento técnico (hardware/complexidade)
    N3 = "N3"  # Acesso especializado/restrito


class Ticket(Base):
    # Nome real da tabela no banco.
    __tablename__ = "tickets"

    id = Column(Integer, primary_key=True, index=True)   # Identificador único
    titulo = Column(String, nullable=False)              # Título/resumo do chamado
    descricao = Column(Text, nullable=False)             # Descrição detalhada do problema
    # Etapa atual do atendimento. Aberta como ABERTO e só muda via
    # PUT /tickets/{id}, rota restrita ao perfil TÉCNICO.
    # O name="ticket_status" evita conflito com o enum de user.py no PostgreSQL.
    status = Column(SQLEnum(StatusEnum, name="ticket_status"), default=StatusEnum.ABERTO, nullable=False)
    # Urgência definida automaticamente pela IA (ou pelo fallback de regras).
    prioridade = Column(SQLEnum(PrioridadeEnum, name="ticket_prioridade"), default=PrioridadeEnum.MEDIA, nullable=False)

    # Auditoria da classificação automática. Os campos são anuláveis para
    # que chamados criados antes desta funcionalidade continuem válidos.
    prioridade_ia = Column(Boolean, nullable=True, default=False)
    prioridade_confianca = Column(Float, nullable=True)
    prioridade_justificativa = Column(Text, nullable=True)
    prioridade_origem = Column(String(20), nullable=True)
    prioridade_classificada_em = Column(DateTime(timezone=True), nullable=True)

    # Nível de atendimento definido automaticamente na abertura (N1/N2/N3).
    # Fica como texto para não exigir a criação de um enum no PostgreSQL
    # em bancos que já existiam antes desta funcionalidade.
    nivel = Column(String(2), nullable=True)
    nivel_confianca = Column(Float, nullable=True)
    nivel_justificativa = Column(Text, nullable=True)
    nivel_origem = Column(String(20), nullable=True)
    nivel_classificado_em = Column(DateTime(timezone=True), nullable=True)

    resposta_ia = Column(Text, nullable=True)
    resolvido_pela_ia = Column(Boolean, nullable=False, default=False, server_default="0")
    resolucao_validada = Column(Boolean, nullable=False, default=False, server_default="0")
    resolucao_validada_em = Column(DateTime(timezone=True), nullable=True)
    validada_por_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    feedback_resolucao = Column(Text, nullable=True)
    requer_aprovacao_hardware = Column(Boolean, nullable=False, default=False, server_default="0")
    aprovacao_hardware = Column(String(20), nullable=True)
    aprovacao_hardware_justificativa = Column(Text, nullable=True)
    aprovado_por_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    aprovado_em = Column(DateTime(timezone=True), nullable=True)

    # Avaliação do atendimento feita pelo solicitante após a validação.
    # A nota vai de 1 a 5 estrelas e é atribuída ao técnico do chamado.
    avaliacao_nota = Column(Integer, nullable=True)
    avaliacao_comentario = Column(Text, nullable=True)
    avaliacao_em = Column(DateTime(timezone=True), nullable=True)

    # Datas de criação e de última atualização (devem ser usadas no update).
    data_criacao = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    data_atualizacao = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Chaves estrangeiras:
    # - cliente_id: quem abriu o chamado (obrigatório).
    # - tecnico_id: técnico responsável (opcional — definido ao assumir).
    # - servico_id: serviço solicitado (obrigatório).
    # - unidade_id: unidade relacionada ao chamado (obrigatório).
    cliente_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    tecnico_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    servico_id = Column(Integer, ForeignKey("servicos.id"), nullable=False)
    subservico_id = Column(Integer, ForeignKey("subservicos.id"), nullable=True)
    unidade_id = Column(Integer, ForeignKey("unidades.id"), nullable=False)
    tipo_problema = Column(String, nullable=False)  # "duvida" ou "defeito"

    # Relacionamentos do ORM (back_populates casa com os models de origem).
    cliente = relationship("User", foreign_keys=[cliente_id], back_populates="chamados_criados")
    tecnico = relationship("User", foreign_keys=[tecnico_id], back_populates="chamados_atribuidos")
    servico = relationship("Servico", back_populates="tickets")
    subservico = relationship("Subservico", back_populates="tickets")
    unidade = relationship("Unidade", back_populates="tickets")
    # Cópias (usuários em cópia): se o ticket for apagado, as cópias são apagadas junto.
    copias = relationship("TicketCopia", cascade="all, delete-orphan")
    mensagens = relationship("MensagemTicket", cascade="all, delete-orphan")
    validada_por = relationship("User", foreign_keys=[validada_por_id])
    aprovado_por = relationship("User", foreign_keys=[aprovado_por_id])