import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (input: { email: string; password: string }) => Promise<User>;
  register: (input: { email: string; password: string; fullName: string; phone: string }) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);
const AUTH_KEY = ['auth', 'me'] as const;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const meQuery = useQuery({
    queryKey: AUTH_KEY,
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const login = React.useCallback(
    async (input: { email: string; password: string }) => {
      const user = await api.auth.login(input);
      queryClient.setQueryData(AUTH_KEY, user);
      return user;
    },
    [queryClient],
  );

  const register = React.useCallback(
    async (input: { email: string; password: string; fullName: string; phone: string }) => {
      const user = await api.auth.register(input);
      queryClient.setQueryData(AUTH_KEY, user);
      return user;
    },
    [queryClient],
  );

  const logout = React.useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      queryClient.setQueryData(AUTH_KEY, null);
      queryClient.removeQueries({ queryKey: ['orders'], exact: false });
      queryClient.removeQueries({ queryKey: ['credits'], exact: false });
      queryClient.removeQueries({ queryKey: ['tryon'], exact: false });
      queryClient.removeQueries({ queryKey: ['privacy'], exact: false });
      queryClient.removeQueries({ queryKey: ['admin'], exact: false });
    }
  }, [queryClient]);

  const refresh = React.useCallback(async () => {
    await meQuery.refetch();
  }, [meQuery]);

  const value: AuthContextValue = {
    user: meQuery.data ?? null,
    isLoading: meQuery.isLoading,
    login,
    register,
    logout,
    refresh,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
