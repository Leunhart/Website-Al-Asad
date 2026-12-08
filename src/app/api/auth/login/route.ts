import { NextResponse } from 'next/server'
import { createClient } from '@/src/lib/supabase-server'
import { writeAuditEvent } from '@/src/lib/audit'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: 'Email and password are required' },
      { status: 400 }
    )
  }

  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error || !data.user) {
      await writeAuditEvent({
        action: 'LOGIN_FAILED',
        tableName: 'auth',
        ipAddress: request.headers.get('x-forwarded-for'),
        userAgent: request.headers.get('user-agent'),
        metadata: { email },
      })
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('unique_id, full_name, email, role, auth_user_id')
      .eq('auth_user_id', data.user.id)
      .single()

    if (userError || !userData || userData.role !== 'admin') {
      await supabase.auth.signOut()
      return NextResponse.json(
        { success: false, error: 'Unauthorized - admin access required' },
        { status: 403 }
      )
    }

    await writeAuditEvent({
      actorId: data.user.id,
      actorRole: 'admin',
      action: 'LOGIN_SUCCESS',
      tableName: 'auth',
      recordId: userData.unique_id.toString(),
      ipAddress: request.headers.get('x-forwarded-for'),
      userAgent: request.headers.get('user-agent'),
      metadata: { email },
    })

    return NextResponse.json({
      success: true,
      user: {
        id: userData.unique_id,
        email: userData.email,
        role: userData.role,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 })
  }
}
