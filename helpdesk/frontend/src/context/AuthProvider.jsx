import { useEffect, useState } from 'react';
import { AuthContext } from './auth-context';
import { authStorage } from '../services/authStorage';
import { authService } from '../services/authService';

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(() => authStorage.getUser());
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let cancelado = false;

    const validarSessao = async () => {
      try {
        const user = await authService.eu();

        if (!cancelado) {
          authStorage.setUser(user);
          setUsuario(user);
        }
      } catch {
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
  }, []);

  const login = async (email, senha) => {
    const dados = await authService.login({ email, senha });

    authStorage.save(dados.user);
    setUsuario(dados.user);

    return dados.user;
  };

  const loginMaster = async (chave) => {
    const dados = await authService.loginMasterKey(chave);

    authStorage.save(dados.user);
    setUsuario(dados.user);

    return dados.user;
  };

  const logout = async () => {
    await authService.logout();
    authStorage.clear();
    setUsuario(null);
  };

  const isTecnico = usuario?.role === 'TECNICO';
  const isAdmin = usuario?.role === 'ADMIN';

  return (
    <AuthContext.Provider value={{ usuario, carregando, isTecnico, isAdmin, login, loginMaster, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
