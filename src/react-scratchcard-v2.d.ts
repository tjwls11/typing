declare module 'react-scratchcard-v2' {
  import type { CanvasHTMLAttributes, ForwardRefExoticComponent, ReactNode, RefAttributes } from 'react'
  export type ScratchCardRef = { reset: () => void; revealAll: (options?: { duration?: number; blockSize?: number }) => void; isReady: boolean }
  type Cover = { type: 'color'; color: string } | { type: 'image'; image: string }
  type Brush = { type: 'circle'; radius: number } | { type: 'image'; image: string; width: number; height: number }
  export const Covers: { color: (color: string) => Cover; image: (image: string) => Cover }
  export const Brushes: { circle: (radius: number) => Brush; image: (image: string, width: number, height: number) => Brush }
  type Props = { width: number; height: number; cover?: Cover; brush?: Brush; finishPercent?: number; onComplete?: () => void; onScratchStart?: () => void; onScratch?: (percent: number) => void; lockOnComplete?: boolean; enabled?: boolean; children?: ReactNode; canvasProps?: CanvasHTMLAttributes<HTMLCanvasElement>; ariaLabel?: string }
  const ScratchCard: ForwardRefExoticComponent<Props & RefAttributes<ScratchCardRef>>
  export default ScratchCard
}
