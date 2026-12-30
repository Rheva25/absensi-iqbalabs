import { readFile } from '@/server/services/common'
import { readSession } from '@/server/session'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await readSession()
  const file = session.state === 'ok' ? await readFile(session.ctx, (await params).id) : null
  if (!file) return new Response('Berkas tidak ditemukan.', { status: 404 })
  return new Response(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.mime,
      'Content-Disposition': file.mime === 'application/pdf' ? 'attachment; filename="lampiran.pdf"' : 'inline',
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}
