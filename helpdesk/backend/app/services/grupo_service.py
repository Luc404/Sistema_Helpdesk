from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.grupo_conversa import GrupoConversa, GrupoMensagem, GrupoParticipante
from app.models.user import StatusEnum, User
from app.schemas.chat_schema import MensagemChatCreate
from app.schemas.grupo_schema import GrupoCreate, ParticipanteEmail

LIMITE_MENSAGENS = 100


def _valor_enum(valor):
    return valor.value if hasattr(valor, "value") else str(valor)


def _serializar_participante(participante: GrupoParticipante) -> dict:
    return {
        "id": participante.id,
        "user_id": participante.usuario.id,
        "nome": participante.usuario.nome,
        "email": participante.usuario.email,
        "role": _valor_enum(participante.usuario.role),
    }


def _serializar_grupo(grupo: GrupoConversa) -> dict:
    return {
        "id": grupo.id,
        "nome": grupo.nome,
        "descricao": grupo.descricao,
        "criador_id": grupo.criador_id,
        "criador_nome": grupo.criador.nome,
        "data_criacao": grupo.data_criacao,
        "participantes": [
            _serializar_participante(participante)
            for participante in sorted(
                grupo.participantes,
                key=lambda item: (item.usuario.nome.lower(), item.usuario.email.lower()),
            )
        ],
    }


def _serializar_mensagem(mensagem: GrupoMensagem) -> dict:
    return {
        "id": mensagem.id,
        "grupo_id": mensagem.grupo_id,
        "autor_id": mensagem.autor.id,
        "autor_nome": mensagem.autor.nome,
        "autor_role": _valor_enum(mensagem.autor.role),
        "conteudo": mensagem.conteudo,
        "data_envio": mensagem.data_envio,
    }


def _buscar_usuario_por_email(db: Session, email: str) -> User | None:
    return (
        db.query(User)
        .filter(
            func.lower(User.email) == email.strip().lower(),
            User.status == StatusEnum.ATIVO,
        )
        .first()
    )


def _exigir_participante(db: Session, usuario: User, grupo_id: int) -> GrupoConversa:
    grupo = (
        db.query(GrupoConversa)
        .join(GrupoParticipante, GrupoParticipante.grupo_id == GrupoConversa.id)
        .filter(
            GrupoConversa.id == grupo_id,
            GrupoParticipante.user_id == usuario.id,
        )
        .first()
    )

    if not grupo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Grupo não encontrado.",
        )

    return grupo


def usuario_e_participante(db: Session, usuario: User | int, grupo_id: int) -> bool:
    user_id = usuario if isinstance(usuario, int) else usuario.id
    participante = (
        db.query(GrupoParticipante)
        .join(User, User.id == GrupoParticipante.user_id)
        .join(GrupoConversa, GrupoConversa.id == GrupoParticipante.grupo_id)
        .filter(
            GrupoParticipante.grupo_id == grupo_id,
            GrupoParticipante.user_id == user_id,
            User.status == StatusEnum.ATIVO,
        )
        .first()
    )
    return participante is not None


def listar_grupos(db: Session, usuario: User) -> list[dict]:
    grupos = (
        db.query(GrupoConversa)
        .join(GrupoParticipante, GrupoParticipante.grupo_id == GrupoConversa.id)
        .filter(GrupoParticipante.user_id == usuario.id)
        .order_by(GrupoConversa.data_criacao.desc(), GrupoConversa.id.desc())
        .all()
    )
    return [_serializar_grupo(grupo) for grupo in grupos]


def criar_grupo(db: Session, usuario: User, data: GrupoCreate) -> dict:
    usuarios = []
    vistos = {usuario.id}

    for email in data.emails:
        alvo = _buscar_usuario_por_email(db, email)
        if not alvo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Nenhum usuário ativo foi encontrado com o e-mail {email}.",
            )
        if alvo.id in vistos:
            continue
        vistos.add(alvo.id)
        usuarios.append(alvo)

    if not usuarios:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Informe pelo menos um participante para criar o grupo.",
        )

    grupo = GrupoConversa(
        nome=data.nome,
        descricao=data.descricao,
        criador_id=usuario.id,
    )
    db.add(grupo)
    db.flush()

    db.add(GrupoParticipante(grupo_id=grupo.id, user_id=usuario.id))
    for alvo in usuarios:
        db.add(GrupoParticipante(grupo_id=grupo.id, user_id=alvo.id))

    db.commit()
    db.refresh(grupo)
    return _serializar_grupo(grupo)


def obter_grupo(db: Session, usuario: User, grupo_id: int) -> dict:
    return _serializar_grupo(_exigir_participante(db, usuario, grupo_id))


def adicionar_participante(
    db: Session,
    usuario: User,
    grupo_id: int,
    data: ParticipanteEmail,
) -> dict:
    grupo = _exigir_participante(db, usuario, grupo_id)
    alvo = _buscar_usuario_por_email(db, data.email)

    if not alvo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nenhum usuário ativo foi encontrado com esse e-mail.",
        )

    existe = (
        db.query(GrupoParticipante)
        .filter(
            GrupoParticipante.grupo_id == grupo.id,
            GrupoParticipante.user_id == alvo.id,
        )
        .first()
    )

    if existe:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esse usuário já participa do grupo.",
        )

    db.add(GrupoParticipante(grupo_id=grupo.id, user_id=alvo.id))
    db.commit()
    db.refresh(grupo)
    return _serializar_grupo(grupo)


def sair_grupo(db: Session, usuario: User, grupo_id: int) -> dict:
    grupo = _exigir_participante(db, usuario, grupo_id)
    participante = (
        db.query(GrupoParticipante)
        .filter(
            GrupoParticipante.grupo_id == grupo.id,
            GrupoParticipante.user_id == usuario.id,
        )
        .first()
    )
    db.delete(participante)
    db.flush()

    restantes = (
        db.query(GrupoParticipante)
        .filter(GrupoParticipante.grupo_id == grupo.id)
        .count()
    )
    grupo_excluido = restantes == 0

    if grupo_excluido:
        db.delete(grupo)

    db.commit()
    return {
        "mensagem": "Você saiu do grupo.",
        "grupo_excluido": grupo_excluido,
    }


def listar_mensagens(db: Session, usuario: User, grupo_id: int) -> list[dict]:
    grupo = _exigir_participante(db, usuario, grupo_id)
    mensagens = (
        db.query(GrupoMensagem)
        .join(User, GrupoMensagem.autor_id == User.id)
        .filter(GrupoMensagem.grupo_id == grupo.id)
        .order_by(GrupoMensagem.data_envio.desc(), GrupoMensagem.id.desc())
        .limit(LIMITE_MENSAGENS)
        .all()
    )
    return [_serializar_mensagem(mensagem) for mensagem in reversed(mensagens)]


def criar_mensagem(
    db: Session,
    usuario: User,
    grupo_id: int,
    data: MensagemChatCreate,
) -> dict:
    grupo = _exigir_participante(db, usuario, grupo_id)
    mensagem = GrupoMensagem(
        grupo_id=grupo.id,
        autor_id=usuario.id,
        conteudo=data.conteudo,
    )
    db.add(mensagem)
    db.commit()
    db.refresh(mensagem)
    return _serializar_mensagem(mensagem)
