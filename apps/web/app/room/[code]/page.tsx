import { CODE_RE } from '@matgo/engine'
import { notFound } from 'next/navigation'
import { OnlineGame } from '@/components/online/online-game'

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!CODE_RE.test(code)) notFound()
  return <OnlineGame code={code} />
}
