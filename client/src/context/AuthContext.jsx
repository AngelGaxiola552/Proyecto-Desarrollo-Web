<<<<<<< HEAD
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
=======
// Contexto de sesión: guarda quién inició sesión y habla con el backend.
// El servidor guarda la sesión en una cookie (JWT); aquí solo guardamos los datos del usuario.
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null); // null = nadie ha iniciado sesión
  const [revisando, setRevisando] = useState(true); // true mientras preguntamos si ya había sesión

  // Al abrir la página preguntamos al servidor si la cookie sigue siendo válida
  useEffect(() => {
    api('/users/me')
      .then((datos) => setUsuario(datos))
      .catch(() => setUsuario(null)) // 401: no hay sesión
      .finally(() => setRevisando(false));
  }, []);

  async function login(email, password) {
    const datos = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUsuario(datos);
  }

  async function registrar({ name, email, password }) {
    const datos = await api('/auth/register', { method: 'POST', body: { name, email, password } });
    setUsuario(datos); // al registrarse queda con la sesión iniciada
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setUsuario(null);
  }

  // setUsuario se comparte para que Perfil pueda actualizar el header sin recargar
  return (
    <AuthContext.Provider value={{ usuario, setUsuario, revisando, login, registrar, logout }}>
>>>>>>> b09c09e21e26e69a25b0d3d142744a8f4e91eee3
      {children}
    </AuthContext.Provider>
  );
}

// Atajo para usar el contexto en cualquier componente: const { usuario } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
