import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { adminGirisYap } from "../api";

const STORAGE_KEY = "adminProfile";
const AuthContext = createContext(null);

function readProfile() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(readProfile);

  const signIn = useCallback(async (credentials) => {
    try {
      const { data } = await adminGirisYap(credentials);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setProfile(data);
      return data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Giriş yapılamadı");
    }
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({
      profile,
      isAuthenticated: Boolean(profile?.token),
      isSuperAdmin: Boolean(profile?.result?.isSuperAdmin),
      fullName: [profile?.result?.adminName, profile?.result?.adminSurname].filter(Boolean).join(" "),
      signIn,
      signOut,
    }),
    [profile, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, AuthProvider içinde kullanılmalı");
  return ctx;
}
