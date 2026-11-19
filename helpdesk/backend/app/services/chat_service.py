from sqlalchemy.orm import Session

from app.models.mensagem_chat import MensagemChat
from app.models.user import User
from app.schemas.chat_schema import MensagemChatCreate

LIMITE_MENSAGENS = 100


def _valor_enum(valor):
    return valor.value if hasattr(valor, "value") else str(valor)


def _serializar(mensagem: MensagemChat, autor: User) -> dict:
    return {
        "id": mensagem.id,
        "autor_id": autor.id,
        "autor_nome": autor.nome,
        "autor_role": _valor_enum(autor.role),
        "conteudo": mensagem.conteudo,
        "data_envio": mensagem.data_envio,
    }


def listar_mensagens(db: Session) -> list[dict]:
    mensagens = (
        db.query(MensagemChat)
        .join(User, MensagemChat.autor_id == User.id)
        .order_by(MensagemChat.data_envio.desc(), MensagemChat.id.desc())
        .limit(LIMITE_MENSAGENS)
        .all()
    )

    return [
        _serializar(mensagem, mensagem.autor)
        for mensagem in reversed(mensagens)
    ]


def criar_mensagem(db: Session, autor: User, data: MensagemChatCreate) -> dict:
    mensagem = MensagemChat(autor_id=autor.id, conteudo=data.conteudo)
    db.add(mensagem)
    db.commit()
    db.refresh(mensagem)
    return _serializar(mensagem, autor)
