export interface Talk {
  kind: string
  date: string
  title: string
  event?: string
  href: string
}

// 古い順。scene.ts の場面の並びと対応している
export const TALKS: Talk[] = [
  {
    kind: '外部登壇',
    date: '2025/11/23',
    title: 'パイプ演算子をTypeScriptに勝手に実装して遊ぶ話',
    event: 'TSKaigi Hokuriku',
    href: 'https://atakatonakamura.github.io/TSKaigi_Hokuriku/1',
  },
  {
    kind: '社内勉強会',
    date: '2025/12/17',
    title: 'TSKaigi HokurikuでLT登壇してきた話',
    href: '/slides/20251217',
  },
  {
    kind: '社内勉強会',
    date: '2026/08/19',
    title: 'CDKが多言語で使用できる仕組み',
    href: '/slides/jsii',
  },
  {
    kind: '社内勉強会',
    date: '2026/12/09',
    title: 'その CSP、ちゃんと効いてる？',
    href: '/slides/csp',
  },
]
