import { useEffect, useRef, useState } from 'react'
import { ABOUT } from './about'
import { Switcher } from './Switcher'
import { TALKS } from './talks'
import type { VariantHandle } from './variants/kit'
import { VARIANTS } from './variants/list'

const newestFirst = TALKS.map((talk, index) => ({ talk, index })).reverse()

interface ListProps {
  selected: number | null
  /** なければ、題名をそのままリンクにする */
  onSelect?: (index: number) => void
}

function TalkList({ selected, onSelect }: ListProps) {
  return (
    <>
      <h2 className="list-title">登壇・勉強会</h2>
      <ul className="talks">
        {newestFirst.map(({ talk, index }) => {
          const text = (
            <>
              <span className="talk-title">{talk.title}</span>
              <span className="talk-meta">
                {talk.date} {talk.event ?? talk.kind}
              </span>
            </>
          )
          return (
            <li key={talk.href}>
              {onSelect ? (
                <>
                  <button
                    type="button"
                    className="talk"
                    aria-pressed={index === selected}
                    onClick={() => onSelect(index)}
                  >
                    {text}
                  </button>
                  {index === selected && (
                    <a className="slides" href={talk.href} target="_blank" rel="noreferrer">
                      スライドを見る
                    </a>
                  )}
                </>
              ) : (
                <a href={talk.href} target="_blank" rel="noreferrer">
                  {text}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

function AboutList({ selected, onSelect }: ListProps) {
  return (
    <>
      <h2 className="list-title">自己紹介</h2>
      <ul className="talks">
        {ABOUT.map((item, index) => (
          <li key={item.title}>
            <button
              type="button"
              className="talk"
              aria-expanded={index === selected}
              onClick={() => onSelect?.(index)}
            >
              <span className="talk-title">{item.title}</span>
              <span className="talk-meta">{item.kind}</span>
            </button>
            {index === selected && (
              <div className="about">
                <p>{item.body}</p>
                {item.tags && (
                  <ul className="tags">
                    {item.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                )}
                {item.links && (
                  <div className="about-links">
                    {item.links.map((link) => (
                      <a key={link.href} className="slides" href={link.href}>
                        {link.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

export default function VariantPage({ id }: { id: string }) {
  const variant = VARIANTS[id]
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<VariantHandle | null>(null)
  const [selected, setSelected] = useState(variant.initial)
  const [paused, setPaused] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const latest = useRef({ selected, paused })

  useEffect(() => {
    latest.current = { selected, paused }
    handleRef.current?.select?.(selected)
    handleRef.current?.setPaused(paused)
  }, [selected, paused])

  useEffect(() => {
    let cancelled = false
    variant
      .load()
      .then(({ create }) => {
        if (cancelled || !canvasRef.current) return
        handleRef.current = create(canvasRef.current, { ...latest.current, onSelect: setSelected })
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.warn('3D表示を開始できませんでした', error)
        setStatus('failed')
      })
    return () => {
      cancelled = true
      handleRef.current?.dispose()
      handleRef.current = null
    }
  }, [variant])

  const isName = id === 'name'
  return (
    <div className={`app variant v-${id} ${status}`}>
      <canvas ref={canvasRef} className="stage" aria-hidden="true" />
      <Switcher current={id} />
      <main>
        <section>
          <div className="copy">
            <h1>Takato Nakamura</h1>
            {status !== 'failed' && <p className="hint">{variant.hint}</p>}
            {id === 'desk' ? (
              <AboutList selected={selected} onSelect={setSelected} />
            ) : (
              <TalkList selected={selected} onSelect={isName ? undefined : setSelected} />
            )}
            {status !== 'failed' && (
              <div className="controls">
                {isName && (
                  <>
                    <button type="button" onClick={() => handleRef.current?.action?.('scatter')}>
                      崩す
                    </button>
                    <button type="button" onClick={() => handleRef.current?.action?.('reset')}>
                      並べ直す
                    </button>
                  </>
                )}
                {!isName && (
                  <button type="button" className="quiet" onClick={() => setPaused((p) => !p)}>
                    {paused ? '動かす' : '動きを止める'}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      <footer>
        <a href="https://github.com/aTakatoNakamura" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </div>
  )
}
