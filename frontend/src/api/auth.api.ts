import { api } from '@/libs/api';
import type { ChangePasswordValues, LoginValues, RegisterValues } from '@/schemas/auth.schema';
import type { Me, SignedInDevice, SignInOptions } from '@/types/auth.type';

export const getMe = () => api<Me>('/auth/me');

export const getSignInOptions = () => api<SignInOptions>('/auth/providers');

export const getSocketToken = () => api<{ token: string }>('/auth/socket-token');

export const login = (values: LoginValues) => api('/auth/login', 'POST', values);

export const logout = () => api('/auth/logout', 'POST');

export const register = (values: RegisterValues) => api('/auth/register', 'POST', values);

export const verifyRegistration = (values: { email: string; otp: string }) => api('/auth/register/verify', 'POST', values);

export const resendRegistration = (email: string) => api('/auth/register/resend', 'POST', { email });

export const requestPasswordReset = (email: string) => api('/auth/forgot-password', 'POST', { email });

export const resetPassword = (values: { email: string; otp: string; newPassword: string }) => api('/auth/reset-password', 'POST', values);

export const changePassword = (values: ChangePasswordValues) => api('/auth/change-password', 'POST', values);

export const getDevices = () => api<SignedInDevice[]>('/auth/sessions');

export const signOutDevice = (sessionId: string) => api(`/auth/sessions/${sessionId}`, 'DELETE');
