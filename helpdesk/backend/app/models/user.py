# ============================================
# MODEL DE USUÁRIO (tabela "users")
# ============================================
# Define a estrutura da tabela de usuários do sistema.
# Cada usuário pode ser USUARIO (abre chamados) ou TECNICO (atende chamados),
# e pode pertencer a uma unidade (ex.: Matriz, Filial).

import enum
from sqlalchemy import Column, Integer, String, Enum as SQLEnum, DateTime, Date, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base
from datetime import datetime, timezone


class StatusEnum(str, enum.Enum):
    """Situação da conta do usuário."""
    ATIVO = "ATIVO"      # Pode acessar o sistema
    INATIVO = "INATIVO"  # Conta desativada


class RoleEnum(str, enum.Enum):
    """Papel (permissão) do usuário no sistema.

    ADMIN é o perfil mais alto: a conta fixa autenticada pela "chave mestre"
    (POST /auth/master-key). O ADMIN gerencia setores, unidades e usuários
    (papel que antes era do TÉCNICO) e acompanha todos os chamados em tempo
    real pelo painel /ws/tickets.
    """
    USUARIO = "USUARIO"  # Apenas abre/acompanha chamados
    TECNICO = "TECNICO"  # Atende e gerencia chamados e serviços
    ADMIN = "ADMIN"      # Administrador: gerencia setores, unidades e usuários


class User(Base):
    # Nome real da tabela no banco. Precisa casar com as ForeignKey
    # apontadas para "users.id" nos outros models.
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)              # Identificador único
    nome = Column(String, nullable=False)                           # Nome completo
    data_nascimento = Column(Date, nullable=True)                   # Data de nascimento (opcional)
    email = Column(String, unique=True, index=True, nullable=False) # E-mail único (login)
    senha = Column(String, nullable=False)                          # Hash da senha (nunca texto puro)
    # Situação da conta: ATIVO entra no sistema, INATIVO é bloqueado.
    # O name="user_status" dá um nome único ao tipo enum no PostgreSQL.
    status = Column(SQLEnum(StatusEnum, name="user_status"), default=StatusEnum.ATIVO, nullable=False)
    # Nível de permissão. USUARIO abre e acompanha chamados;
    # TECNICO também edita chamados, serviços e unidades.
    role = Column(SQLEnum(RoleEnum, name="user_role"), default=RoleEnum.USUARIO, nullable=False)
    sessao_version = Column(Integer, nullable=False, default=0, server_default="0")
    # Data/hora de criação com fuso horário (UTC por padrão).
    data_criacao = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Chave estrangeira: unidade (local físico) a qual o usuário pertence.
    # O service (create_user) preenche a "Matriz" quando nada é informado,
    # para que todo usuário saiba de qual local o chamado foi aberto.
    unidade_id = Column(Integer, ForeignKey("unidades.id"), nullable=True)
    # Chave estrangeira: setor/departamento do usuário (opcional).
    setor_id = Column(Integer, ForeignKey("setores.id"), nullable=True)
    # Área de atuação do técnico: serviço no qual ele realiza atendimentos.
    # Definida pelo ADMIN no convite (string curta para não exigir nova tabela).
    area_atuacao = Column(String(120), nullable=True)

    # Relacionamentos (apenas para consultas no ORM):
    # Depende de parâmetros extras (foreign_keys) pois Tickets tem duas FKs para users.
    chamados_criados = relationship(
        "Ticket", back_populates="cliente", foreign_keys="Ticket.cliente_id"
    )
    chamados_atribuidos = relationship(
        "Ticket", back_populates="tecnico", foreign_keys="Ticket.tecnico_id"
    )
    unidade = relationship("Unidade", back_populates="usuarios")
    setor = relationship("Setor", back_populates="usuarios", foreign_keys=[setor_id])
    # Cópias de ticket nas quais o usuário foi marcado.
    copias_ticket = relationship(
        "TicketCopia", back_populates="user", foreign_keys="TicketCopia.user_id"
    )
    servicos_atendidos = relationship(
        "TecnicoServico", back_populates="user", cascade="all, delete-orphan"
    )
    # Tokens de redefinição de senha pertencentes a este usuário.
    # Permite listar/revogar os tokens direto pelo usuário, sem consultar
    # a tabela password_reset_tokens (ver password_reset_token_service.py).
    tokens_recuperacao = relationship(
        "PasswordResetToken", back_populates="user", cascade="all, delete-orphan"
    )