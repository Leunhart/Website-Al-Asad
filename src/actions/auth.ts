'use server'

import { createClient } from '../lib/supabase-server'
import { redirect } from 'next/navigation'

export async function login(formData: FormData) {
  const email = String(formData.get('email') ?? '')
  const password = String(formData.get('password') ?? '')
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error || !data.user) {
    return { error: error?.message ?? 'Login gagal' }
  }

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('auth_user_id', data.user.id)
    .maybeSingle()

  if (profile?.role !== 'admin') {
    await supabase.auth.signOut()
    return { error: 'Akses admin diperlukan' }
  }

  redirect('/admin/dashboard')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/auth/login')
}

export async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// 1. Get current authenticated Supabase user
export async function getCurrentUser() {
  const supabase = await createClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) return null
  return user
}

// 2. Get application profile mapped to the authenticated identity
export async function getCurrentProfile() {
  const supabase = await createClient()
  const { data: authData, error: authError } = await supabase.auth.getUser()

  if (authError || !authData.user) return null

  const { data, error } = await supabase
    .from('users')
    .select('unique_id, full_name, role, phone, email, id_coaches, created_at, updated_at')
    .eq('auth_user_id', authData.user.id)
    .maybeSingle()

  if (error) {
    console.error('[getCurrentProfile] error:', error)
    return null
  }

  return data
}

// 3. Require login
export async function requireAuth() {
  const profile = await getCurrentProfile()

  if (!profile) {
    const err = new Error('UNAUTHORIZED')
    err.name = 'UNAUTHORIZED'
    throw err
  }

  return profile
}

// 4. Require admin role
export async function requireAdmin() {
  const profile = await requireAuth()

  if (profile.role !== 'admin') {
    const err = new Error('FORBIDDEN')
    err.name = 'FORBIDDEN'
    throw err
  }

  return profile
}
