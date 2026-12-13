import { createContext, useContext } from 'react'
import type { ApodData, IssData, NeoData } from '../data/fallback'

export type FetchStatus = 'live' | 'cached' | 'fallback'

export interface FetchResult<T> {
  status: FetchStatus
  data: T
  fetchedAt?: number
  reason?: string
}

export interface NasaData {
  apod: FetchResult<ApodData>
  neo: FetchResult<NeoData>
  iss: FetchResult<IssData>
}

export const NasaDataContext = createContext<NasaData | null>(null)

export function useNasa(): NasaData {
  const value = useContext(NasaDataContext)
  if (!value) throw new Error('useNasa must be used inside <NasaDataContext.Provider>')
  return value
}
