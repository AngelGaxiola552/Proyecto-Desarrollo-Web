// Contexto de sesión real — conectado a la API REST del servidor.
// La sesión se mantiene mediante cookie httpOnly que el servidor emite al hacer login.
// Al montar el provider se consulta /api/users/me para restaurar la sesión si la cookie sigue vigente.
import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const API = '/api'; // el proxy de Vite reenvía /api → http://localhost:3001

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // envía/recibe cookies httpOnly
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
  return body;
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);

  // Al montar: intentar restaurar sesión desde la cookie existente
  useEffect(() => {
    apiFetch('/users/me')
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setCargandoSesion(false));
  }, []);

  async function login(email, password) {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUsuario(data);
  }

  async function registrar({ name, email, password }) {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setUsuario(data);
  }

  async function logout() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setUsuario(null);
  }

  if (cargandoSesion) return null; // espera a saber si hay sesión antes de renderizar

  return (
    <AuthContext.Provider value={{ usuario, login, registrar, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Atajo para usar el contexto en cualquier componente: const { usuario } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
