# ============================================
# ROUTER DE SERVIÇOS (endpoints /servicos)
# ============================================
# Grupo de rotas responsável pelo CRUD de serviços (ex.: Treinamento Básico).
#
# Permissões:
#   - GET (listar/detalhar): acesso público.
#   - POST / PUT / DELETE: exigem papel TÉCNICO (senão -> 403).
#
# As docstrings de cada endpoint aparecem também no Swagger.

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_gestor_ou_role
from app.models.user import RoleEnum, User
from app.schemas.servico_schema import ServicoCreate, ServicoUpdate, ServicoResponse
from app.services import servico_service

router = APIRouter(prefix="/servicos", tags=["Serviços"])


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
    return servico_service.get_servicos(db)


# ----------------------------------------------------------
# ROTA: POST /servicos  ->  Criar serviço
# ----------------------------------------------------------
@router.post("/", response_model=ServicoResponse, status_code=status.HTTP_201_CREATED,
             dependencies=[Depends(require_gestor_ou_role(RoleEnum.TECNICO, RoleEnum.ADMIN))])
async def create_servico(
    data: ServicoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FUNCIONALIDADE: Cadastra um novo serviço disponível para chamados.
    Acesso: ADMIN, TÉCNICO ou gestor de setor.
    """
    return servico_service.create_servico(db, data, current_user)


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
    return servico_service.get_servico(db, servico_id)


# ----------------------------------------------------------
# ROTA: PUT /servicos/{servico_id}  ->  Editar serviço
# ----------------------------------------------------------
@router.put("/{servico_id}", response_model=ServicoResponse,
            dependencies=[Depends(require_gestor_ou_role(RoleEnum.TECNICO, RoleEnum.ADMIN))])
async def update_servico(
    servico_id: int,
    data: ServicoUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FUNCIONALIDADE: Edita um serviço (update parcial).
    Acesso: ADMIN, TÉCNICO ou gestor de setor.
    """
    return servico_service.update_servico(db, servico_id, data, current_user)


# ----------------------------------------------------------
# ROTA: DELETE /servicos/{servico_id}  ->  Remover serviço
# ----------------------------------------------------------
@router.delete("/{servico_id}", status_code=status.HTTP_204_NO_CONTENT,
              dependencies=[Depends(require_gestor_ou_role(RoleEnum.TECNICO, RoleEnum.ADMIN))])
async def delete_servico(
    servico_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    FUNCIONALIDADE: Remove um serviço do sistema.
    Acesso: ADMIN, TÉCNICO ou gestor de setor.
    """
    servico_service.delete_servico(db, servico_id, current_user)