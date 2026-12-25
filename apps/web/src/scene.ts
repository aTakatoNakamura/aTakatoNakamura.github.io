import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { OPS, type Pipeline } from './ops'

const FONT = '"M PLUS Rounded 1c", system-ui, sans-serif'
const INK = '#14213d'
const PIPE_BLUE = '#2459c4'

/** セクション間の距離（ワールド座標）。セクション i の中心は y = -SECTION_GAP * i */
const SECTION_GAP = 14
const BACKGROUNDS = ['#fff3cf', '#fde6ec', '#cfe7f8', '#fdeade', '#ebe6f7'].map(
  (c) => new THREE.Color(c),
)

const PIPE_RADIUS = 0.44
const ITEM_SPACING = 2.1
const FLOW_SPEED = 1.4

const MACHINE_POSITIONS = [
  new THREE.Vector3(0, 2.9, 0),
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, -2.9, 0),
]

const MAIN_PATH: [number, number, number][] = [
  [2.9, 12, 0],
  [2.9, 2.9, 0],
  [-2.9, 2.9, 0],
  [-2.9, 0, 0],
  [2.9, 0, 0],
  [2.9, -2.9, 0],
  [-3.6, -2.9, 0],
  [-3.6, -14, 0],
  [3.8, -14, 0],
  [3.8, -18.2, 0],
  [0, -18.2, 0],
  [0, -23, 0],
  [3.9, -23, -0.6],
  [3.9, -34, -0.6],
  [0, -34, 0],
  [0, -39.6, 0],
]

const LANGUAGES = [
  { name: 'Python', color: '#ffd43b', text: INK },
  { name: 'Java', color: '#c22f2f', text: '#ffffff' },
  { name: 'C#', color: '#6a3fb5', text: '#ffffff' },
  { name: 'Go', color: '#a5e6f5', text: INK },
]

export interface SceneHandle {
  setPipeline(pipeline: Pipeline): void
  setPaused(paused: boolean): void
  boost(): void
  dispose(): void
}

interface SceneOptions {
  pipeline: Pipeline
  paused: boolean
  sections: HTMLElement[]
  onMachineClick(slot: number): void
}

/** 折れ線の角を丸めて、配管らしい「直管 + エルボ」の経路にする */
function plumb(points: [number, number, number][], radius = 0.95) {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const p = points.map((v) => new THREE.Vector3(...v))
  let cursor = p[0]
  for (let i = 1; i < p.length - 1; i++) {
    const before = p[i - 1].clone().sub(p[i])
    const after = p[i + 1].clone().sub(p[i])
    const r = Math.min(radius, before.length() / 2, after.length() / 2)
    const start = p[i].clone().addScaledVector(before.normalize(), r)
    const end = p[i].clone().addScaledVector(after.normalize(), r)
    path.add(new THREE.LineCurve3(cursor, start))
    path.add(new THREE.QuadraticBezierCurve3(start, p[i], end))
    cursor = end
  }
  path.add(new THREE.LineCurve3(cursor, p[p.length - 1]))
  return path
}

/** 経路上で target に最も近い点までの道のり */
function distanceTo(path: THREE.CurvePath<THREE.Vector3>, target: THREE.Vector3) {
  const length = path.getLength()
  let best = 0
  let bestGap = Infinity
  for (let d = 0; d < length; d += 0.05) {
    const gap = path.getPoint(d / length).distanceToSquared(target)
    if (gap < bestGap) {
      bestGap = gap
      best = d
    }
  }
  return best
}

