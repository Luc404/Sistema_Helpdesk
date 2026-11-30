from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class MensagemTicket(Base):
    __tablename__ = "mensagens_tickets"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"), nullable=False, index=True)
    autor_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    autor_nome = Column(String(120), nullable=False)
    autor_tipo = Column(String(20), nullable=False)
    conteudo = Column(String(4000), nullable=False)
    data_envio = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    ticket = relationship("Ticket", back_populates="mensagens")
    autor = relationship("User")
