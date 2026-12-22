import { apiClient, setAuthToken } from './client';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  name?: string;
  username?: string;
  role: 'ADMIN' | 'STAFF' | 'CUSTOMER';
  isActive?: boolean;
  mustChangePassword?: boolean;
  createdAt?: string;
}

export interface AuditLogEntry {
  id: string;
  userId?: string | null;
  username: string;
  action: string;
  entity: string;
  entityId?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
  notes?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  };
}

export interface AuthStatusResponse {
  success: boolean;
  needsInitialSetup: boolean;
  adminConfigured: boolean;
  database: 'connected' | 'disconnected';
  message?: string;
}

export interface LoginResponse {
  token: string;
  mustChangePassword?: boolean;
  user: AuthUser;
}

export const authApi = {
  // Check if system requires initial Admin configuration
  getStatus: async (): Promise<AuthStatusResponse> => {
    return apiClient<AuthStatusResponse>('/auth/status');
  },

  // One-time setup for the primary Admin
  setupInitialAdmin: async (data: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword?: string;
    username?: string;
  }): Promise<LoginResponse> => {
    const res = await apiClient<LoginResponse>('/auth/setup-initial-admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res && res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  // Strict Google Sign-In for registered Admin or Staff accounts only
  googleLogin: async (idToken: string): Promise<LoginResponse> => {
    const res = await apiClient<LoginResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    if (res && res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  // Unified Google Sign-In (returns ADMIN/STAFF if allowlisted, otherwise CUSTOMER)
  googleCustomerLogin: async (idToken: string): Promise<LoginResponse> => {
    const res = await apiClient<LoginResponse>('/auth/google-customer', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    if (res && res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  // Public customer account registration (always CUSTOMER role)
  registerCustomer: async (data: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<LoginResponse> => {
    const res = await apiClient<LoginResponse>('/auth/register-customer', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res && res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  // Standard login for Admin or Staff
  login: async (credentials: {
    email: string;
    password: string;
    usernameOrEmail?: string;
  }): Promise<LoginResponse> => {
    const res = await apiClient<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (res && res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  // Change Password (force on first login or user-initiated)
  changePassword: async (data: {
    newPassword: string;
    confirmPassword: string;
    currentPassword?: string;
  }): Promise<{ success: boolean; message: string; user: AuthUser; token?: string }> => {
    const res = await apiClient<{ success: boolean; message: string; user: AuthUser; token?: string }>(
      '/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
    if (res && res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  // Get current user profile and permissions
  getMe: async (): Promise<{ user: AuthUser; permissions: Record<string, boolean> }> => {
    return apiClient('/auth/me');
  },

  // Logout
  logout: async (): Promise<void> => {
    try {
      await apiClient('/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  // Admin: Get all users
  getUsers: async (): Promise<AuthUser[]> => {
    return apiClient<AuthUser[]>('/auth/users');
  },

  // Admin: Create staff or admin user
  createUser: async (data: {
    fullName: string;
    email: string;
    password?: string;
    role: 'ADMIN' | 'STAFF';
    name?: string;
    username?: string;
  }): Promise<AuthUser> => {
    return apiClient<AuthUser>('/auth/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Admin: Update user status or role
  updateUser: async (
    id: string,
    data: { isActive?: boolean; role?: 'ADMIN' | 'STAFF'; fullName?: string; name?: string }
  ): Promise<AuthUser> => {
    return apiClient<AuthUser>(`/auth/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // Admin: Get audit logs
  getAuditLogs: async (limit = 50): Promise<AuditLogEntry[]> => {
    return apiClient<AuditLogEntry[]>(`/auth/audit-logs?limit=${limit}`);
  },
};
