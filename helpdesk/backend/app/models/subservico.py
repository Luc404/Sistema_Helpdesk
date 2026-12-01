# ============================================
# MODEL DE SUBSERVIÇO (tabela "subservicos")
# ============================================
# Especificação de um serviço. Ex.: serviço "Suporte de TI" pode ter
# subserviços "Instalação de software", "Problema de rede", etc.
# O chamado pode ser vinculado a um subserviço para detalhar o pedido.

from sqlalchemy import Column, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class Subservico(Base):
    __tablename__ = "subservicos"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String, nullable=False)
    descricao = Column(String, nullable=True)
    servico_id = Column(Integer, ForeignKey("servicos.id"), nullable=False)

    servico = relationship("Servico", back_populates="subservicos")
    tickets = relationship("Ticket", back_populates="subservico")
