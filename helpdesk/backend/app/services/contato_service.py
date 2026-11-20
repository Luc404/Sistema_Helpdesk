from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.contato import Contato
from app.models.user import StatusEnum, User
from app.schemas.contato_schema import ContatoCreate


def _valor_enum(valor):
    return valor.value if hasattr(valor, "value") else str(valor)


def _serializar(contato: Contato) -> dict:
    return {
        "id": contato.id,
        "contato_id": contato.contato.id,
        "nome": contato.contato.nome,
        "email": contato.contato.email,
        "role": _valor_enum(contato.contato.role),
        "apelido": contato.apelido,
        "data_criacao": contato.data_criacao,
    }


def listar_contatos(db: Session, usuario: User) -> list[dict]:
    contatos = (
        db.query(Contato)
        .join(User, Contato.contato_id == User.id)
        .filter(Contato.user_id == usuario.id)
        .order_by(User.nome.asc(), User.email.asc())
        .all()
    )
    return [_serializar(contato) for contato in contatos]


def adicionar_contato(db: Session, usuario: User, data: ContatoCreate) -> dict:
    email = data.email.strip().lower()

    if email == usuario.email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode adicionar a si mesmo como contato.",
        )

    contato_usuario = (
        db.query(User)
        .filter(
            func.lower(User.email) == email,
            User.status == StatusEnum.ATIVO,
        )
        .first()
    )

    if not contato_usuario:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nenhum usuário ativo foi encontrado com esse e-mail.",
        )

    existe = (
        db.query(Contato)
        .filter(Contato.user_id == usuario.id, Contato.contato_id == contato_usuario.id)
        .first()
    )

    if existe:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esse usuário já está na sua lista de contatos.",
        )

    contato = Contato(
        user_id=usuario.id,
        contato_id=contato_usuario.id,
        apelido=data.apelido,
    )
    db.add(contato)
    db.commit()
    db.refresh(contato)
    return _serializar(contato)


def remover_contato(db: Session, usuario: User, contato_id: int) -> dict:
    contato = (
        db.query(Contato)
        .filter(Contato.id == contato_id, Contato.user_id == usuario.id)
        .first()
    )

    if not contato:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contato não encontrado.",
        )

    db.delete(contato)
    db.commit()
    return {"mensagem": "Contato removido."}
