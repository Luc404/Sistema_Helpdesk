# ============================================
# SERVICE DE USUÁRIO (regras de negócio)
# ============================================
# Contém a lógica de criação, consulta, edição e remoção de usuários,
# além de criar o hash da senha e autenticar no login.

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.user import User, StatusEnum, RoleEnum
from app.models.unidade import Unidade
from app.models.setor import Setor
from app.models.servico import Servico
from app.models.ticket import Ticket, StatusEnum as TicketStatusEnum
from app.models.tecnico_servico import TecnicoServico
from app.schemas.user_schema import UserCreate, UserUpdate
from app.security import hash_password, verify_password

# Nome da unidade usada como padrão quando o usuário é criado sem unidade.
# É a mesma "Matriz" criada pelo seed (app/seed.py).
UNIDADE_PADRAO = "Matriz"

# Setor padrão de todo TÉCNICO. O técnico atende chamados de TI, então é
# lotado nesse setor automaticamente (criado pelo seed — app/seed.py).
SETOR_TECNICO_PADRAO = "Suporte de TI"


def _resolver_unidade_id(db: Session, unidade_id: int | None) -> int | None:
    """Devolve a unidade escolhida ou a "Matriz" quando nada é informado.

    Regra de negócio: todo usuário precisa estar em algum LOCAL, para que o
    técnico saiba onde o chamado foi aberto. Se o cadastro não indicar uma
    unidade, o usuário é lotado na matriz automaticamente.
    """
    if unidade_id is not None:
        return unidade_id

    matriz = db.query(Unidade).filter(Unidade.nome == UNIDADE_PADRAO).first()
    return matriz.id if matriz else None


def _resolver_setor_id(db: Session, role, setor_id: int | None) -> int | None:
    """Decide o setor do usuário conforme o papel.

    O setor definido pelo ADMIN no convite tem prioridade. Ele só cai no
    padrão "Suporte de TI" quando um técnico é criado sem setor informado.
    """
    if setor_id is not None:
        return setor_id

    if role == RoleEnum.TECNICO:
        suporte = db.query(Setor).filter(Setor.nome == SETOR_TECNICO_PADRAO).first()
        if suporte:
            return suporte.id

    return None


def create_user(db: Session, user_data: UserCreate, role=None) -> User:
    """Cria um usuário com a senha hasheada (bcrypt).

    - Rejeita (409) se já existir um usuário com o mesmo e-mail.
    - `role` é opcional: se não informado, usa o default USUARIO do model.
    - Sem unidade informada, o usuário é lotado na "Matriz".
    """
    if db.query(User).filter(User.email == user_data.email).first():
        raise HTTPException(status_code=409, detail="E-mail já cadastrado")

    # Os campos vêm prontos e validados do schema UserCreate.
    new_user = User(
        nome=user_data.nome,
        email=user_data.email,
        senha=hash_password(user_data.senha),  # Nunca salva a senha em texto puro
        data_nascimento=user_data.data_nascimento,
        # Sem unidade escolhida, cai na "Matriz" (ver _resolver_unidade_id).
        unidade_id=_resolver_unidade_id(db, user_data.unidade_id),
        # Setor: o do convite vale; sem ele, TÉCNICO vai para "Suporte de TI".
        setor_id=_resolver_setor_id(db, role, user_data.setor_id),
        # Área de atuação definida pelo ADMIN quando o cadastro vem de convite.
        area_atuacao=user_data.area_atuacao,
        # "role" só é informado quando um técnico cria outro técnico.
        # Sem esse argumento, vale o default USUARIO definido no model.
        role=role,
    )
    db.add(new_user)
    db.commit()        # Grava de fato e atribui o id gerado pelo banco
    db.refresh(new_user)  # Recarrega para devolver o usuário com todos os campos
    return new_user


def authenticate_user(db: Session, email: str, senha: str) -> User:
    """Valida e-mail + senha no login.

    - E-mail não cadastrado ou senha errada -> 401.
    - Conta inativa -> 403.
    """
    user = db.query(User).filter(User.email == email).first()

    # A mesma mensagem para e-mail inexistente e senha errada: informar
    # qual dos dois falhou ajudaria a descobrir quais e-mails existem.
    # O tempo de resposta também é parecido porque verify_password roda
    # nos dois casos (mesmo sem usuário, a comparação não é feita).
    if not user or not verify_password(senha, user.senha):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou senha incorretos",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Conta desativada: a senha está certa, mas o acesso é bloqueado.
    # 403 (e não 401) porque o problema não é a credencial, é o estado.
    if user.status != StatusEnum.ATIVO:
        raise HTTPException(status_code=403, detail="Usuário inativo")

    return user


def get_user(db: Session, user_id: int) -> User:
    """Busca um usuário pelo id; lança 404 se não existir."""
    user = db.query(User).filter(User.id == user_id).first()

    # 404 = recurso não existe. Distinto de 403 (sem permissão).
    if not user:
        raise HTTPException(status_code=404, detail="Usuário Não Encontrado")

    return user


def get_servicos_ids(db: Session, user_id: int) -> list[int]:
    rows = db.query(TecnicoServico.servico_id).filter(TecnicoServico.user_id == user_id).all()
    return [row[0] for row in rows]


