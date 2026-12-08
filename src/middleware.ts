import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createEdgeClient } from './lib/supabase-edge'

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const supabase = await createEdgeClient(request)

  if (pathname.startsWith('/admin')) {
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError || !authData.user) {
      return NextResponse.redirect(new URL('/auth/login', request.url))
    }

    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('role')
      .eq('auth_user_id', authData.user.id)
      .single()

    if (profileError || profile?.role !== 'admin') {
      return NextResponse.redirect(new URL('/auth/login', request.url))
    }
  }

  if (pathname.startsWith('/auth/login')) {
    const { data } = await supabase.auth.getUser()
    if (data.user) {
      const { data: profile } = await supabase
        .from('users')
        .select('role')
        .eq('auth_user_id', data.user.id)
        .maybeSingle()

      if (profile?.role === 'admin') {
        return NextResponse.redirect(new URL('/admin/dashboard', request.url))
      }
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*', '/auth/login'],
}