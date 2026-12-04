import { request } from './request.js'

export const login = (body) => request('/api/auth/login', { method: 'POST', body })
export const register = (body) => request('/api/auth/register', { method: 'POST', body })
export const me = (signal) => request('/api/me', { signal })
