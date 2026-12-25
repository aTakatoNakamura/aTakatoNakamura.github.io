export interface AboutItem {
  title: string
  kind: string
  body: string
  tags?: string[]
  links?: { label: string; href: string }[]
}

/** 自己紹介。並びは variants/desk.ts の小物と対応している */
export const ABOUT: AboutItem[] = [
  {
    title: 'バイオリン',
    kind: '趣味',
    body: 'アマチュアオーケストラで弾いています。',
  },
  {
    title: 'TypeScriptとWeb',
    kind: 'よく使う技術',
    body: 'TypeScriptを中心に、画面からサーバー、クラウドまで触っています。',
    tags: ['TypeScript', 'React', 'Next.js', 'Express', 'Prisma', 'AWS'],
  },
  {
    title: '触って遊べるもの',
    kind: '実験',
    body: 'このサイトを作る途中でできた、3Dの小ネタです。',
    links: [
      { label: 'パイプに値を流す', href: '/?v=pipe' },
      { label: '名前を投げる', href: '/?v=name' },
    ],
  },
]
