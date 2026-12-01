# ============================================
# SERVICE DE SERVIÇO (regras de negócio)
# ============================================
# CRUD dos serviços oferecidos pela empresa (ex.: "Treinamento Básico").
# Os routers só chamam estas funções; o acesso direto ao banco fica
# concentrado aqui, o que facilita manter as regras em um único lugar.

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.servico import Servico
from app.models.tecnico_servico import TecnicoServico
from app.models.user import RoleEnum, User
from app.schemas.servico_schema import ServicoCreate, ServicoUpdate


def get_tecnicos_ids(db: Session, servico_id: int) -> list[int]:
    """Ids dos técnicos habilitados a atender o serviço."""
    linhas = (
        db.query(TecnicoServico.user_id)
        .filter(TecnicoServico.servico_id == servico_id)
        .all()
    )
    return [linha[0] for linha in linhas]


def definir_tecnicos_servico(
    db: Session, servico: Servico, tecnicos_ids: list[int] | None
) -> None:
    """Sincroniza os técnicos habilitados para o serviço.

    Lista vazia remove todos os vínculos. Somente usuários com role TÉCNICO
    podem ser vinculados.
    """
    ids = sorted(set(tecnicos_ids or []))

    if ids:
        encontrados = db.query(User).filter(User.id.in_(ids)).all()
        encontrados_ids = {user.id for user in encontrados}

        faltando = [i for i in ids if i not in encontrados_ids]
        if faltando:
            raise HTTPException(status_code=404, detail="Técnico não encontrado")

        invalidos = [user.id for user in encontrados if user.role != RoleEnum.TECNICO]
        if invalidos:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Somente técnicos podem ser vinculados a serviços",
            )

    db.query(TecnicoServico).filter(TecnicoServico.servico_id == servico.id).delete()
    for user_id in ids:
        db.add(TecnicoServico(user_id=user_id, servico_id=servico.id))
    db.flush()


def get_servico(db: Session, servico_id: int) -> Servico:
    """Busca um serviço pelo id; lança 404 se não existir."""
    servico = db.query(Servico).filter(Servico.id == servico_id).first()

    # 404 = recurso não existe. Distinto de 403 (sem permissão).
    if not servico:
        raise HTTPException(status_code=404, detail="Serviço Não Encontrado")

    return servico


def get_servicos(db: Session) -> list[Servico]:
    """Lista todos os serviços.

    Não há paginação nem filtro: a rota é pública e a lista alimenta os
    cards da tela inicial e o <select> do formulário de chamado.
    """
    return db.query(Servico).all()


def create_servico(db: Session, data: ServicoCreate) -> Servico:
    """Cria um novo serviço (o setor é escolhido pelo admin)."""
    servico = Servico(
        nome=data.nome,
        descricao=data.descricao,
        icone=data.icone,
        setor_id=data.setor_id,
    )
    db.add(servico)
    db.flush()

    if data.tecnicos_ids is not None:
        definir_tecnicos_servico(db, servico, data.tecnicos_ids)

    db.commit()
    db.refresh(servico)
    return servico


def update_servico(db: Session, servico_id: int, data: ServicoUpdate) -> Servico:
    """Edita apenas os campos realmente enviados (update parcial)."""
    servico = get_servico(db, servico_id)

    enviados = data.model_dump(exclude_unset=True)
    tecnicos_ids = enviados.pop("tecnicos_ids", None)

    campos_limpaveis = data.campos_limpaveis
    updates = {
        key: value
        for key, value in enviados.items()
        if value is not None or key in campos_limpaveis
    }

    for key, value in updates.items():
        setattr(servico, key, value)

    if tecnicos_ids is not None:
        definir_tecnicos_servico(db, servico, tecnicos_ids)

    db.commit()
    db.refresh(servico)
    return servico


def delete_servico(db: Session, servico_id: int) -> None:
    """Remove um serviço do banco."""
    servico = get_servico(db, servico_id)

    db.delete(servico)
    db.commit()
