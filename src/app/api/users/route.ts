import { NextResponse } from 'next/server'
import { requireAdmin } from '@/src/actions/auth'
import { getUsers } from '@/src/actions/users'

export async function GET() {
  try {
    await requireAdmin()
    const users = await getUsers()
    return NextResponse.json(users)
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 })
    }
    console.error('[GET /api/users]', error)
    return NextResponse.json({ ok: false, error: 'Internal Server Error' }, { status: 500 })
  }
}