export function createScene(
  canvas: HTMLCanvasElement,
  { pipeline: initialPipeline, paused: initialPaused, sections, onMachineClick }: SceneOptions,
): SceneHandle {
  // WebGL が使えない環境ではここで例外になり、呼び出し側が静的表示に切り替える
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.NoToneMapping

  let pipeline = initialPipeline
  let paused = initialPaused
  let disposed = false
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')

  const scene = new THREE.Scene()
  const background = BACKGROUNDS[0].clone()
  scene.background = background
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.55
  room.dispose()
  pmrem.dispose()

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120)

  const sun = new THREE.DirectionalLight('#fff6e6', 2.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 })
  scene.add(sun, sun.target)

  // 影だけを受ける背後の壁
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 60),
    new THREE.ShadowMaterial({ color: INK, opacity: 0.11 }),
  )
  wall.position.z = -2.4
  wall.receiveShadow = true
  scene.add(wall)

  const solid = (color: string, roughness = 0.35) =>
    new THREE.MeshStandardMaterial({ color, roughness })

  const addSolid = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = scene,
  ) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  // ---- 文字ラベル ----
  const labelPainters: (() => void)[] = []
  const makeLabel = (width: number, height: number, lines: () => string[], color: string) => {
    const surface = document.createElement('canvas')
    surface.width = Math.round(width * 200)
    surface.height = Math.round(height * 200)
    const texture = new THREE.CanvasTexture(surface)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const paint = () => {
      const ctx = surface.getContext('2d')!
      const text = lines()
      const row = surface.height / text.length
      ctx.clearRect(0, 0, surface.width, surface.height)
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      text.forEach((line, i) => {
        let size = row * 0.72
        ctx.font = `800 ${size}px ${FONT}`
        size *= Math.min(1, (surface.width * 0.92) / ctx.measureText(line).width)
        ctx.font = `800 ${size}px ${FONT}`
        ctx.fillText(line, surface.width / 2, row * (i + 0.53))
      })
      texture.needsUpdate = true
    }
    paint()
    labelPainters.push(paint)
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
    )
    return { mesh, paint }
  }
  document.fonts.load(`800 64px ${FONT}`, 'aに').then(
    () => {
      if (!disposed) labelPainters.forEach((paint) => paint())
    },
    () => {}, // フォントが読めなければ代替フォントのまま
  )

  // ---- パイプ ----
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#a9c6f5',
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    clearcoat: 1,
    envMapIntensity: 2,
    depthWrite: false,
  })
  const pipeMaterial = solid(PIPE_BLUE, 0.28)
  const collarGeometry = new THREE.CylinderGeometry(PIPE_RADIUS + 0.11, PIPE_RADIUS + 0.11, 0.24, 32)
  const UP = new THREE.Vector3(0, 1, 0)

  const addCollar = (curve: THREE.Curve<THREE.Vector3>, t: number) => {
    const collar = addSolid(collarGeometry, pipeMaterial)
    collar.position.copy(curve.getPoint(t))
    collar.quaternion.setFromUnitVectors(UP, curve.getTangent(t))
  }

  const drawPipe = (path: THREE.CurvePath<THREE.Vector3>) => {
    for (const curve of path.curves) {
      if (curve instanceof THREE.LineCurve3) {
        scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 1, PIPE_RADIUS, 32), glass))
      } else {
        addSolid(new THREE.TubeGeometry(curve, 18, PIPE_RADIUS + 0.03, 32), pipeMaterial)
        addCollar(curve, 0)
        addCollar(curve, 1)
      }
    }
  }

  const mainPath = plumb(MAIN_PATH)
  const mainLength = mainPath.getLength()
  drawPipe(mainPath)

  // ---- 1. 関数マシン ----
  const machines = MACHINE_POSITIONS.map((position, slot) => {
    const group = new THREE.Group()
    group.position.copy(position)
    scene.add(group)
    const material = solid(OPS[pipeline[slot]].color)
    const body = addSolid(new RoundedBoxGeometry(2.5, 1.6, 1.7, 5, 0.28), material, group)
    body.userData.slot = slot
    const label = makeLabel(2.2, 0.9, () => [OPS[pipeline[slot]].name], '#ffffff')
    label.mesh.position.z = 0.87
    group.add(label.mesh)
    return { group, material, body, label, distance: distanceTo(mainPath, position), pulse: 0 }
  })

  // ---- 2. パイプ演算子 |> ----
  const operator = new THREE.Group()
  operator.position.set(0, -SECTION_GAP, 0)
  scene.add(operator)
  const extrude = (points: [number, number][]) => {
    const geometry = new THREE.ExtrudeGeometry(
      new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
      { depth: 1.3, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 5 },
    )
    geometry.translate(0, 0, -0.65)
    return geometry
  }
  const operatorMaterial = solid('#ffffff', 0.3)
  addSolid(extrude([[-2.2, -2.7], [-1.4, -2.7], [-1.4, 2.7], [-2.2, 2.7]]), operatorMaterial, operator)
  addSolid(
    extrude([[-0.5, 2.5], [-0.5, 1.45], [1.5, 0], [-0.5, -1.45], [-0.5, -2.5], [2.6, -0.45], [2.6, 0.45]]),
    operatorMaterial,
    operator,
  )

  // ---- 3. LT会場と雪 ----
  const venueY = -SECTION_GAP * 2
  const frame = addSolid(new RoundedBoxGeometry(6.4, 3.9, 0.3, 4, 0.14), solid(INK))
  frame.position.set(-0.4, venueY + 1.7, 0.4)
  const slide = new THREE.Mesh(
    new THREE.PlaneGeometry(5.9, 3.4),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  )
  slide.position.set(-0.4, venueY + 1.7, 0.56)
  const slideText = makeLabel(5.2, 2, () => ['TSKaigi Hokuriku', 'LT登壇してきた話'], PIPE_BLUE)
  slideText.mesh.position.set(-0.4, venueY + 1.7, 0.58)
  scene.add(slide, slideText.mesh)

  const floor = addSolid(new RoundedBoxGeometry(6.8, 0.4, 3.6, 4, 0.14), solid('#ffffff'))
  floor.position.set(-0.4, venueY - 3.9, 1)
  const bodyGeometry = new THREE.CapsuleGeometry(0.36, 0.5, 8, 20)
  const headGeometry = new THREE.SphereGeometry(0.3, 24, 16)
  const headMaterial = solid(INK, 0.6)
  const shirts = ['#e8412c', '#ffc629', '#ffffff', '#7a3fc0'].map((c) => solid(c, 0.6))
  const audience = Array.from({ length: 9 }, (_, i) => {
    const front = i < 5
    const person = new THREE.Group()
    const x = front ? (i - 2) * 1.2 : (i - 6.5) * 1.2
    person.position.set(x - 0.4, venueY - 3.1, front ? 0.5 : 1.9)
    addSolid(bodyGeometry, shirts[i % shirts.length], person)
    addSolid(headGeometry, headMaterial, person).position.y = 0.86
    scene.add(person)
    return { person, baseY: person.position.y }
  })

  const SNOW_COUNT = 160
  const SNOW_HEIGHT = 15
  const snowPositions = new Float32Array(SNOW_COUNT * 3)
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 11
    snowPositions[i * 3 + 1] = venueY + (Math.random() - 0.5) * SNOW_HEIGHT
    snowPositions[i * 3 + 2] = Math.random() * 5 - 1.8
  }
  const snowGeometry = new THREE.BufferGeometry()
  const snowAttribute = new THREE.BufferAttribute(snowPositions, 3)
  snowGeometry.setAttribute('position', snowAttribute)
  const flake = document.createElement('canvas')
  flake.width = flake.height = 32
  const flakeContext = flake.getContext('2d')!
  flakeContext.fillStyle = '#ffffff'
  flakeContext.arc(16, 16, 15, 0, Math.PI * 2)
  flakeContext.fill()
  const snow = new THREE.Points(
    snowGeometry,
    new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(flake),
      size: 0.17,
      transparent: true,
      alphaTest: 0.4,
    }),
  )
  snow.frustumCulled = false
  scene.add(snow)

  // ---- 4. jsii: 1本のパイプが4言語に分かれる ----
  const HUB_Y = -39.6
  const OUTLET_Y = -44
  const BIN_Y = -45.7
  const hub = addSolid(new RoundedBoxGeometry(4.8, 1.7, 1.9, 5, 0.28), solid(INK))
  hub.position.set(0, HUB_Y, 0)
  const hubLabel = makeLabel(3, 1.2, () => ['jsii'], '#ffffff')
  hubLabel.mesh.position.set(0, HUB_Y, 0.97)
  scene.add(hubLabel.mesh)

  const branches = LANGUAGES.map((language, i) => {
    const from = (i - 1.5) * 1.15
    const to = (i - 1.5) * 2.1
    const route = (bottom: number) =>
      plumb([[from, HUB_Y, 0], [from, -41.5, 0], [to, -42.6, 0], [to, bottom, 0]], 0.5)
    drawPipe(route(OUTLET_Y))
    const bin = addSolid(new RoundedBoxGeometry(1.85, 1.3, 1.5, 4, 0.16), solid(language.color))
    bin.position.set(to, BIN_Y, 0)
    const label = makeLabel(1.6, 0.62, () => [language.name], language.text)
    label.mesh.position.set(to, BIN_Y, 0.77)
    scene.add(label.mesh)
    const path = route(BIN_Y)
    return { path, length: path.getLength(), bin, pulse: 0, material: solid(language.color, 0.25) }
  })

  // ---- 5. CSP: 許可した値だけがページに届き、それ以外は弾かれる ----
  const TRAY_Y = -46.7
  const GATE_Y = -54.4
  const PAGE_Y = -58.4
  const tray = addSolid(new RoundedBoxGeometry(8.6, 0.5, 1.9, 4, 0.16), solid(INK))
  tray.position.set(0, TRAY_Y, 0)
  const straightPipe = (top: number, bottom: number) => {
    const line = new THREE.LineCurve3(new THREE.Vector3(0, top, 0), new THREE.Vector3(0, bottom, 0))
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(line, 1, PIPE_RADIUS, 32), glass))
    addCollar(line, 1)
  }
  straightPipe(TRAY_Y, -51.4)
  straightPipe(GATE_Y, -56.5)
  const gate = addSolid(new RoundedBoxGeometry(5, 1.6, 1.8, 5, 0.28), solid(PIPE_BLUE))
  gate.position.set(0, GATE_Y, 0)
  const gateLabel = makeLabel(3, 1.1, () => ['CSP'], '#ffffff')
  gateLabel.mesh.position.set(0, GATE_Y, 0.92)
  scene.add(gateLabel.mesh)

  const page = addSolid(new RoundedBoxGeometry(6.6, 3.7, 0.9, 4, 0.18), solid('#ffffff'))
  page.position.set(0, PAGE_Y, 0)
  const pageParts: [number, number, number, number, string][] = [
    [0, 1.4, 6, 0.5, INK],
    [-1.55, -0.35, 2.6, 2, '#ffc629'],
    [1.5, 0.45, 2.7, 0.35, PIPE_BLUE],
    [1.5, -0.25, 2.7, 0.22, '#b9c4da'],
    [1.5, -0.7, 2.7, 0.22, '#b9c4da'],
    [1, -1.15, 1.7, 0.22, '#b9c4da'],
  ]
  for (const [x, y, width, height, color] of pageParts) {
    const part = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color }),
    )
    part.position.set(x, PAGE_Y + y, 0.47)
    scene.add(part)
  }

  const SCRIPT_SPACING = 2
  const scriptLoop = SCRIPT_SPACING * 6
  const hitDistance = TRAY_Y - (GATE_Y + 1.1)
  const allowedGeometry = new THREE.SphereGeometry(0.3, 28, 20)
  const blockedGeometry = new THREE.IcosahedronGeometry(0.36)
  const allowedMaterial = solid('#ffffff', 0.25)
  const blockedMaterial = solid('#e8412c', 0.3)
  const scripts = Array.from({ length: 6 }, (_, i) => {
    const allowed = i % 2 === 0
    const mesh = addSolid(
      allowed ? allowedGeometry : blockedGeometry,
      allowed ? allowedMaterial : blockedMaterial,
    )
    return { mesh, allowed, side: i % 4 === 1 ? 1 : -1, distance: i * SCRIPT_SPACING }
  })
  let gatePulse = 0
  const placeScript = (script: (typeof scripts)[number], step: number) => {
    const { mesh, allowed, side } = script
    const previous = script.distance
    script.distance = (previous + step) % scriptLoop
    const d = script.distance
    mesh.rotation.set(d * 0.9, d * 0.7, 0)
    mesh.scale.setScalar(1)
    if (allowed || d < hitDistance) {
      mesh.position.set(0, TRAY_Y - d, 0)
      return
    }
    if (previous < hitDistance) gatePulse = 1
    // 門に当たったあとは放物線で脇へ飛ばす
    const t = (d - hitDistance) / FLOW_SPEED
    mesh.position.set(side * 2.2 * t, GATE_Y + 1.1 + 2.6 * t - 2.4 * t * t, 0.7 * t)
    mesh.scale.setScalar(Math.max(0.001, 1 - Math.max(0, t - 1.3) * 2.5))
  }

  // ---- パイプを流れる値 ----
  const ballGeometry = new THREE.SphereGeometry(0.3, 28, 20)
  const shapeGeometries = [
    new RoundedBoxGeometry(0.46, 0.46, 0.46, 3, 0.06),
    new THREE.TorusGeometry(0.2, 0.1, 16, 32),
    new THREE.ConeGeometry(0.27, 0.5, 28),
    new THREE.OctahedronGeometry(0.33),
  ]
  const ballMaterial = solid('#ffffff', 0.25)
  const shapeMaterials = OPS.map((op) => solid(op.color, 0.25))
  const branchLength = Math.max(...branches.map((b) => b.length))
  const itemCount = Math.floor((mainLength + branchLength) / ITEM_SPACING)
  const loopLength = itemCount * ITEM_SPACING
  const items = Array.from({ length: itemCount }, (_, i) => {
    const mesh = addSolid(ballGeometry, ballMaterial)
    mesh.receiveShadow = false
    return { mesh, distance: i * ITEM_SPACING, lane: i % branches.length }
  })

  const placeItem = (item: (typeof items)[number], step: number) => {
    const { mesh, lane } = item
    const previous = item.distance
    item.distance = (previous + step) % loopLength
    const d = item.distance

    let stage = -1
    machines.forEach((machine, slot) => {
      if (d >= machine.distance) stage = slot
      if (previous < machine.distance && d >= machine.distance) machine.pulse = 1
    })
    mesh.geometry = stage < 0 ? ballGeometry : shapeGeometries[pipeline[stage]]

    if (d < mainLength) {
      mesh.visible = true
      mesh.material = stage < 0 ? ballMaterial : shapeMaterials[pipeline[stage]]
      mainPath.getPoint(d / mainLength, mesh.position)
    } else {
      const branch = branches[lane]
      const t = (d - mainLength) / branch.length
      if (mesh.visible && t >= 1 && previous < d) branch.pulse = 1
      mesh.visible = t < 1
      mesh.material = branch.material
      branch.path.getPoint(Math.min(t, 1), mesh.position)
    }
    mesh.rotation.set(d * 0.9, d * 0.7, 0)
  }

  // ---- カメラとスクロール ----
  let sectionCenters: number[] = []
  let distance = 20
  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    const narrow = width < 800
    renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.5 : 2))
    renderer.setSize(width, height, false)
    // 文字の反対側（広い画面は右、狭い画面は上）に絵が収まるよう距離と中心をずらす
    const areaWidth = narrow ? width : width * 0.56
    const areaHeight = narrow ? height * 0.56 : height
    const unitsPerPixel = Math.max(9.8 / areaWidth, 11 / areaHeight)
    camera.aspect = width / height
    distance = (unitsPerPixel * height) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    camera.setViewOffset(
      width,
      height,
      narrow ? 0 : -width * 0.21,
      narrow ? height * 0.19 : 0,
      width,
      height,
    )
    sectionCenters = sections.map((el) => {
      const rect = el.getBoundingClientRect()
      return rect.top + scrollY + rect.height / 2
    })
  }

  const scrollTarget = () => {
    const center = scrollY + innerHeight / 2
    const last = sectionCenters.length - 1
    if (last < 0 || center <= sectionCenters[0]) return 0
    for (let i = 0; i < last; i++) {
      if (center < sectionCenters[i + 1]) {
        return i + (center - sectionCenters[i]) / (sectionCenters[i + 1] - sectionCenters[i])
      }
    }
    return last
  }

  // ---- 入力 ----
  const pointer = new THREE.Vector2()
  const raycaster = new THREE.Raycaster()
  const pickMachine = (event: PointerEvent | MouseEvent) => {
    const ndc = new THREE.Vector2(
      (event.clientX / canvas.clientWidth) * 2 - 1,
      1 - (event.clientY / canvas.clientHeight) * 2,
    )
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(machines.map((m) => m.body))[0]
    return hit?.object.userData.slot as number | undefined
  }
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    pointer.set((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1)
    canvas.style.cursor =
      event.target === canvas && pickMachine(event) !== undefined ? 'pointer' : ''
  }
  const onClick = (event: MouseEvent) => {
    const slot = pickMachine(event)
    if (slot !== undefined) onMachineClick(slot)
  }
  addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('click', onClick)

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  sections.forEach((el) => observer.observe(el))
  resize()

  // ---- ループ ----
  let progress = scrollTarget()
  let boost = 0
  let time = 0
  let lastFrame = performance.now()
  const tilt = new THREE.Vector2()

  const render = (now: number) => {
    const dt = Math.min((now - lastFrame) / 1000, 0.05)
    lastFrame = now
    const still = reduceMotion.matches
    const moving = !paused
    if (moving) time += dt

    progress = still
      ? scrollTarget()
      : THREE.MathUtils.damp(progress, scrollTarget(), 6, dt)
    if (still) tilt.set(0, 0)
    else {
      tilt.x = THREE.MathUtils.damp(tilt.x, pointer.x, 3, dt)
      tilt.y = THREE.MathUtils.damp(tilt.y, pointer.y, 3, dt)
    }

    const focusY = -SECTION_GAP * progress
    const yaw = -0.16 + tilt.x * 0.1
    const pitch = 0.1 - tilt.y * 0.06
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * distance,
      focusY + Math.sin(pitch) * distance,
      Math.cos(yaw) * Math.cos(pitch) * distance,
    )
    camera.lookAt(0, focusY, 0)
    sun.position.set(-7, focusY + 11, 16)
    sun.target.position.set(0, focusY, 0)
    wall.position.y = focusY

    const from = Math.min(Math.floor(progress), BACKGROUNDS.length - 2)
    background.lerpColors(
      BACKGROUNDS[from],
      BACKGROUNDS[from + 1],
      THREE.MathUtils.smoothstep(progress - from, 0.25, 0.75),
    )

    boost = THREE.MathUtils.damp(boost, 0, 1.1, dt)
    const step = moving ? dt * FLOW_SPEED * (1 + boost) : 0
    items.forEach((item) => placeItem(item, step))
    scripts.forEach((script) => placeScript(script, step))
    gatePulse = THREE.MathUtils.damp(gatePulse, 0, 7, dt)
    gate.scale.y = 1 - (still ? 0 : gatePulse) * 0.08

    for (const machine of machines) {
      machine.pulse = THREE.MathUtils.damp(machine.pulse, 0, 7, dt)
      const squash = still ? 0 : machine.pulse
      machine.group.scale.set(1 + squash * 0.1, 1 - squash * 0.12, 1 + squash * 0.1)
    }
    for (const branch of branches) {
      branch.pulse = THREE.MathUtils.damp(branch.pulse, 0, 7, dt)
      branch.bin.scale.y = 1 - (still ? 0 : branch.pulse) * 0.1
    }

    operator.rotation.x = Math.sin(time * 0.6) * 0.1
    audience.forEach(({ person, baseY }, i) => {
      person.position.y = baseY + Math.max(0, Math.sin(time * 2.4 + i * 1.7)) * 0.1
    })
    if (moving) {
      for (let i = 0; i < SNOW_COUNT; i++) {
        const y = snowPositions[i * 3 + 1] - dt * (0.5 + (i % 5) * 0.12)
        snowPositions[i * 3 + 1] = y < venueY - SNOW_HEIGHT / 2 ? y + SNOW_HEIGHT : y
      }
      snowAttribute.needsUpdate = true
    }

    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(render)

  return {
    setPipeline(next) {
      pipeline = next
      machines.forEach((machine, slot) => {
        const { color } = OPS[next[slot]]
        if (machine.material.color.getHexString() === new THREE.Color(color).getHexString()) return
        machine.material.color.set(color)
        machine.label.paint()
        machine.pulse = 1
      })
    },
    setPaused(next) {
      paused = next
    },
    boost() {
      boost = 7
    },
    dispose() {
      disposed = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('click', onClick)
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return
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