def definir_servicos_tecnico(db: Session, user: User, servicos_ids: list[int] | None) -> None:
    ids = sorted(set(servicos_ids or []))
    if ids:
        encontrados = db.query(Servico.id).filter(Servico.id.in_(ids)).all()
        encontrados_ids = {row[0] for row in encontrados}
        faltando = [i for i in ids if i not in encontrados_ids]
        if faltando:
            raise HTTPException(status_code=404, detail="Serviço não encontrado")
    db.query(TecnicoServico).filter(TecnicoServico.user_id == user.id).delete()
    for servico_id in ids:
        db.add(TecnicoServico(user_id=user.id, servico_id=servico_id))
    db.flush()


def get_user_by_email(db: Session, email: str) -> User | None:
    """Busca um usuário pelo e-mail (pode retornar None).

    Diferente de authenticate_user, aqui NÃO há 401/403: a função só
    informa se o registro existe. Serve para quem precisa do usuário
    sem querer falhar quando ele não está lá.
    """
    return db.query(User).filter(User.email == email).first()


def get_users(db: Session) -> list[User]:
    """Lista todos os usuários.

    Não há paginação nem filtro: a lista alimenta o <select> de
    "usuários em cópia" do formulário de chamado, que precisa de todos.
    """
    return db.query(User).all()


def get_equipe_tecnicos(db: Session) -> list[dict]:
    """Retorna métricas da equipe de técnicos para o painel admin."""
    tecnicos = (
        db.query(User)
        .filter(User.role == RoleEnum.TECNICO)
        .order_by(User.nome.asc())
        .all()
    )

    resultado = []
    for tecnico in tecnicos:
        total = db.query(Ticket).filter(Ticket.tecnico_id == tecnico.id).count()
        concluidos = (
            db.query(Ticket)
            .filter(Ticket.tecnico_id == tecnico.id)
            .filter(Ticket.status == TicketStatusEnum.CONCLUIDO)
            .count()
        )
        em_aberto = total - concluidos
        avaliacoes = (
            db.query(Ticket.avaliacao_nota, Ticket.avaliacao_comentario, Ticket.avaliacao_em, Ticket.id, Ticket.titulo)
            .filter(Ticket.tecnico_id == tecnico.id)
            .filter(Ticket.avaliacao_nota.isnot(None))
            .order_by(Ticket.avaliacao_em.desc().nullslast(), Ticket.id.desc())
            .all()
        )
        notas = [a[0] for a in avaliacoes if a[0] is not None]
        media = round(sum(notas) / len(notas), 1) if notas else None
        distribuicao = {str(i): sum(1 for n in notas if n == i) for i in range(5, 0, -1)}
        resultado.append(
            {
                "id": tecnico.id,
                "nome": tecnico.nome,
                "email": tecnico.email,
                "area_atuacao": tecnico.area_atuacao,
                "status": tecnico.status,
                "servicos_ids": get_servicos_ids(db, tecnico.id),
                "total_chamados": total,
                "chamados_concluidos": concluidos,
                "chamados_pendentes": em_aberto,
                "media_avaliacao": media,
                "total_avaliacoes": len(notas),
                "distribuicao_avaliacoes": distribuicao,
                "avaliacoes_recentes": [
                    {
                        "ticket_id": a[3],
                        "ticket_titulo": a[4],
                        "nota": a[0],
                        "comentario": a[1],
                        "avaliacao_em": a[2],
                    }
                    for a in avaliacoes[:3]
                ],
            }
        )
    return resultado


def update_user(db: Session, user_id: int, user_data: UserUpdate) -> User:
    """Edita apenas os campos realmente enviados (update parcial).

    - Ignora campos vazios/null (v `is not None`).
    - Se `senha` for enviada, é hasheada antes de salvar.
    """
    # 404 sai daqui se o usuário não existir.
    user = get_user(db, user_id)

    # Só os campos realmente enviados entram na troca (update parcial).
    updates = {k: v for k, v in user_data.model_dump(exclude_unset=True).items() if v is not None}
    servicos_ids = updates.pop("servicos_ids", None)

    # Promoção a TÉCNICO: lota no "Suporte de TI" quando o chamador não
    # indicou outro setor junto — assim todo técnico atende TI.
    if updates.get("role") == RoleEnum.TECNICO and "setor_id" not in updates:
        updates["setor_id"] = _resolver_setor_id(db, RoleEnum.TECNICO, None)

    # A senha chega em texto puro e precisa ser hasheada antes de gravar.
    # Também incrementa a versão da sessão para revogar tokens antigos.
    if "senha" in updates:
        updates["senha"] = hash_password(updates["senha"])
        updates["sessao_version"] = (user.sessao_version or 0) + 1

    # Aplica cada campo alterado no objeto do ORM.
    for key, value in updates.items():
        setattr(user, key, value)

    if servicos_ids is not None:
        if user.role != RoleEnum.TECNICO:
            raise HTTPException(status_code=400, detail="Apenas técnicos podem ter serviços atribuídos")
        definir_servicos_tecnico(db, user, servicos_ids)

    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user_id: int) -> None:
    """Remove um usuário do banco.

    Atenção: chamados e cópias que dependem desse usuário podem bloquear
    a remoção por causa das chaves estrangeiras.
    """
    # 404 sai daqui se o usuário não existir.
    user = get_user(db, user_id)

    db.query(Setor).filter(Setor.gerente_id == user.id).update(
        {Setor.gerente_id: None}, synchronize_session=False
    )
    db.query(TecnicoServico).filter(TecnicoServico.user_id == user.id).delete(synchronize_session=False)

    db.delete(user)
    db.commit()
