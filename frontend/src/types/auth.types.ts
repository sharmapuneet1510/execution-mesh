export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
}

export interface AuthUser {
  id: string
  email: string
  full_name: string
  is_active: boolean
  role: { id: string; name: string } | string | null
}

export type RoleName = 'admin' | 'pm' | 'tech_lead' | 'developer' | 'qa' | 'viewer' | 'agent'
