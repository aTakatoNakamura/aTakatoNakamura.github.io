import type { VariantHandle, VariantOptions } from './kit'

interface Variant {
  name: string
  hint: string
  /** 最初に選んでおく項目 */
  initial: number
  load(): Promise<{ create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle }>
}

export const VARIANTS: Record<string, Variant> = {
  stage: {
    name: 'ステージ',
    hint: '話を選ぶと、スクリーンと舞台の小道具が替わります。',
    initial: 3,
    load: () => import('./stage'),
  },
  desk: {
    name: '机',
    hint: '机の上のバイオリンやPCを押すと、紹介が出ます。',
    initial: 0,
    load: () => import('./desk'),
  },
}
