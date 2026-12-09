import api from '@/lib/api';
import type { LoginType, RegisterType } from '@/types/Auth';
import type { AuthResponse, User } from '@/types/User';

const authService = {
  async login(credentials: LoginType): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/login', credentials);
    return data;
  },

  async register(userData: RegisterType): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/register', userData);
    return data;
  },

  async getMe(): Promise<User> {
    const { data } = await api.get<User>('/auth/me');
    return data;
  },
};

export default authService;
