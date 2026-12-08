'use server'

import { createClient } from '@/src/lib/supabase-server'

export interface RegistrationData {
  full_name: string
  gender: string
  date_of_birth: string
  phone?: string | null
  address?: string | null
  level_requested?: string | null
  id_academies?: number | null
}

export async function registerStudent(data: RegistrationData) {
  try {
    // Validate required fields matching public.registrations schema
    if (!data.full_name?.trim() || !data.gender?.trim() || !data.date_of_birth?.trim()) {
      return { success: false, error: 'Nama lengkap, jenis kelamin, dan tanggal lahir wajib diisi' }
    }

    const supabase = await createClient()

    const { error } = await supabase
      .from('registrations')
      .insert([
        {
          full_name: data.full_name.trim(),
          gender: data.gender.trim(),
          date_of_birth: data.date_of_birth.trim(),
          phone: data.phone?.trim() || null,
          address: data.address?.trim() || null,
          level_requested: data.level_requested?.trim() || null,
          id_academies: data.id_academies ?? 1,
          status: 'pending',
        },
      ])

    if (error) {
      console.error('Error registering student:', error)
      return { success: false, error: 'Gagal menyimpan data. Silakan coba lagi.' }
    }

    return { success: true }
  } catch (error) {
    console.error('Unexpected error during registration:', error)
    return { success: false, error: 'Terjadi kesalahan sistem' }
  }
}
