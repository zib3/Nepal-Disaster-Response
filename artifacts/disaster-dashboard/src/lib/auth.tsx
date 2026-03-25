import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation } from "wouter";
import { getGetMeQueryKey, useGetMe } from "@workspace/api-client-react";
import { getAuthHeaders } from "./utils";

type AuthContextType = {
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem("auth_token"));
  const [location, setLocation] = useLocation();

  const login = (newToken: string) => {
    localStorage.setItem("auth_token", newToken);
    setToken(newToken);
    setLocation("/");
  };

  const logout = () => {
    localStorage.removeItem("auth_token");
    setToken(null);
    setLocation("/login");
  };

  return (
    <AuthContext.Provider value={{ token, isAuthenticated: !!token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function useCurrentUser() {
  const { isAuthenticated } = useAuth();
  
  return useGetMe({
    request: getAuthHeaders(),
    query: {
      enabled: isAuthenticated,
      retry: false,
      queryKey: getGetMeQueryKey(),
    }
  });
}

export function useUserRole(): string | null {
  const { data: userResponse } = useCurrentUser();
  return userResponse?.data?.role ?? null;
}
