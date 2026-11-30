# ============================================
# DADOS INICIAIS DO SISTEMA (seed / bootstrap)
# ============================================
# Executado UMA vez na inicialização da API (ver app/main.py). Garante que
# o banco já venha com o mínimo de dados para o sistema poder ser usado
# logo após o primeiro start, sem precisar cadastrar tudo na mão.
#
# REGRA IMPORTANTE — o seed é IDEMPOTENTE:
#   Rodar o servidor 50 vezes precisa ter o mesmo efeito de rodar 1 vez.
#   Por isso toda inserção começa verificando se o registro já existe.
#   Isso evita duplicar dados a cada reinício do uvicorn (com --reload o
#   main.py pode rodar dezenas de vezes por hora).
#
# O que é criado aqui:
#   - A unidade "Matriz" (a unidade principal/central da empresa).

import secrets

from sqlalchemy.orm import Session

from app.config import settings
from app.models.unidade import Unidade
from app.models.servico import Servico
from app.models.setor import Setor
from app.models.user import User, RoleEnum
from app.security import hash_password


# ------------------------------------------------------------
# UNIDADES
# ------------------------------------------------------------
# A "Matriz" é a sede/central da empresa. Ela é o ponto de partida
# porque TODOS os outros fluxos dependem de existir uma unidade:
#   - o usuário pode ser vinculado a ela (User.unidade_id);
#   - o chamado é registrado em uma unidade (Ticket.unidade_id);
#   - o formulário de novo chamado usa a unidade do usuário logado
#     como valor padrão (frontend/src/pages/CriarChamado.jsx).
# Sem nenhuma unidade cadastrada, o sistema sobe mas não serve ninguém.
UNIDADES_PADRAO = [
    "Matriz",
]


def garantir_unidades(db: Session) -> list[Unidade]:
    """Garante que as unidades padrão existam no banco.

    (parametro) db: sessão do banco já aberta por quem chama.
    (retorno): lista com as unidades padrão (existentes ou recém-criadas).

    Como funciona a idempotência:
      1. Busca o registro pelo nome (Unidade.nome tem unique=True).
      2. Se achar, reaproveita — nada é criado.
      3. Se não achar, cria e adiciona à sessão.
      4. Um único commit no final grava só o que realmente faltava.
    """
    unidades = []

    for nome in UNIDADES_PADRAO:
        # Busca pelo nome porque ele é a chave natural da unidade:
        # duas "Matriz" fariam sentido, dois ids 1 e 2 não.
        existente = db.query(Unidade).filter(Unidade.nome == nome).first()

        if existente:
            # Já existe: devolve o registro pronto, sem tocar no banco.
            unidades.append(existente)
            continue

        nova_unidade = Unidade(nome=nome)
        db.add(nova_unidade)
        unidades.append(nova_unidade)

    # Grava de fato e atribui o id gerado pelo banco aos novos registros.
    db.commit()

    # Recarrega para que os objetos devolvidos tragam todos os campos
    # preenchidos (id, por exemplo) — o mesmo padrão dos outros services.
    for unidade in unidades:
        db.refresh(unidade)

    return unidades


# ------------------------------------------------------------
# SERVIÇOS
# ------------------------------------------------------------
# Serviços que o técnico oferece. Estão comentados por padrão porque o
# catálogo de serviços é definido pela empresa; descomente e ajuste
# conforme a necessidade real do projeto.
#
# Formato de cada item: (nome, descricao, icone)
#   - "icone" é o nome de uma classe do Bootstrap Icons (ex.: "bi-easel"),
#     usada no card da tela inicial (frontend/src/pages/Home.jsx).
SERVICOS_PADRAO = [
    # ("Suporte de TI", "Dificuldades com computador, e-mail ou rede.", "bi-cpu"),
    # ("Manutenção", "Chamados de manutenção preventiva do equipamento.", "bi-tools"),
]


def garantir_servicos(db: Session) -> list[Servico]:
    """Garante que os serviços padrão existam no banco (mesma lógica da unidade).

    (parametro) db: sessão do banco já aberta por quem chamada.
    (retorno): lista com os serviços padrão (existentes ou recém-criados).
    """
    servicos = []

    for nome, descricao, icone in SERVICOS_PADRAO:
        existente = db.query(Servico).filter(Servico.nome == nome).first()

        if existente:
            servicos.append(existente)
            continue

        novo_servico = Servico(nome=nome, descricao=descricao, icone=icone)
        db.add(novo_servico)
        servicos.append(novo_servico)

    db.commit()

    for servico in servicos:
        db.refresh(servico)

    return servicos


# ------------------------------------------------------------
# SETORES
# ------------------------------------------------------------
# Setores/departamentos que já vêm cadastrados. O "Suporte de TI" é criado
# porque TODOS os técnicos são lotados nele (ver garantir_tecnicos_...): o
# técnico atende chamados de TI, então seu setor padrão é esse.
SETORES_PADRAO = [
    "Suporte de TI",
    "RH",
    "Contabilidade",
    "Logística",
]


