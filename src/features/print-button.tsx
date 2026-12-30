'use client'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui'

export const PrintButton = () => <Button variant="secondary" onClick={() => window.print()}><Printer aria-hidden className="size-4" />Cetak</Button>
