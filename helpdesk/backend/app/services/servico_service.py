# ============================================
# SERVICE DE SERVIÇO (regras de negócio)
# ============================================
# CRUD dos serviços oferecidos pela empresa (ex.: "Treinamento Básico").
# Os routers só chamam estas funções; o acesso direto ao banco fica
# concentrado aqui, o que facilita manter as regras em um único lugar.

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.servico import Servico
from app.models.user import RoleEnum, User
from app.schemas.servico_schema import ServicoCreate, ServicoUpdate
from app.services.gestor_service import setores_gerenciados_ids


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


def _validar_setor(
    db: Session, usuario: User, setor_id: int | None, servico: Servico | None = None
) -> int | None:
    ids_gerenciados = setores_gerenciados_ids(db, usuario)

    if usuario.role == RoleEnum.ADMIN:
        return setor_id

    if not ids_gerenciados:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Somente o gestor do setor ou um administrador pode gerenciar serviços",
        )

    if servico is not None and servico.setor_id not in ids_gerenciados:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Este serviço não pertence a um setor que você gerencia",
        )

    setor_id = setor_id or ids_gerenciados[0]

    if setor_id not in ids_gerenciados:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode cadastrar serviços para os setores que gerencia",
        )

    return setor_id


def create_servico(db: Session, data: ServicoCreate, usuario: User) -> Servico:
    """Cria um novo serviço no setor do gestor (ou no setor escolhido pelo admin)."""
    setor_id = _validar_setor(db, usuario, data.setor_id)

    servico = Servico(
        nome=data.nome,
        descricao=data.descricao,
        icone=data.icone,
        setor_id=setor_id,
    )
    db.add(servico)
    db.commit()
    db.refresh(servico)
    return servico


def update_servico(
    db: Session, servico_id: int, data: ServicoUpdate, usuario: User
) -> Servico:
    """Edita apenas os campos realmente enviados (update parcial)."""
    servico = get_servico(db, servico_id)

    campos_limpaveis = data.campos_limpaveis
    updates = {
        key: value
        for key, value in data.model_dump(exclude_unset=True).items()
        if value is not None or key in campos_limpaveis
    }

    if "setor_id" in updates or usuario.role != RoleEnum.ADMIN:
        setor_id = updates.get("setor_id", servico.setor_id)
        updates["setor_id"] = _validar_setor(db, usuario, setor_id, servico)

    for key, value in updates.items():
        setattr(servico, key, value)

    db.commit()
    db.refresh(servico)
    return servico


def delete_servico(db: Session, servico_id: int, usuario: User) -> None:
    """Remove um serviço do banco, respeitando o setor do gestor."""
    servico = get_servico(db, servico_id)
    _validar_setor(db, usuario, servico.setor_id, servico)

    db.delete(servico)
    db.commit()
