import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { MissionId } from '../data/missions'

interface MissionContextValue {
  id: MissionId
  setId: (id: MissionId) => void
}

const MissionContext = createContext<MissionContextValue | null>(null)

export function MissionProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<MissionId>('iss')
  const value = useMemo(() => ({ id, setId }), [id])
  return <MissionContext.Provider value={value}>{children}</MissionContext.Provider>
}

export function useMission(): MissionContextValue {
  const value = useContext(MissionContext)
  if (!value) throw new Error('useMission must be used inside <MissionProvider>')
  return value
}
