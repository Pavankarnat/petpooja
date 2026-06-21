import { create } from 'zustand';
import { api } from '@/lib/api';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string;
  role: 'OWNER' | 'MANAGER' | 'CASHIER' | 'WAITER' | 'CHEF';
  restaurant_id?: number;
  branch_id?: number;
  is_active: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  initialize: () => void;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  initialize: () => {
    if (typeof window === 'undefined') return;
    
    set({ isLoading: true });
    const userStr = localStorage.getItem('restro_user');
    const token = localStorage.getItem('restro_access_token');
    
    if (userStr && token) {
      try {
        const user = JSON.parse(userStr);
        set({ user, isAuthenticated: true });
      } catch {
        localStorage.removeItem('restro_user');
        localStorage.removeItem('restro_access_token');
        localStorage.removeItem('restro_refresh_token');
      }
    }
    set({ isLoading: false });
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const data = await api.post<{
        access_token: string;
        refresh_token: string;
        token_type: string;
        user: User;
      }>('/auth/login', { email, password });

      if (typeof window !== 'undefined') {
        localStorage.setItem('restro_access_token', data.access_token);
        localStorage.setItem('restro_refresh_token', data.refresh_token);
        localStorage.setItem('restro_user', JSON.stringify(data.user));
      }

      set({ user: data.user, isAuthenticated: true, isLoading: false });
      return data.user;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    try {
      const token = localStorage.getItem('restro_refresh_token');
      if (token) {
        await api.post('/auth/logout', { refresh_token: token }).catch(() => {});
      }
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('restro_access_token');
        localStorage.removeItem('restro_refresh_token');
        localStorage.removeItem('restro_user');
      }
      set({ user: null, isAuthenticated: false });
    }
  },
}));
