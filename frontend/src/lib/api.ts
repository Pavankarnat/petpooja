/**
 * RestroOS API Client Utility
 * Handles calls to the FastAPI backend with token injection and token refresh logic.
 */

const getApiUrl = () => {
  if (typeof window === 'undefined') return 'http://127.0.0.1:8000/api/v1';
  const host = window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname;
  return `${window.location.protocol}//${host}:8000/api/v1`;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || getApiUrl();

export interface FetchOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

class ApiClient {
  private getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('restro_access_token');
  }

  private getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('restro_refresh_token');
  }

  private setTokens(access: string, refresh: string) {
    if (typeof window === 'undefined') return;
    localStorage.setItem('restro_access_token', access);
    localStorage.setItem('restro_refresh_token', refresh);
  }

  private clearTokens() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('restro_access_token');
    localStorage.removeItem('restro_refresh_token');
    localStorage.removeItem('restro_user');
  }

  private async refreshTokens(): Promise<string | null> {
    const refresh = this.getRefreshToken();
    if (!refresh) return null;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: refresh }),
      });

      if (!response.ok) {
        this.clearTokens();
        return null;
      }

      const data = await response.json();
      this.setTokens(data.access_token, data.refresh_token || refresh);
      return data.access_token;
    } catch {
      this.clearTokens();
      return null;
    }
  }

  async request<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
    let url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    if (options.params) {
      const searchParams = new URLSearchParams();
      Object.entries(options.params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          searchParams.append(key, String(val));
        }
      });
      url += `?${searchParams.toString()}`;
    }

    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    let token = this.getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    let response = await fetch(url, {
      ...options,
      headers,
    });

    // Handle token expiration / 401
    if (response.status === 401) {
      const newToken = await this.refreshTokens();
      if (newToken) {
        headers.set('Authorization', `Bearer ${newToken}`);
        response = await fetch(url, {
          ...options,
          headers,
        });
      } else {
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
          this.clearTokens();
          window.location.href = '/login';
        }
      }
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({ detail: 'Request failed' }));
      let errorMessage = 'Something went wrong';
      if (typeof errData.detail === 'string') {
        errorMessage = errData.detail;
      } else if (Array.isArray(errData.detail)) {
        errorMessage = errData.detail
          .map((err: any) => {
            const loc = err.loc ? err.loc.filter((l: any) => l !== 'body').join('.') : '';
            return `${loc ? `${loc}: ` : ''}${err.msg}`;
          })
          .join(', ');
      } else if (errData.detail && typeof errData.detail === 'object') {
        errorMessage = JSON.stringify(errData.detail);
      }
      throw new Error(errorMessage);
    }

    return response.json() as Promise<T>;
  }

  async get<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async post<T>(endpoint: string, body?: any, options: FetchOptions = {}): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(endpoint: string, body?: any, options: FetchOptions = {}): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient();
