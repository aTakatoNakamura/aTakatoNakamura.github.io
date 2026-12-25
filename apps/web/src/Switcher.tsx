const PAGES = [
  { id: 'stage', name: '登壇・勉強会', href: '/' },
  { id: 'desk', name: '自己紹介', href: '/?v=desk' },
]

export function Switcher({ current }: { current: string }) {
  return (
    <nav className="switcher" aria-label="ページ">
      {PAGES.map(({ id, name, href }) => (
        <a key={id} href={href} aria-current={id === current ? 'page' : undefined}>
          {name}
        </a>
      ))}
    </nav>
  )
}
