# ============================================
# SERVICE DE GESTOR (regras derivadas do setor)
# ============================================
# Gestor não é um RoleEnum separado: é o usuário apontado em
# Setor.gerente_id. Este service centraliza as consultas usadas pelas
# regras de visibilidade e de permissão.

from sqlalchemy.orm import Session

from app.models.setor import Setor
from app.models.user import User


def setores_gerenciados_ids(db: Session, usuario: User | None) -> list[int]:
    if not usuario or not usuario.id:
        return []

    linhas = db.query(Setor.id).filter(Setor.gerente_id == usuario.id).all()
    return [linha[0] for linha in linhas]


def eh_gestor(db: Session, usuario: User | None) -> bool:
    return bool(setores_gerenciados_ids(db, usuario))


def eh_gestor_de_setor(db: Session, usuario: User | None, setor_id: int | None) -> bool:
    if not setor_id:
        return False
    return setor_id in setores_gerenciados_ids(db, usuario)


def eh_gestor_do_cliente(db: Session, usuario: User | None, cliente: User | None) -> bool:
    if not cliente:
        return False
    return eh_gestor_de_setor(db, usuario, cliente.setor_id)
