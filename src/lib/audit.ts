import 'server-only'

import { getSupabaseAdmin } from './supabase-admin'

export type AuditInput = {
  actorId?: string | null
  actorRole?: string | null
  action: string
  tableName: string
  recordId?: string | null
  ipAddress?: string | null
  userAgent?: string | null
  metadata?: Record<string, unknown>
}

export async function writeAuditEvent(input: AuditInput) {
  try {
    const supabase = getSupabaseAdmin()
    const { error } = await supabase.from('audit_log').insert({
      actor_id: input.actorId ?? null,
      actor_role: input.actorRole ?? null,
      action: input.action,
      table_name: input.tableName,
      record_id: input.recordId ?? null,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      metadata: input.metadata ?? {},
    })

    if (error) {
      console.error('[audit] failed to write event:', error.message)
    }
  } catch (error) {
    console.warn('[audit] audit event skipped:', error instanceof Error ? error.message : 'unknown configuration error')
  }
}
