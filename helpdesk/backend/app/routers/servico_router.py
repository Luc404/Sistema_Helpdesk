# ============================================
# ROUTER DE SERVIÇOS (endpoints /servicos)
# ============================================
# Grupo de rotas responsável pelo CRUD de serviços (ex.: Treinamento Básico).
#
# Permissões:
#   - GET (listar/detalhar): acesso público.
#   - POST / PUT / DELETE: exigem papel ADMIN (senão -> 403).
#
# As docstrings de cada endpoint aparecem também no Swagger.

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_roles
from app.models.user import RoleEnum
from app.schemas.servico_schema import ServicoCreate, ServicoUpdate, ServicoResponse
from app.services import servico_service

router = APIRouter(prefix="/servicos", tags=["Serviços"])


def _servico_response(db: Session, servico) -> dict:
    """Serializa o serviço incluindo os técnicos habilitados."""
    return {
        "id": servico.id,
        "nome": servico.nome,
        "descricao": servico.descricao,
        "icone": servico.icone,
        "setor_id": servico.setor_id,
        "tecnicos_ids": servico_service.get_tecnicos_ids(db, servico.id),
    }


# ----------------------------------------------------------
# ROTA: GET /servicos  ->  Listar serviços
# ----------------------------------------------------------
@router.get("/", response_model=list[ServicoResponse])
async def list_servicos(db: Session = Depends(get_db)):
    """
    FUNCIONALIDADE: Lista todos os serviços cadastrados.
    Acesso: público (qualquer um pode listar os serviços para abrir chamado).

    Respostas:
      200 → lista de serviços (array JSON), pode estar vazia.
    """
    return [_servico_response(db, servico) for servico in servico_service.get_servicos(db)]


# ----------------------------------------------------------
# ROTA: POST /servicos  ->  Criar serviço
# ----------------------------------------------------------
@router.post("/", response_model=ServicoResponse, status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(require_roles(RoleEnum.ADMIN))])
async def create_servico(
    data: ServicoCreate,
    db: Session = Depends(get_db),
):
    """
    FUNCIONALIDADE: Cadastra um novo serviço disponível para chamados.
    Acesso: somente ADMIN.
    """
    return _servico_response(db, servico_service.create_servico(db, data))


# ----------------------------------------------------------
# ROTA: GET /servicos/{servico_id}  ->  Detalhar serviço
# ----------------------------------------------------------
@router.get("/{servico_id}", response_model=ServicoResponse)
async def get_servico(servico_id: int, db: Session = Depends(get_db)):
    """
    FUNCIONALIDADE: Retorna um serviço específico pelo id.
    Acesso: público.

    Parâmetro de URL:
      - servico_id (int): id do serviço (ex.: /servicos/1).

    Respostas:
      200 → dados do serviço.
      404 → serviço não encontrado.
    """
    return _servico_response(db, servico_service.get_servico(db, servico_id))


# ----------------------------------------------------------
# ROTA: PUT /servicos/{servico_id}  ->  Editar serviço
# ----------------------------------------------------------
@router.put("/{servico_id}", response_model=ServicoResponse,
            dependencies=[Depends(require_roles(RoleEnum.ADMIN))])
async def update_servico(
    servico_id: int,
    data: ServicoUpdate,
    db: Session = Depends(get_db),
):
    """
    FUNCIONALIDADE: Edita um serviço (update parcial).
    Acesso: somente ADMIN.
    """
    return _servico_response(db, servico_service.update_servico(db, servico_id, data))


# ----------------------------------------------------------
# ROTA: DELETE /servicos/{servico_id}  ->  Remover serviço
# ----------------------------------------------------------
@router.delete("/{servico_id}", status_code=status.HTTP_204_NO_CONTENT,
              dependencies=[Depends(require_roles(RoleEnum.ADMIN))])
async def delete_servico(
    servico_id: int,
    db: Session = Depends(get_db),
):
    """
    FUNCIONALIDADE: Remove um serviço do sistema.
    Acesso: somente ADMIN.
    """
    servico_service.delete_servico(db, servico_id)