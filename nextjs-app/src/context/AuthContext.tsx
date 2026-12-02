"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import api from "@/lib/api";

interface User {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin";
  tier: "free" | "basic" | "premium";
  tierExpiresAt: string | null;
  avatarSeed: string;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, avatarSeed?: string) => Promise<User>;
  updateProfile: (data: { name?: string; avatarSeed?: string }) => Promise<User>;
  refreshUser: () => Promise<User | null>;
  logout: () => void;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("gotocodes_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then((res) => setUser(res.data.user))
      .catch(() => localStorage.removeItem("gotocodes_token"))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post("/auth/login", { email, password });
    localStorage.setItem("gotocodes_token", res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (name: string, email: string, password: string, avatarSeed?: string): Promise<User> => {
    const res = await api.post("/auth/register", { name, email, password, avatarSeed });
    localStorage.setItem("gotocodes_token", res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const updateProfile = async (data: { name?: string; avatarSeed?: string }): Promise<User> => {
    const res = await api.put("/auth/profile", data);
    setUser(res.data.user);
    return res.data.user;
  };

  const refreshUser = async (): Promise<User | null> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("gotocodes_token") : null;
    if (!token) return null;
    try {
      const res = await api.get("/auth/me");
      setUser(res.data.user);
      return res.data.user;
    } catch {
      return null;
    }
  };

  const logout = () => {
    localStorage.removeItem("gotocodes_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, updateProfile, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
