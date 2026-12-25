import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const FONT = '"M PLUS Rounded 1c", system-ui, sans-serif'
export const INK = '#14213d'
export const BLUE = '#2459c4'
export const RED = '#e8412c'
export const YELLOW = '#ffc629'

export interface VariantHandle {
  select?(index: number | null): void
  action?(name: string): void
  setPaused(paused: boolean): void
  dispose(): void
}

export interface VariantOptions {
  selected: number | null
  paused: boolean
  onSelect(index: number): void
}

/** 画面に収めたい範囲と、それを見る角度 */
export interface View {
  at: [number, number, number]
  width: number
  height: number
  yaw: number
  pitch: number
}

interface KitOptions {
  background: string
  view: View
  paused: boolean
  /** side: 文字の反対側に絵を置く / top: 画面の上側に絵を置く */
  layout?: 'side' | 'top'
}

export type Kit = ReturnType<typeof createKit>

export function createKit(canvas: HTMLCanvasElement, options: KitOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(options.background)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.5
  room.dispose()
  pmrem.dispose()

  const sun = new THREE.DirectionalLight('#fff4e2', 2.2)
  sun.position.set(-9, 16, 13)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 4
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 })
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = options.paused
  let disposed = false

  const solid = (color: string, roughness = 0.45) =>
    new THREE.MeshStandardMaterial({ color, roughness })

  const add = (
    geometry: THREE.BufferGeometry,
    color: string | THREE.Material,
    parent: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const mesh = new THREE.Mesh(geometry, typeof color === 'string' ? solid(color) : color)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  const box = (w: number, h: number, d: number, radius = 0.08) =>
    new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, w / 2.01, h / 2.01, d / 2.01))

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }

  // ---- 文字を描いた板 ----
  const repaints: (() => void)[] = []
  const label = (
    parent: THREE.Object3D,
    width: number,
    height: number,
    text: string[],
    color = '#ffffff',
    background = '',
  ) => {
    const surface = document.createElement('canvas')
    surface.width = Math.round(width * 180)
    surface.height = Math.round(height * 180)
    const texture = new THREE.CanvasTexture(surface)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    let current = { text, color, background }
    const paint = () => {
      const ctx = surface.getContext('2d')!
      const { width: w, height: h } = surface
      ctx.clearRect(0, 0, w, h)
      if (current.background) {
        ctx.fillStyle = current.background
        ctx.fillRect(0, 0, w, h)
      }
      ctx.fillStyle = current.color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const row = (h * 0.86) / current.text.length
      ctx.font = `800 100px ${FONT}`
      const widest = Math.max(...current.text.map((line) => ctx.measureText(line).width))
      const size = Math.min(row * 0.76, ((w * 0.88) / widest) * 100)
      ctx.font = `800 ${size}px ${FONT}`
      const leading = Math.min(row, size * 1.4)
      current.text.forEach((line, i) => {
        ctx.fillText(line, w / 2, h / 2 + (i - (current.text.length - 1) / 2) * leading + size * 0.04)
      })
      texture.needsUpdate = true
    }
    paint()
    repaints.push(paint)
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, transparent: !background }),
    )
    parent.add(mesh)
    const set = (nextText: string[], nextColor: string, nextBackground: string) => {
      current = { text: nextText, color: nextColor, background: nextBackground }
      paint()
    }
    return { mesh, set }
  }
  document.fonts.load(`800 64px ${FONT}`, 'aに登壇').then(
    () => {
      if (!disposed) repaints.forEach((paint) => paint())
    },
    () => {},
  )

  // ---- カメラ ----
  const goal = options.view
  const now = {
    at: new THREE.Vector3(...goal.at),
    width: goal.width,
    height: goal.height,
    yaw: goal.yaw,
    pitch: goal.pitch,
  }
  const pointer = new THREE.Vector2()
  const tilt = new THREE.Vector2()
  let area = { width: 1, height: 1 }
  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    const narrow = width < 800
    const onTop = options.layout === 'top' || narrow
    renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.5 : 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const share = narrow ? 0.5 : 0.6
    area = onTop ? { width, height: height * share } : { width: width * 0.57, height }
    camera.setViewOffset(
      width,
      height,
      onTop ? 0 : -width * 0.21,
      onTop ? (height * (1 - share)) / 2 : 0,
      width,
      height,
    )
  }

  const damp = (from: number, to: number, speed: number, dt: number) =>
    reduceMotion.matches ? to : THREE.MathUtils.damp(from, to, speed, dt)

  const moveCamera = (dt: number) => {
    now.at.set(
      damp(now.at.x, goal.at[0], 4, dt),
      damp(now.at.y, goal.at[1], 4, dt),
      damp(now.at.z, goal.at[2], 4, dt),
    )
    now.width = damp(now.width, goal.width, 4, dt)
    now.height = damp(now.height, goal.height, 4, dt)
    now.yaw = damp(now.yaw, goal.yaw, 4, dt)
    now.pitch = damp(now.pitch, goal.pitch, 4, dt)
    tilt.x = reduceMotion.matches ? 0 : THREE.MathUtils.damp(tilt.x, pointer.x, 3, dt)
    tilt.y = reduceMotion.matches ? 0 : THREE.MathUtils.damp(tilt.y, pointer.y, 3, dt)
    const unitsPerPixel = Math.max(now.width / area.width, now.height / area.height)
    const distance =
      (unitsPerPixel * canvas.clientHeight) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const yaw = now.yaw + tilt.x * 0.07
    const pitch = now.pitch - tilt.y * 0.03
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(now.at)
    camera.lookAt(now.at)
  }

  // ---- クリック ----
  const raycaster = new THREE.Raycaster()
  const targets: { object: THREE.Object3D; onClick: () => void }[] = []
  const aim = (event: MouseEvent) => {
    raycaster.setFromCamera(
      new THREE.Vector2(
        (event.clientX / canvas.clientWidth) * 2 - 1,
        1 - (event.clientY / canvas.clientHeight) * 2,
      ),
      camera,
    )
    return raycaster
  }
  const pick = (event: MouseEvent) => {
    aim(event)
    let hit: THREE.Object3D | null =
      raycaster.intersectObjects(targets.map((t) => t.object))[0]?.object ?? null
    while (hit) {
      const found = targets.find((t) => t.object === hit)
      if (found) return found
      hit = hit.parent
    }
  }
  const events = new AbortController()
  const { signal } = events
  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return
      pointer.set((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1)
      if (targets.length) {
        canvas.style.cursor = event.target === canvas && pick(event) ? 'pointer' : ''
      }
    },
    { signal },
  )
  canvas.addEventListener('click', (event) => pick(event)?.onClick(), { signal })

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  let time = 0
  let lastFrame = performance.now()
  return {
    scene,
    camera,
    canvas,
    signal,
    solid,
    add,
    box,
    group,
    label,
    aim,
    damp,
    setPaused(next: boolean) {
      paused = next
    },
    clickable(object: THREE.Object3D, onClick: () => void) {
      targets.push({ object, onClick })
    },
    /** time は停止中は進まない。dt は切り替えの動きに使う */
    start(tick: (dt: number, time: number) => void) {
      const draw = (timestamp: number) => {
        const dt = Math.min(Math.max(timestamp - lastFrame, 0) / 1000, 0.05)
        lastFrame = timestamp
        if (!paused) time += dt
        moveCamera(dt)
        tick(dt, time)
        renderer.render(scene, camera)
      }
      // 1コマ描くまで物の位置が確定せず、クリック判定がずれるので、すぐ描く
      draw(performance.now())
      renderer.setAnimationLoop(draw)
    },
    dispose() {
      disposed = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      events.abort()
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        object.geometry.dispose()
        const material = object.material as THREE.Material & { map?: THREE.Texture | null }
        material.map?.dispose()
        material.dispose()
      })
      environment.dispose()
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
