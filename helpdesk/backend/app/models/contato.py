from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import relationship

from app.database import Base


class Contato(Base):
    __tablename__ = "contatos"
    __table_args__ = (
        UniqueConstraint("user_id", "contato_id", name="uq_contatos_usuario_contato"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    contato_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    apelido = Column(String(80), nullable=True)
    data_criacao = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    dono = relationship("User", foreign_keys=[user_id])
    contato = relationship("User", foreign_keys=[contato_id])
