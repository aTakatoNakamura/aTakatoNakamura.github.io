import { useEffect, useRef, useState } from 'react'
import { INITIAL_PIPELINE, OPS, cycleOp } from './ops'
import type { SceneHandle } from './scene'
import { Switcher } from './Switcher'
import { TALKS } from './talks'

const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const sceneRef = useRef<SceneHandle | null>(null)
  const [pipeline, setPipeline] = useState(INITIAL_PIPELINE)
  const [paused, setPaused] = useState(prefersReducedMotion)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const latest = useRef({ pipeline, paused })

  useEffect(() => {
    latest.current = { pipeline, paused }
    sceneRef.current?.setPipeline(pipeline)
    sceneRef.current?.setPaused(paused)
  }, [pipeline, paused])

  useEffect(() => {
    let cancelled = false
    // three.js は大きいので、本文を先に表示してから読み込む
    import('./scene')
      .then(({ createScene }) => {
        if (cancelled || !canvasRef.current || !mainRef.current) return
        sceneRef.current = createScene(canvasRef.current, {
          ...latest.current,
          sections: [...mainRef.current.querySelectorAll('section')],
          onMachineClick: (slot) => setPipeline((p) => cycleOp(p, slot)),
        })
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.warn('3D表示を開始できませんでした', error)
        setStatus('failed')
      })
    return () => {
      cancelled = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  return (
    <div className={`app ${status}`}>
      <canvas ref={canvasRef} className="stage" aria-hidden="true" />
      <Switcher current="pipe" />
      <main ref={mainRef}>
        <section id="top">
          <div className="copy">
            <h1>Takato Nakamura</h1>
            <h2 className="list-title">登壇・勉強会</h2>
            <ul className="talks">
              {[...TALKS].reverse().map((talk) => (
                <li key={talk.href}>
                  <a href={talk.href} target="_blank" rel="noreferrer">
                    <span className="talk-title">{talk.title}</span>
                    <span className="talk-meta">
                      {talk.date} {talk.event ?? talk.kind}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            {status !== 'failed' && (
              <>
                <p className="pipeline">
                  <span>value</span>
                  {pipeline.map((op, slot) => (
                    <span key={slot} className="step">
                      |&gt;{' '}
                      <button
                        type="button"
                        style={{ backgroundColor: OPS[op].color }}
                        aria-label={`${slot + 1}番目の関数: ${OPS[op].name}。押すと切り替え`}
                        onClick={() => setPipeline((p) => cycleOp(p, slot))}
                      >
                        {OPS[op].name}
                      </button>
                    </span>
                  ))}
                </p>
                <div className="controls">
                  <button
                    type="button"
                    disabled={paused}
                    onClick={() => sceneRef.current?.boost()}
                  >
                    勢いよく流す
                  </button>
                  <button type="button" onClick={() => setPaused((p) => !p)}>
                    {paused ? '動かす' : '止める'}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {TALKS.map((talk) => (
          <section key={talk.href}>
            <div className="copy">
              <p className="meta">
                {talk.kind} <time dateTime={talk.date.replaceAll('/', '-')}>{talk.date}</time>
              </p>
              <h2>{talk.title}</h2>
              {talk.event && <p>@ {talk.event}</p>}
              <a className="slides" href={talk.href} target="_blank" rel="noreferrer">
                スライドを見る
              </a>
              <a className="back" href="#top">
                一覧に戻る
              </a>
            </div>
          </section>
        ))}
      </main>
      <footer>
        <a href="https://github.com/aTakatoNakamura" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </div>
  )
}

export default App
