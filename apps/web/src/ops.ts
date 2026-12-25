/** パイプラインに挟める関数。値の形と色を変える */
export const OPS = [
  { name: 'cube', color: '#e8412c' },
  { name: 'donut', color: '#7a3fc0' },
  { name: 'cone', color: '#0f8a7e' },
  { name: 'gem', color: '#d6286f' },
] as const

/** 各マシンに割り当てた関数（OPS の添字） */
export type Pipeline = readonly number[]

export const INITIAL_PIPELINE: Pipeline = [0, 1, 2]

export const cycleOp = (pipeline: Pipeline, slot: number): Pipeline =>
  pipeline.map((op, i) => (i === slot ? (op + 1) % OPS.length : op))
