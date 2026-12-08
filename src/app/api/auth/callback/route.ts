import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/src/lib/supabase-server'
import { writeAuditEvent } from '@/src/lib/audit'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')

  if (!code) {
    return NextResponse.redirect(new URL('/auth/login?error=oauth_cancelled', request.url))
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error || !data.user) {
    await writeAuditEvent({
      action: 'OIDC_LOGIN_FAILED',
      tableName: 'auth',
      ipAddress: request.headers.get('x-forwarded-for'),
      userAgent: request.headers.get('user-agent'),
      metadata: { provider: 'google' },
    })
    return NextResponse.redirect(new URL('/auth/login?error=oauth_failed', request.url))
  }

  const { data: profile } = await supabase
    .from('users')
    .select('unique_id, role')
    .eq('auth_user_id', data.user.id)
    .maybeSingle()

  if (!profile || profile.role !== 'admin') {
    await supabase.auth.signOut()
    await writeAuditEvent({
      actorId: data.user.id,
      action: 'OIDC_LOGIN_FORBIDDEN',
      tableName: 'auth',
      ipAddress: request.headers.get('x-forwarded-for'),
      userAgent: request.headers.get('user-agent'),
      metadata: { provider: 'google' },
    })
    return NextResponse.redirect(new URL('/auth/login?error=admin_required', request.url))
  }

  await writeAuditEvent({
    actorId: data.user.id,
    actorRole: 'admin',
    action: 'OIDC_LOGIN_SUCCESS',
    tableName: 'auth',
    recordId: profile.unique_id.toString(),
    ipAddress: request.headers.get('x-forwarded-for'),
    userAgent: request.headers.get('user-agent'),
    metadata: { provider: 'google' },
  })

  return NextResponse.redirect(new URL('/admin/dashboard', request.url))
}
