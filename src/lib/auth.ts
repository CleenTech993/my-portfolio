import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export function useAdminSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [authorized, setAuthorized] = useState(false)

  useEffect(() => {
    const client = supabase
    if (!client) return

    let active = true

    const synchronize = async (nextSession: Session | null) => {
      if (!active) return
      setSession(nextSession)

      if (!nextSession) {
        setAuthorized(false)
        setLoading(false)
        return
      }

      const { data, error } = await client
        .from('app_admins')
        .select('user_id')
        .eq('user_id', nextSession.user.id)
        .maybeSingle()

      if (!active) return
      setAuthorized(!error && Boolean(data))
      setLoading(false)
    }

    void client.auth.getSession().then(({ data }) => synchronize(data.session))

    const { data: subscription } = client.auth.onAuthStateChange((_event, nextSession) => {
      void synchronize(nextSession)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  return { session, authorized, loading }
}
