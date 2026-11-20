from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import relationship

from app.database import Base


class GrupoConversa(Base):
    __tablename__ = "grupos_conversa"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(100), nullable=False, index=True)
    descricao = Column(String(255), nullable=True)
    criador_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    data_criacao = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    criador = relationship("User", foreign_keys=[criador_id])
    participantes = relationship(
        "GrupoParticipante",
        back_populates="grupo",
        cascade="all, delete-orphan",
    )
    mensagens = relationship(
        "GrupoMensagem",
        back_populates="grupo",
        cascade="all, delete-orphan",
    )


class GrupoParticipante(Base):
    __tablename__ = "grupo_participantes"
    __table_args__ = (
        UniqueConstraint("grupo_id", "user_id", name="uq_grupo_participantes"),
    )

    id = Column(Integer, primary_key=True, index=True)
    grupo_id = Column(Integer, ForeignKey("grupos_conversa.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    data_entrada = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    grupo = relationship("GrupoConversa", back_populates="participantes")
    usuario = relationship("User", foreign_keys=[user_id])


class GrupoMensagem(Base):
    __tablename__ = "grupo_mensagens"

    id = Column(Integer, primary_key=True, index=True)
    grupo_id = Column(Integer, ForeignKey("grupos_conversa.id", ondelete="CASCADE"), nullable=False, index=True)
    autor_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    conteudo = Column(String(2000), nullable=False)
    data_envio = Column(DateTime(timezone=True), server_default=func.now(), nullable=False, index=True)

    grupo = relationship("GrupoConversa", back_populates="mensagens")
    autor = relationship("User", foreign_keys=[autor_id])
