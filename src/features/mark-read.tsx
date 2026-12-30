'use client'
import { readNotificationsAction } from '@/app/actions'
import { Button } from '@/components/ui'
import { useAction } from './use-action'

export function MarkRead() {
  const { run, pending } = useAction()
  return <Button variant="secondary" disabled={pending} onClick={() => run(readNotificationsAction)}>Tandai semua dibaca</Button>
}
