# ============================================
# SERVICE DE TICKET CÓPIA (regras de negócio)
# ============================================
# Gerencia os "usuários em cópia" de um chamado: adicionar, listar e remover.

from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.ticket_copia import TicketCopia
from app.models.user import User


def get_copia(db: Session, copia_id: int) -> TicketCopia:
    """Busca um registro de cópia pelo id; lança 404 se não existir."""
    # O "copia_id" é o id do REGISTRO na tabela ticket_copias, não o id
    # do usuário. São coisas diferentes: remover a cópia do usuário 5 no
    # ticket 12 usa o id do registro, não o 5.
    copia = db.query(TicketCopia).filter(TicketCopia.id == copia_id).first()

    if not copia:
        raise HTTPException(status_code=404, detail="Cópia Não Encontrada")

    return copia


def get_copias(db: Session, ticket_id: int) -> list[TicketCopia]:
    """Lista todas as cópias de um ticket."""
    # Filtra pelo ticket: é a lista de quem acompanha aquele chamado.
    return db.query(TicketCopia).filter(TicketCopia.ticket_id == ticket_id).all()


def add_copias(db: Session, ticket_id: int, user_ids: list[int]) -> list[TicketCopia]:
    """Adiciona usuários em cópia a um ticket (409 para duplicatas).

    Fluxo:
      1. Valida os usuários (404 se algum não existir).
      2. Recusa duplicatas neste ticket ou na própria lista enviada (409).
      3. Grava todas de uma vez com "add_all".
      4. Devolve a lista completa e já atualizada das cópias do chamado.
    """
    if not user_ids:
        return get_copias(db, ticket_id)

    encontrados = {uid for (uid,) in db.query(User.id).filter(User.id.in_(user_ids)).all()}
    if len(encontrados) != len(set(user_ids)):
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    ja_copiados = {
        copia.user_id
        for copia in db.query(TicketCopia).filter(
            TicketCopia.ticket_id == ticket_id, TicketCopia.user_id.in_(user_ids)
        ).all()
    }

    if ja_copiados or len(set(user_ids)) != len(user_ids):
        raise HTTPException(status_code=409, detail="Usuário já está em cópia neste ticket")

    db.add_all([TicketCopia(ticket_id=ticket_id, user_id=user_id) for user_id in user_ids])
    db.commit()

    return get_copias(db, ticket_id)


def remove_copia(db: Session, ticket_id: int, copia_id: int) -> None:
    """Remove uma cópia do ticket.

    O "copia_id" é o id do REGISTRO de cópia (tabela ticket_copias),
    não o id do usuário. Só remove se pertencer a "ticket_id" (404 senão).
    """
    copia = db.query(TicketCopia).filter(
        TicketCopia.id == copia_id, TicketCopia.ticket_id == ticket_id
    ).first()

    if not copia:
        raise HTTPException(status_code=404, detail="Cópia Não Encontrada")

    db.delete(copia)
    db.commit()
