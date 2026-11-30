import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from './auth-context';
import { authStorage } from '../services/authStorage';
import { authService } from '../services/authService';
import { setorService } from '../services/setorService';
import { definirTokenSessao } from '../services/api';

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(() => authStorage.getUser());
  const [carregando, setCarregando] = useState(true);

  const enriquecerUsuario = useCallback(async (user) => {
    if (!user) return null;

    try {
      const setores = await setorService.listar();
      const setoresGerenciados = setores
        .filter((setor) => setor.gerente_id === user.id)
        .map((setor) => ({ id: setor.id, nome: setor.nome }));

      return {
        ...user,
        eh_gestor: setoresGerenciados.length > 0,
        setores_gerenciados: setoresGerenciados,
      };
    } catch {
      return { ...user, eh_gestor: false, setores_gerenciados: [] };
    }
  }, []);

  useEffect(() => {
    let cancelado = false;

    const validarSessao = async () => {
      try {
        const user = await enriquecerUsuario(await authService.eu());

        if (!cancelado) {
          authStorage.setUser(user);
          setUsuario(user);
        }
      } catch {
        definirTokenSessao(null);
        authStorage.clear();

        if (!cancelado) {
          setUsuario(null);
        }
      } finally {
        if (!cancelado) {
          setCarregando(false);
        }
      }
    };

    validarSessao();

    return () => {
      cancelado = true;
    };
  }, [enriquecerUsuario]);

  const iniciarSessao = async (dados) => {
    definirTokenSessao(dados.access_token);
    const user = await enriquecerUsuario(dados.user);
    authStorage.save(user);
    setUsuario(user);
    return user;
  };

  const login = async (email, senha) => iniciarSessao(await authService.login({ email, senha }));
  const loginMaster = async (chave) => iniciarSessao(await authService.loginMasterKey(chave));

  const logout = async () => {
    await authService.logout();
    definirTokenSessao(null);
    authStorage.clear();
    setUsuario(null);
  };

  const isTecnico = usuario?.role === 'TECNICO';
  const isAdmin = usuario?.role === 'ADMIN';
  const isGestor = Boolean(usuario?.eh_gestor);

  return (
    <AuthContext.Provider
      value={{ usuario, carregando, isTecnico, isAdmin, isGestor, login, loginMaster, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};
