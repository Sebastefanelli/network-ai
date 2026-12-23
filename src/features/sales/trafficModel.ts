import { createContext } from 'react'
import type { Model } from '../../ml/model'

export const TrafficModel = createContext<Model | null | undefined>(undefined)
