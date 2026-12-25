import * as THREE from 'three'
import type { Kit } from './kit'

/**
 * 実物の寸法比（胴長 356mm = 1.75）で作ったバイオリンと弓。
 * 胴の下端が y=0、表板が +z を向く
 */
const LENGTH = 1.75
const TEXTURE_WIDTH = 1.1
/** 胴の中心からふちまで。横板30mmと板のふち4mmずつの比率 */
const EDGE_Z = 0.084
const ARCH = 0.06

const points = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y))

/** 右半分の輪郭。角で折れるよう、下・くびれ・上の3本に分ける */
const HALF_OUTLINE = [
  points([[0, 0], [0.2, 0.012], [0.38, 0.085], [0.485, 0.22], [0.511, 0.38], [0.47, 0.52], [0.405, 0.61], [0.385, 0.655], [0.405, 0.69]]),
  points([[0.405, 0.69], [0.335, 0.715], [0.29, 0.79], [0.274, 0.92], [0.278, 1.04], [0.305, 1.14], [0.36, 1.19]]),
  points([[0.36, 1.19], [0.338, 1.225], [0.352, 1.285], [0.395, 1.37], [0.413, 1.46], [0.39, 1.57], [0.31, 1.68], [0.17, 1.735], [0, LENGTH]]),
].flatMap((piece, i) => new THREE.SplineCurve(piece).getPoints(34).slice(i ? 1 : 0))

const OUTLINE = [
  ...HALF_OUTLINE,
  ...HALF_OUTLINE.slice(1, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y)),
]

const widthAt = (y: number) => {
  const next = HALF_OUTLINE.findIndex((p) => p.y >= y)
  if (next <= 0) return 0
  const [a, b] = [HALF_OUTLINE[next - 1], HALF_OUTLINE[next]]
  return THREE.MathUtils.mapLinear(y, a.y, b.y, a.x, b.x)
}

/** 角の出っ張りをならした幅。ふくらみは輪郭の角には従わない */
const smoothWidths = new Map<number, number>()
const smoothWidthAt = (y: number) => {
  let width = smoothWidths.get(y)
  if (width === undefined) {
    width = 0
    for (let i = -8; i <= 8; i++) width += widthAt(THREE.MathUtils.clamp(y + i * 0.016, 0, LENGTH)) / 17
    smoothWidths.set(y, width)
  }
  return width
}

/** 表板のふくらみ。横断面はふちで反り返る波形、縦は両端だけ落ちて中央は平ら */
function archHeight(x: number, y: number) {
  const across = Math.min(1, Math.abs(x) / Math.max(smoothWidthAt(y) - 0.03, 0.01))
  const end = Math.min(y, LENGTH - y)
  const along = THREE.MathUtils.smoothstep(end, 0.03, 0.46) ** 0.8
  return ARCH * (0.5 + 0.5 * Math.cos(Math.PI * across)) * along
}

