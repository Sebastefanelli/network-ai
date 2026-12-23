import { Download, Globe, MonitorPlay, Video, type LucideIcon } from 'lucide-react'
import type { Activity } from '../../domain/sale'

export const activities: Record<Activity, { name: string; hint: string; icon: LucideIcon }> = {
  web: { name: 'Navegación web', hint: 'Una página de 250 kB cada 20 s por usuario.', icon: Globe },
  streaming: {
    name: 'Streaming',
    hint: 'Video Full HD (1080p). Elegí el servidor como origen y los espectadores como destino.',
    icon: MonitorPlay,
  },
  calls: {
    name: 'Videollamadas',
    hint: 'Llamadas individuales HD (720p). Para simular la vuelta, agregá otra demanda en sentido inverso.',
    icon: Video,
  },
  downloads: {
    name: 'Descargas',
    hint: 'Un archivo de 75 MB por minuto por usuario, desde el servidor hacia los clientes.',
    icon: Download,
  },
}
