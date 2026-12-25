import type { VariantHandle, VariantOptions } from './kit'

interface Variant {
  name: string
  hint: string
  /** 最初に選んでおく項目。null は選択なし */
  initial: number | null
  load(): Promise<{ create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle }>
}

export const VARIANTS: Record<string, Variant> = {
  stage: {
    name: 'ステージ',
    hint: '話を選ぶと、スクリーンと舞台セットが替わります。',
    initial: 3,
    load: () => import('./stage'),
  },
  desk: {
    name: '机',
    hint: '机の上のバイオリンやPCを押すと、紹介が出ます。',
    initial: 0,
    load: () => import('./desk'),
  },
  name: {
    name: '名前',
    hint: '文字をつかんで投げられます。',
    initial: null,
    load: () => import('./name'),
  },
}
