import { NextResponse } from 'next/server'
import { createClient } from '@/src/lib/supabase-server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    await supabase.auth.signOut()

    await import('@/src/lib/audit').then(({ writeAuditEvent }) =>
      writeAuditEvent({
        actorId: data.user?.id,
        action: 'LOGOUT',
        tableName: 'auth',
        ipAddress: request.headers.get('x-forwarded-for'),
        userAgent: request.headers.get('user-agent'),
      }),
    )

    return NextResponse.json({ success: true, message: 'Logout successful' })
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json({ success: false, error: 'Logout failed' }, { status: 500 })
  }
}
