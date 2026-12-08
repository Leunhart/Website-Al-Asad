'use server'

import { createClient } from '@/src/lib/supabase-server'
import { requireAdmin } from './auth'
import { Student } from '@/src/types/database'

export type NewStudentInput = {
  full_name: string
  id_academies: number
  gender?: string | null
  date_of_birth?: string | null
  level?: string | null
  asal_sekolah?: string | null
  achivements?: string | null
  address?: string | null
  status?: string | null 
}

export type UpdateStudentInput = {
  full_name?: string
  id_academies?: number
  gender?: string | null
  date_of_birth?: string | null
  level?: string | null
  asal_sekolah?: string | null
  achivements?: string | null
  address?: string | null
  status?: string | null
}

export async function getStudents(
  page?: number,
  pageSize?: number,
  searchTerm?: string,
  academyId?: number | null
): Promise<{ data: Student[], count: number }> {
  try {
    const supabase = await createClient()
    let query = supabase
      .from('students')
      .select('id_students, full_name, status, level, asal_sekolah, gender, date_of_birth, address, id_academies, achivements', { count: 'exact' })
      .order('full_name', { ascending: true })

    // Apply search filter if provided
    if (searchTerm) {
      query = query.ilike('full_name', `%${searchTerm}%`)
    }

    // Apply academy filter if provided
    if (academyId) {
      query = query.eq('id_academies', academyId)
    }

    // Apply pagination only if page and pageSize are provided
    if (page !== undefined && pageSize !== undefined) {
      const { data, count, error } = await query
        .range((page - 1) * pageSize, page * pageSize - 1)

      if (error) {
        console.error('Error fetching students:', error)
        return { data: [], count: 0 }
      }

      return { data: data as Student[], count: count || 0 }
    } else {
      // If no pagination parameters, fetch all students
      const { data, count, error } = await query

      if (error) {
        console.error('Error fetching students:', error)
        return { data: [], count: 0 }
      }

      return { data: data as Student[], count: count || 0 }
    }
  } catch (error) {
    console.error('Unexpected error fetching students:', error)
    return { data: [], count: 0 }
  }
}

export async function getStudentById(id: number): Promise<Student | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('id_students', id)
      .single()

    if (error) {
      console.error('[getStudentById] error:', error)
      return null
    }

    return data as Student
  } catch (error) {
    console.error('[getStudentById] unexpected error:', error)
    return null
  }
}

export type StudentMutationResult = {
  data: Student | null
  error?: string
}

export async function createStudentWithResult(input: NewStudentInput): Promise<StudentMutationResult> {
  try {
    await requireAdmin()
    const supabase = await createClient()

    // Validate input
    if (!input.full_name || input.full_name.trim() === '') {
      return { data: null, error: 'Nama lengkap wajib diisi.' }
    }

    if (!input.id_academies) {
      return { data: null, error: 'Akademi wajib dipilih.' }
    }

    const payload = {
      full_name: input.full_name.trim(),
      id_academies: Number(input.id_academies),
      gender: input.gender || null,
      date_of_birth: input.date_of_birth || null,
      level: input.level || null,
      asal_sekolah: input.asal_sekolah || null,
      achivements: input.achivements || null,
      address: input.address || null,
      status: input.status || 'active',
    }

    const { data, error } = await supabase
      .from('students')
      .insert(payload)
      .select('*')
      .single()

    if (error) {
      console.error('[createStudent] Supabase error:', error)
      return { data: null, error: `${error.message}${error.code ? ` (${error.code})` : ''}` }
    }

    if (!data) {
      return { data: null, error: 'Data siswa tidak dikembalikan oleh database.' }
    }

    return { data: data as Student }
  } catch (error) {
    console.error('[createStudent] Unexpected error:', error)
    return {
      data: null,
      error: error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan siswa.',
    }
  }
}

export async function createStudent(input: NewStudentInput): Promise<Student | null> {
  const res = await createStudentWithResult(input)
  return res.data
}

export async function updateStudentWithResult(
  id: number,
  input: UpdateStudentInput,
): Promise<StudentMutationResult> {
  try {
    await requireAdmin()
    const supabase = await createClient()
    const updatePayload: Partial<Student> = {}

    if (typeof input.full_name !== 'undefined') updatePayload.full_name = input.full_name.trim()
    if (typeof input.id_academies !== 'undefined') updatePayload.id_academies = Number(input.id_academies)
    if (typeof input.gender !== 'undefined') updatePayload.gender = input.gender || null
    if (typeof input.date_of_birth !== 'undefined') updatePayload.date_of_birth = input.date_of_birth || null
    if (typeof input.level !== 'undefined') updatePayload.level = input.level || null
    if (typeof input.asal_sekolah !== 'undefined') updatePayload.asal_sekolah = input.asal_sekolah || null
    if (typeof input.achivements !== 'undefined') updatePayload.achivements = input.achivements || null
    if (typeof input.address !== 'undefined') updatePayload.address = input.address || null
    if (typeof input.status !== 'undefined') updatePayload.status = input.status || null

    const { data, error } = await supabase
      .from('students')
      .update(updatePayload)
      .eq('id_students', id)
      .select('*')
      .single()

    if (error) {
      console.error('[updateStudent] error:', error)
      return { data: null, error: `${error.message}${error.code ? ` (${error.code})` : ''}` }
    }

    return { data: data as Student }
  } catch (error) {
    console.error('[updateStudent] unexpected error:', error)
    return {
      data: null,
      error: error instanceof Error ? error.message : 'Terjadi kesalahan saat memperbarui siswa.',
    }
  }
}

export async function updateStudent(
  id: number,
  input: UpdateStudentInput,
): Promise<Student | null> {
  const res = await updateStudentWithResult(id, input)
  return res.data
}

export async function deleteStudent(id: number): Promise<boolean> {
  try {
    await requireAdmin()
    const supabase = await createClient()
    const { error } = await supabase
      .from('students')
      .delete()
      .eq('id_students', id)

    if (error) {
      console.error('[deleteStudent] error:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('[deleteStudent] unexpected error:', error)
    return false
  }
}
