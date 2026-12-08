import { NextResponse } from 'next/server'
import { createClient } from '@/src/lib/supabase-server'

export async function GET(request: Request) {
  const supabase = await createClient()
  const origin = new URL(request.url).origin

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/api/auth/callback`,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  })

  if (error || !data.url) {
    return NextResponse.json(
      { success: false, error: 'Google OAuth is unavailable' },
      { status: 502 },
    )
  }

  return NextResponse.redirect(data.url)
}
