import 'server-only'

import { NextResponse } from 'next/server'
import { requireAdmin } from '@/src/actions/auth'
import { createClient } from '@/src/lib/supabase-server'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    await requireAdmin()

    const { studentId } = await params
    const parsedId = Number(studentId)

    if (!Number.isInteger(parsedId)) {
      return NextResponse.json({ ok: false, error: 'Invalid studentId' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data, error } = await supabase
      .from('score_sheets')
      .select('id, student_id, title, location, notes, total_score, created_at, score_rounds(total_score, score_arrows(score))')
      .eq('student_id', parsedId)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) {
      console.error('[GET /api/rapot/:studentId/history] error:', error)
      return NextResponse.json({ ok: false, error: 'Failed to fetch history' }, { status: 500 })
    }

    const history = (data ?? []).map((row) => {
      const rounds = Array.isArray(row.score_rounds) ? row.score_rounds : []
      const roundsSum = rounds.reduce((sum, round) => sum + (round.total_score ?? 0), 0)
      const totalScoreResolved = row.total_score ?? roundsSum
      const arrowsCount = rounds.reduce(
        (sum, round) => sum + (Array.isArray(round.score_arrows) ? round.score_arrows.length : 0),
        0,
      )
      return {
        sheet_id: row.id,
        student_id: row.student_id,
        title: row.title,
        location: row.location,
        notes: row.notes,
        created_at: row.created_at,
        total_score_resolved: totalScoreResolved,
        arrows_count: arrowsCount,
        avg_per_arrow: arrowsCount > 0 ? totalScoreResolved / arrowsCount : null,
      }
    })

    return NextResponse.json({ ok: true, data: history })
  } catch (error) {
    console.error('[GET /api/rapot/:studentId/history] unexpected:', error)

    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
    }

    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 })
    }

    return NextResponse.json({ ok: false, error: 'Internal Server Error' }, { status: 500 })
  }
}
