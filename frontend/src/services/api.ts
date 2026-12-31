import { getToken } from './postgrest';

// The Express "tax service" handles business-logic writes, user management, and
// password reset. It shares the JWT that PostgREST's login() issued (getToken()).
const API = import.meta.env.VITE_API_URL as string;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `API ${res.status}`;
    try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const tax = {
  assess: (propertyId: string, financial_year: string) =>
    request<{ assessment_id: number; tax_amount: number }>(
      `/tax/assess/${encodeURIComponent(propertyId)}`,
      { method: 'POST', body: JSON.stringify({ financial_year }) }
    ),

  pay: (assessmentId: number, amount: number, mode?: string, receipt_no?: string) =>
    request<{ ok: boolean }>(`/tax/pay/${assessmentId}`, {
      method: 'POST',
      body: JSON.stringify({ amount, mode, receipt_no }),
    }),
};

export type AppRole = 'viewer' | 'assessor' | 'admin';
export interface AppUser {
  user_id: number;
  username: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  app_role: AppRole;
  requested_role: string | null;
  status: 'pending' | 'active' | 'disabled';
  is_active: boolean;
  created_at: string;
  approved_at: string | null;
}

export const users = {
  // public self-registration
  register: (body: { username: string; password: string; full_name?: string; email?: string; phone?: string; requested_role?: AppRole }) =>
    request<{ ok: boolean; message: string }>('/users/register', { method: 'POST', body: JSON.stringify(body) }),

  // admin
  list: () => request<AppUser[]>('/users'),
  approve: (id: number, app_role: AppRole) =>
    request<{ ok: boolean }>(`/users/${id}/approve`, { method: 'POST', body: JSON.stringify({ app_role }) }),
  changeRole: (id: number, app_role: AppRole) =>
    request<{ ok: boolean }>(`/users/${id}/role`, { method: 'POST', body: JSON.stringify({ app_role }) }),
  disable: (id: number) => request<{ ok: boolean }>(`/users/${id}/disable`, { method: 'POST' }),
  enable: (id: number) => request<{ ok: boolean }>(`/users/${id}/enable`, { method: 'POST' }),
  setPassword: (id: number, new_password: string) =>
    request<{ ok: boolean }>(`/users/${id}/password`, { method: 'POST', body: JSON.stringify({ new_password }) }),
};

export const authReset = {
  forgot: (identifier: string, channel: 'email' | 'sms') =>
    request<{ ok: boolean; sent_to: string | null; dev_otp?: string; message?: string }>(
      '/auth/forgot', { method: 'POST', body: JSON.stringify({ identifier, channel }) }),
  reset: (identifier: string, otp: string, new_password: string) =>
    request<{ ok: boolean; message: string }>(
      '/auth/reset', { method: 'POST', body: JSON.stringify({ identifier, otp, new_password }) }),
};
