import { MODES, TMode, UNITS } from '@matgo/engine'
import { redirect } from 'next/navigation'
import { SingleGame } from '@/components/single-game'

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; unit?: string }> }) {
  const { mode, unit } = await searchParams
  const u = Number(unit)
  if (!mode || !(mode in MODES) || !UNITS.includes(u)) redirect('/')
  return (
    <main className="play">
      <SingleGame key={`${mode}-${u}`} mode={mode as TMode} unit={u} />
    </main>
  )
}
