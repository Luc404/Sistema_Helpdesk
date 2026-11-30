# ============================================
# MODEL DE TÉCNICO-SERVIÇO (tabela "tecnico_servicos")
# ============================================
# Associa técnicos aos serviços que atendem. Usado pelo gestor para
# definir aptidão e pela IA para rotear chamados automaticamente.

from sqlalchemy import Column, ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base


class TecnicoServico(Base):
    __tablename__ = "tecnico_servicos"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    servico_id = Column(Integer, ForeignKey("servicos.id"), nullable=False)

    __table_args__ = (
        UniqueConstraint("user_id", "servico_id", name="uq_tecnico_servicos_user_servico"),
    )

    user = relationship("User", back_populates="servicos_atendidos")
    servico = relationship("Servico", back_populates="tecnicos_habilitados")
