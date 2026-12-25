import type { VariantHandle, VariantOptions } from './kit'

interface Variant {
  name: string
  /** 最初に選んでおく項目 */
  initial: number
  load(): Promise<{ create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle }>
}

export const VARIANTS: Record<string, Variant> = {
  stage: {
    name: 'ステージ',
    initial: 3,
    load: () => import('./stage'),
  },
  desk: {
    name: '机',
    initial: 0,
    load: () => import('./desk'),
  },
}