/** ふくらみのある板 */
function archedPlate() {
  const COLUMNS = 48
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  HALF_OUTLINE.forEach(({ x: halfWidth, y }, row) => {
    for (let i = 0; i <= COLUMNS; i++) {
      const x = ((i / COLUMNS) * 2 - 1) * halfWidth
      position.push(x, y, archHeight(x, y))
      uv.push(x / TEXTURE_WIDTH + 0.5, y / LENGTH)
      if (row && i) {
        const b = row * (COLUMNS + 1) + i
        const a = b - COLUMNS - 1
        index.push(a - 1, a, b, a - 1, b, b - 1)
      }
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** 中心線 [y, z, 横幅の半分, 厚みの半分] に沿って断面をつなぐ。power が大きいほど断面が角ばる */
function loft(path: [number, number, number, number][], power = 2) {
  const SIDES = 24
  const position: number[] = []
  const index: number[] = []
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / power)
  path.forEach(([y, z, halfWidth, halfDepth], row) => {
    const before = path[Math.max(row - 1, 0)]
    const after = path[Math.min(row + 1, path.length - 1)]
    const tangent = new THREE.Vector2(after[0] - before[0], after[1] - before[1]).normalize()
    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * Math.PI * 2
      const out = round(Math.sin(angle)) * halfDepth
      position.push(round(Math.cos(angle)) * halfWidth, y - tangent.y * out, z + tangent.x * out)
      if (row) {
        const next = (i + 1) % SIDES
        const a = (row - 1) * SIDES
        const b = row * SIDES
        index.push(a + i, a + next, b + next, a + i, b + next, b + i)
      }
    }
  })
  for (const row of [0, path.length - 1]) {
    const center = position.length / 3
    position.push(0, path[row][0], path[row][1])
    for (let i = 0; i < SIDES; i++) index.push(center, row * SIDES + i, row * SIDES + ((i + 1) % SIDES))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const toTexture = (canvas: HTMLCanvasElement) => {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** 木目・ニスの濃淡・ふちの線・f字孔を描いた板の模様 */
function plateTexture(kind: 'spruce' | 'maple') {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * LENGTH) / TEXTURE_WIDTH)
  const { width, height } = canvas
  const unit = width / TEXTURE_WIDTH
  const ctx = canvas.getContext('2d')!
  const px = (x: number) => (x / TEXTURE_WIDTH + 0.5) * width
  const py = (y: number) => (1 - y / LENGTH) * height
  ctx.fillStyle = kind === 'spruce' ? '#b9581a' : '#a04614'
  ctx.fillRect(0, 0, width, height)

  if (kind === 'spruce') {
    // 表板: 中央ほど細かい、まっすぐな縦の木目
    for (let x = 0; x < width; ) {
      ctx.fillStyle = `rgba(62, 24, 8, ${0.16 + Math.random() * 0.24})`
      ctx.fillRect(x, 0, 1.2 + Math.random() * 1.6, height)
      x += 5 + (Math.abs(x - width / 2) / width) * 12 + Math.random() * 3
    }
    // ニスの擦れと色むら
    for (let i = 0; i < 90; i++) {
      const [x, y, radius] = [Math.random() * width, Math.random() * height, 40 + Math.random() * 150]
      const blot = ctx.createRadialGradient(x, y, 0, x, y, radius)
      const color = Math.random() > 0.45 ? '84, 22, 4' : '226, 140, 56'
      blot.addColorStop(0, `rgba(${color}, 0.13)`)
      blot.addColorStop(1, `rgba(${color}, 0)`)
      ctx.fillStyle = blot
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
    // 弓の松脂がたまる、指板と駒の間の明るい部分
    const rosin = ctx.createRadialGradient(width / 2, py(0.94), 0, width / 2, py(0.94), 0.2 * unit)
    rosin.addColorStop(0, 'rgba(236, 196, 140, 0.3)')
    rosin.addColorStop(1, 'rgba(236, 196, 140, 0)')
    ctx.fillStyle = rosin
    ctx.fillRect(0, 0, width, height)
  } else {
    // 裏板: 左右の板で傾きが変わる、横の杢
    for (let y = -80; y < height + 80; y += 15 + Math.random() * 12) {
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(70, 20, 4, 0.3)' : 'rgba(255, 190, 110, 0.2)'
      ctx.lineWidth = 7 + Math.random() * 8
      ctx.beginPath()
      ctx.moveTo(0, y - 55)
      ctx.quadraticCurveTo(width * 0.25, y + 12, width / 2, y)
      ctx.quadraticCurveTo(width * 0.75, y + 12, width, y - 55)
      ctx.stroke()
    }
  }

  const trace = (path: THREE.Vector2[]) => {
    ctx.beginPath()
    path.forEach((p, i) => (i ? ctx.lineTo(px(p.x), py(p.y)) : ctx.moveTo(px(p.x), py(p.y))))
    ctx.closePath()
  }
  // ふちに向かって濃くなるニス
  ctx.lineJoin = 'round'
  for (let i = 1; i <= 14; i++) {
    ctx.strokeStyle = 'rgba(66, 14, 3, 0.065)'
    ctx.lineWidth = i * 0.026 * unit
    trace(OUTLINE)
    ctx.stroke()
  }
  // ふちの内側に沿う象嵌（パーフリング）
  const inset = OUTLINE.map((p, i) => {
    const before = OUTLINE.at(i - 1)!
    const after = OUTLINE[(i + 1) % OUTLINE.length]
    const along = after.clone().sub(before).normalize()
    return new THREE.Vector2(p.x - along.y * 0.021, p.y + along.x * 0.021)
  })
  trace(inset)
  ctx.strokeStyle = '#1f0a04'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = '#a87a48'
  ctx.lineWidth = 1.6
  ctx.stroke()

  if (kind === 'spruce') {
    ctx.strokeStyle = ctx.fillStyle = '#120604'
    ctx.lineCap = 'round'
    for (const side of [-1, 1]) {
      const X = (x: number) => px(side * x)
      const curve = (lineWidth: number) => {
        ctx.lineWidth = lineWidth * unit
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.moveTo(X(0.112), py(0.945))
      ctx.bezierCurveTo(X(0.12), py(1.005), X(0.17), py(1.005), X(0.172), py(0.92))
      ctx.bezierCurveTo(X(0.174), py(0.86), X(0.192), py(0.75), X(0.194), py(0.685))
      ctx.bezierCurveTo(X(0.196), py(0.6), X(0.245), py(0.595), X(0.254), py(0.655))
      curve(0.013)
      ctx.beginPath()
      ctx.moveTo(X(0.172), py(0.91))
      ctx.bezierCurveTo(X(0.176), py(0.85), X(0.19), py(0.76), X(0.194), py(0.7))
      curve(0.026)
      for (const [x, y, radius] of [[0.12, 0.94, 0.021], [0.246, 0.662, 0.027]]) {
        ctx.beginPath()
        ctx.arc(X(x), py(y), radius * unit, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.moveTo(X(0.158), py(0.795))
      ctx.lineTo(X(0.208), py(0.805))
      curve(0.007)
    }
  }
  return toTexture(canvas)
}

/** 木目の細かい凹凸。光の当たり方を均一にしないためのもの */
function grainBump() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 512, 512)
  for (let x = 0; x < 512; x += 2 + Math.random() * 3) {
    const tone = Math.round(90 + Math.random() * 70)
    ctx.fillStyle = `rgb(${tone}, ${tone}, ${tone})`
    ctx.fillRect(x, 0, 1.5, 512)
  }
  return new THREE.CanvasTexture(canvas)
}

/** 横板に使う、縞の入った楓 */
function flameTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#7d3d1a'
  ctx.fillRect(0, 0, 256, 256)
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 ? 'rgba(60, 16, 4, 0.35)' : 'rgba(255, 180, 100, 0.2)'
    ctx.fillRect(x, 0, 9, 256)
  }
  const texture = toTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(1.5, 1.5)
  return texture
}

function bridgeShape() {
  const shape = new THREE.Shape()
  shape.moveTo(-0.1, 0)
  shape.lineTo(-0.05, 0)
  shape.quadraticCurveTo(0, 0.05, 0.05, 0)
  shape.lineTo(0.1, 0)
  shape.quadraticCurveTo(0.07, 0.045, 0.092, 0.085)
  shape.lineTo(0.084, 0.135)
  shape.quadraticCurveTo(0, 0.19, -0.084, 0.135)
  shape.lineTo(-0.092, 0.085)
  shape.quadraticCurveTo(-0.07, 0.045, -0.1, 0)
  for (const [x, y, radius] of [[0, 0.09, 0.019], [-0.055, 0.075, 0.014], [0.055, 0.075, 0.014]]) {
    shape.holes.push(new THREE.Path().absarc(x, y, radius, 0, Math.PI * 2, true) as THREE.Path)
  }
  return shape
}

/**
 * あご当て（ガルネリ型）。左の広い皿から、緒止めをまたぐ細い腕が右へ伸びる。
 * 皿はなめらかにくぼみ、外側と下側のふちが高い
 */
function chinRest() {
  const SIDES = 96
  const center = new THREE.Vector2(-0.25, 0.135)
  const rim = new THREE.CatmullRomCurve3(
    points([
      [0.1, 0.055], [0.108, 0.09], [0.075, 0.118], [0, 0.128], [-0.06, 0.155], [-0.11, 0.215], [-0.19, 0.262],
      [-0.3, 0.27], [-0.4, 0.238], [-0.452, 0.17], [-0.43, 0.095], [-0.35, 0.035], [-0.23, 0], [-0.09, 0.005], [0.03, 0.025],
    ]).map((p) => new THREE.Vector3(p.x, p.y, 0)),
    true,
  ).getSpacedPoints(SIDES).slice(0, SIDES)
  // [中心からの割合, 高さ]。皿の底 → ふちの山 → 側面 → 裏
  const profile: [number, number][] = [
    [0.15, 0.001], [0.3, 0.004], [0.45, 0.01], [0.6, 0.019], [0.72, 0.028], [0.82, 0.035], [0.89, 0.038],
    [0.95, 0.036], [0.985, 0.028], [1, 0.016], [0.985, 0.004], [0.94, -0.006], [0.8, -0.012], [0.4, -0.014],
  ]
  const baseAt = (x: number, y: number) =>
    0.155 + 0.03 * THREE.MathUtils.smoothstep(x, -0.16, -0.05) + 0.02 * THREE.MathUtils.clamp((0.135 - y) / 0.135, 0, 1)
  const position = [center.x, center.y, baseAt(center.x, center.y)]
  const index: number[] = []
  profile.forEach(([t, height], ring) => {
    rim.forEach((p, i) => {
      const x = THREE.MathUtils.lerp(center.x, p.x, t)
      const y = THREE.MathUtils.lerp(center.y, p.y, t)
      position.push(x, y, baseAt(x, y) + height)
      const next = (i + 1) % SIDES
      const outer = 1 + ring * SIDES
      const inner = outer - SIDES
      if (ring) index.push(inner + i, outer + i, outer + next, inner + i, outer + next, inner + next)
      else index.push(0, outer + i, outer + next)
    })
  })
  const last = 1 + (profile.length - 1) * SIDES
  const back = position.length / 3
  position.push(center.x, center.y, baseAt(center.x, center.y) - 0.014)
  for (let i = 0; i < SIDES; i++) index.push(back, last + ((i + 1) % SIDES), last + i)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export function violinBody(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const varnish = (options: THREE.MeshPhysicalMaterialParameters) =>
    new THREE.MeshPhysicalMaterial({
      roughness: 0.6,
      clearcoat: 0.16,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
      ...options,
    })
  const ebony = new THREE.MeshStandardMaterial({ color: '#0f0c0a', roughness: 0.6, envMapIntensity: 0.5, side: THREE.DoubleSide })
  const steel = new THREE.MeshStandardMaterial({ color: '#a9aaa8', roughness: 0.42, metalness: 0.8 })
  const neckWood = varnish({ color: '#8c4016' })

  // 胴: 横板、ふちの張り出し、表板と裏板
  const outline = new THREE.Shape(OUTLINE)
  const inner = new THREE.Shape(
    OUTLINE.map((p, i) => {
      const along = OUTLINE[(i + 1) % OUTLINE.length].clone().sub(OUTLINE.at(i - 1)!).normalize()
      return new THREE.Vector2(p.x - along.y * 0.018, p.y + along.x * 0.018)
    }),
  )
  const ribs = new THREE.ExtrudeGeometry(inner, { depth: (EDGE_Z - 0.02) * 2, bevelEnabled: false })
  kit.add(ribs, varnish({ map: flameTexture() }), root, 0, 0, -EDGE_Z + 0.02)
  const rim = new THREE.ExtrudeGeometry(outline, {
    depth: 0.008,
    bevelSize: 0.011,
    bevelOffset: -0.011,
    bevelThickness: 0.011,
    bevelSegments: 4,
  })
  const rimMaterial = varnish({ color: '#4f210f' })
  kit.add(rim, rimMaterial, root, 0, 0, EDGE_Z - 0.027)
  kit.add(rim, rimMaterial, root, 0, 0, -EDGE_Z + 0.019)
  const plate = archedPlate()
  kit.add(plate, varnish({ map: plateTexture('spruce'), bumpMap: grainBump(), bumpScale: 0.6 }), root, 0, 0, EDGE_Z - 0.002)
  kit.add(plate, varnish({ map: plateTexture('maple') }), root, 0, 0, -EDGE_Z + 0.002).rotation.y = Math.PI

  // ネック、糸巻き箱、渦巻き
  kit.add(
    loft([[1.7, 0.07, 0.1, 0.11], [1.75, 0.075, 0.086, 0.104], [1.8, 0.108, 0.077, 0.068], [1.88, 0.118, 0.073, 0.052], [2.1, 0.107, 0.067, 0.047], [2.38, 0.09, 0.06, 0.044]]),
    neckWood,
    root,
  )
  const scroll: [number, number, number, number][] = [
    [2.36, 0.082, 0.06, 0.048],
    [2.42, 0.062, 0.066, 0.064],
    [2.55, 0.032, 0.061, 0.06],
    [2.66, 0.01, 0.05, 0.048],
  ]
  const TURNS = 1.85
  for (let i = 0; i <= 70; i++) {
    const t = i / 70
    const angle = Math.PI * (1 - t * TURNS * 2)
    const radius = 0.115 * (1 - t) ** 0.8 + 0.018
    scroll.push([
      2.74 + Math.sin(angle) * radius,
      0.137 + Math.cos(angle) * radius,
      0.046 + 0.05 * t,
      0.036 * (1 - t) + 0.012,
    ])
  }
  kit.add(loft(scroll, 3.2), neckWood, root)
  const slot = kit.add(kit.box(0.066, 0.25, 0.03, 0.01), ebony, root, 0, 2.53, 0.093)
  slot.rotation.x = -0.22
  const pegs = [2.45, 2.51, 2.57, 2.63].map((y, i) => {
    const side = i % 2 ? 1 : -1
    const z = 0.062 - (y - 2.42) * 0.22
    const shaft = kit.add(new THREE.CylinderGeometry(0.013, 0.018, 0.3, 12), ebony, root, side * 0.06, y, z)
    shaft.rotation.z = Math.PI / 2
    const collar = kit.add(new THREE.TorusGeometry(0.019, 0.008, 8, 16), ebony, root, side * 0.15, y, z)
    collar.rotation.y = Math.PI / 2
    const head = kit.add(new THREE.SphereGeometry(0.052, 20, 14), ebony, root, side * 0.215, y, z)
    head.scale.set(1.05, 0.95, 0.36)
    head.rotation.x = [0.5, -0.9, 1.2, -0.3][i]
    return new THREE.Vector3(side * 0.015, y, z + 0.045)
  })

  // 指板と上枕
  const top = archHeight(0, 0.79) + EDGE_Z
  kit.add(loft([[1.06, 0.224, 0.103, 0.019], [1.7, 0.18, 0.083, 0.019], [2.38, 0.134, 0.06, 0.016]], 2.5), ebony, root)
  kit.add(kit.box(0.118, 0.022, 0.05, 0.006), '#efe6d2', root, 0, 2.39, 0.135)

  // 緒止め、エンドピン、駒
  kit.add(loft([[0.05, 0.135, 0.035, 0.012], [0.12, 0.15, 0.042, 0.015], [0.4, 0.2, 0.06, 0.017], [0.55, 0.226, 0.077, 0.017], [0.59, 0.228, 0.071, 0.012]], 2.6), ebony, root)
  kit.add(new THREE.SphereGeometry(0.035, 16, 12), ebony, root, 0, -0.03, 0)
  kit.add(kit.box(0.13, 0.035, 0.05, 0.012), ebony, root, 0, 0.012, EDGE_Z)
  const bridge = new THREE.ExtrudeGeometry(bridgeShape(), { depth: 0.018, bevelEnabled: false, curveSegments: 12 })
  // 形は xy 平面に作ってあるので、表板から立つ向きに起こす
  kit.add(bridge, kit.solid('#dfb27a', 0.6), root, 0, 0.8, top - 0.006).rotation.x = Math.PI / 2

  // 弦: 緒止め → 駒 → 上枕 → 糸巻き
  const wire = (from: THREE.Vector3, to: THREE.Vector3, radius: number) => {
    const direction = to.clone().sub(from)
    const mesh = kit.add(
      new THREE.CylinderGeometry(radius, radius, direction.length(), 6),
      steel,
      root,
      ...from.clone().add(to).multiplyScalar(0.5).toArray(),
    )
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  }
  ;[-1.5, -0.5, 0.5, 1.5].forEach((n, i) => {
    const radius = 0.0036 - i * 0.0005
    const tail = new THREE.Vector3(n * 0.036, 0.55, 0.246)
    const saddle = new THREE.Vector3(n * 0.046, 0.79, top + 0.162 - n * n * 0.0075)
    const nut = new THREE.Vector3(n * 0.027, 2.39, 0.163)
    wire(tail, saddle, radius)
    wire(saddle, nut, radius)
    wire(nut, pegs[[0, 2, 3, 1][i]], radius)
  })
  kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10), steel, root, 0.054, 0.5, 0.245).rotation.x = Math.PI / 2

  // あご当て。胴の下のふちを、2本の留め金で上下からはさむ
  kit.add(chinRest(), ebony, root)
  const cork = kit.solid('#a77b50', 0.95)
  for (const x of [-0.24, -0.15]) {
    const y = -0.012 + Math.max(0, -x - 0.15) * 0.15
    kit.add(new THREE.CylinderGeometry(0.009, 0.009, 0.27, 12), steel, root, x, y, 0.025).rotation.x = Math.PI / 2
    kit.add(new THREE.CylinderGeometry(0.015, 0.015, 0.09, 14), steel, root, x, y, 0.03).rotation.x = Math.PI / 2
  }
  kit.add(kit.box(0.16, 0.06, 0.014, 0.006), steel, root, -0.195, 0.014, -EDGE_Z - 0.03)
  kit.add(kit.box(0.15, 0.045, 0.014, 0.004), cork, root, -0.195, 0.026, -EDGE_Z - 0.016)
  kit.add(kit.box(0.2, 0.05, 0.04, 0.006), cork, root, -0.2, 0.045, EDGE_Z + 0.03)
  return root
}

/** 弓。毛箱が下、先が上 */
function violinBow(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const wood = new THREE.MeshPhysicalMaterial({ color: '#4d2413', roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.4 })
  const ebony = kit.solid('#17120f', 0.4)
  const steel = new THREE.MeshStandardMaterial({ color: '#dfe2e6', roughness: 0.25, metalness: 0.85 })
  // 棹は毛のほうへゆるく反る
  const stick = new THREE.CatmullRomCurve3(
    [[0, 0], [0, 0.5], [-0.035, 1.6], [-0.025, 2.6], [0, 3.05]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
  )
  kit.add(new THREE.TubeGeometry(stick, 48, 0.021, 10), wood, root)
  kit.add(new THREE.CylinderGeometry(0.023, 0.023, 0.09, 12), steel, root, 0, -0.03)
  kit.add(new THREE.CylinderGeometry(0.026, 0.026, 0.3, 12), kit.solid('#2a1c16', 0.7), root, 0, 0.42)
  kit.add(new THREE.CylinderGeometry(0.0255, 0.0255, 0.16, 12), steel, root, 0, 0.65)
  kit.add(kit.box(0.11, 0.23, 0.06, 0.02), ebony, root, -0.062, 0.16)
  kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.064, 16), '#e8ecee', root, -0.066, 0.16).rotation.x = Math.PI / 2
  kit.add(kit.box(0.03, 0.05, 0.064, 0.008), steel, root, -0.105, 0.29)
  const tip = new THREE.Shape(new THREE.SplineCurve(
      points([[0.02, 2.98], [-0.03, 3.02], [-0.108, 3.068], [-0.125, 3.1], [-0.07, 3.108], [-0.01, 3.11], [0.02, 3.06]]),
    ).getPoints(40))
  kit.add(new THREE.ExtrudeGeometry(tip, { depth: 0.03, bevelSize: 0.006, bevelThickness: 0.006 }), wood, root, 0, 0, -0.015)
  kit.add(kit.box(0.007, 2.8, 0.05, 0.002), '#f7f1e2', root, -0.11, 1.69)
  return root
}

/** スタンドに立てたバイオリンと弓。底が y=0、高さ約3.2 */
export function violinOnStand(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const metal = kit.solid('#1d1a1c', 0.75)
  kit.add(new THREE.CylinderGeometry(0.62, 0.68, 0.08, 48), metal, root, 0, 0.04)
  kit.add(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 12), metal, root, 0, 1.17, -0.42).rotation.x = -0.03
  const body = kit.group(root, 0, 0.3, 0)
  body.rotation.x = -0.1
  violinBody(kit, body)
  // 胴を受ける腕と、ネックを支える腕
  for (const side of [-1, 1]) {
    const arm = new THREE.CatmullRomCurve3(
      [[0, 0.24, -0.42], [side * 0.26, 0.22, -0.2], [side * 0.27, 0.24, 0.16], [side * 0.27, 0.34, 0.22]].map(
        (p) => new THREE.Vector3(...(p as [number, number, number])),
      ),
    )
    kit.add(new THREE.TubeGeometry(arm, 24, 0.028, 10), metal, root)
    kit.add(new THREE.SphereGeometry(0.036, 14, 10), metal, root, ...arm.getPoint(1).toArray())
    const hook = new THREE.CatmullRomCurve3(
      [[0, 2.27, -0.45], [side * 0.13, 2.27, -0.32], [side * 0.13, 2.27, -0.06]].map(
        (p) => new THREE.Vector3(...(p as [number, number, number])),
      ),
    )
    kit.add(new THREE.TubeGeometry(hook, 16, 0.022, 8), metal, root)
    kit.add(new THREE.SphereGeometry(0.03, 14, 10), metal, root, ...hook.getPoint(1).toArray())
  }
  const bow = violinBow(kit, root)
  bow.position.set(0.74, 0.12, 0.1)
  bow.rotation.z = 0.07
  return root
}