def garantir_setores(db: Session) -> list:
    """Garante que os setores padrão existam no banco.

    Mesma lógica idempotente de garantir_unidades: busca pelo nome (chave
    natural, unique=True) e só cria o que estiver faltando.
    """
    setores = []

    aliases = {"RH": "Recursos Humanos"}

    for nome in SETORES_PADRAO:
        nomes = [nome]
        if nome in aliases:
            nomes.append(aliases[nome])

        existente = db.query(Setor).filter(Setor.nome.in_(nomes)).first()

        if existente:
            setores.append(existente)
            continue

        novo_setor = Setor(nome=nome)
        db.add(novo_setor)
        setores.append(novo_setor)

    db.commit()

    for setor in setores:
        db.refresh(setor)

    return setores


def garantir_tecnicos_no_suporte_ti(db: Session) -> int:
    """Lota no setor "Suporte de TI" apenas os TÉCNICOS sem setor.

    Roda a cada inicialização e é idempotente: um setor já definido pelo
    ADMIN nunca é sobrescrito. Devolve quantos foram ajustados.
    """
    suporte = db.query(Setor).filter(Setor.nome == "Suporte de TI").first()

    if not suporte:
        return 0

    tecnicos = db.query(User).filter(User.role == RoleEnum.TECNICO).all()
    ajustados = 0

    for tecnico in tecnicos:
        if tecnico.setor_id is None:
            tecnico.setor_id = suporte.id
            ajustados += 1

    if ajustados:
        db.commit()

    return ajustados


# ------------------------------------------------------------
# CONTA DE ADMINISTRADOR
# ------------------------------------------------------------
# O sistema tem UM administrador fixo, criado aqui somente na primeira
# inicialização. A senha inicial vem de ADMIN_PASSWORD ou, na ausência dela,
# da MASTER_KEY; se nenhuma estiver configurada, é gerada uma senha aleatória.
# Contas existentes nunca têm a senha alterada pelo seed.
def garantir_admin(db: Session) -> User:
    """Garante a conta de administrador fixa (settings.ADMIN_EMAIL).

    (parametro) db: sessão do banco já aberta por quem chama.
    (retorno): o usuário administrador (existente ou recém-criado).

    Idempotente: se o e-mail já existir, devolve o usuário sem tocar na senha.
    """
    admin = db.query(User).filter(User.email == settings.ADMIN_EMAIL).first()

    if admin:
        return admin

    senha = settings.ADMIN_PASSWORD.strip() or settings.MASTER_KEY.strip()
    if not senha:
        senha = secrets.token_urlsafe(32)

    unidade_matriz = db.query(Unidade).filter(Unidade.nome == "Matriz").first()
    novo_admin = User(
        nome="Administrador",
        email=settings.ADMIN_EMAIL,
        senha=hash_password(senha),
        role=RoleEnum.ADMIN,
        unidade_id=unidade_matriz.id if unidade_matriz else None,
    )

    db.add(novo_admin)
    db.commit()
    db.refresh(novo_admin)

    return novo_admin


# ------------------------------------------------------------
# FUNÇÃO DE ENTRADA
# ------------------------------------------------------------
def executar_seed(db: Session) -> None:
    """Roda todos os passos de dados iniciais, na ordem correta.

    É esta função que o app/main.py chama logo depois de criar as tabelas.
    Deve ser segura para rodar em toda inicialização (idempotente) e
    nunca pode levantar exceção: se o seed falhar, a API ainda precisa
    subir para o desenvolvedor conseguir investigar o erro nos logs.
    """
    try:
        unidades = garantir_unidades(db)
        servicos = garantir_servicos(db)
        setores = garantir_setores(db)
        # A conta fixa de administrador (autenticada pela chave mestre).
        # Criada com try/except próprio porque tem dependência de config/security.
        try:
            garantir_admin(db)
        except Exception as erro_interno:  # noqa: BLE001
            print(f"[seed] Falha ao garantir o administrador fixo: {erro_interno}")

        # Todo técnico atende TI: lota os TECNICO existentes no setor padrão.
        try:
            ajustados = garantir_tecnicos_no_suporte_ti(db)
            if ajustados:
                print(f"[seed] {ajustados} técnico(s) lotado(s) no setor Suporte de TI.")
        except Exception as erro_interno:  # noqa: BLE001
            print(f"[seed] Falha ao lotar técnicos no Suporte de TI: {erro_interno}")

        nomes_unidades = ", ".join(u.nome for u in unidades)

        print(f"[seed] Unidades disponíveis: {nomes_unidades or 'nenhuma'}")

        if servicos:
            print(f"[seed] {len(servicos)} serviço(s) disponível(is).")
    except Exception as erro:  # noqa: BLE001 - o seed nunca deve derrubar a API
        # Registra o problema e segue: a API sobe mesmo sem os dados
        # iniciais, e o técnico pode cadastrar a unidade pelo próprio
        # endpoint POST /unidades/ (que exige perfil TÉCNICO).
        print(f"[seed] Falha ao criar os dados iniciais: {erro}")
