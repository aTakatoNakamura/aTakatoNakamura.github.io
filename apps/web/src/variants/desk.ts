import * as THREE from 'three'
import { BLUE, INK, RED, YELLOW, createKit, type Kit, type VariantHandle, type VariantOptions } from './kit'
import { pipeOperator, tsuzumiGate } from './props'

/** 選んだ項目に合わせてPCに映す文字。並びは about.ts と対応 */
const SCREENS = [
  { text: ['♪', 'バイオリン'], color: '#ffffff', background: '#8e1f30' },
  { text: ['TypeScript', 'React / Next.js', 'AWS'], color: '#ffffff', background: BLUE },
  { text: ['value', '|> play'], color: INK, background: '#ffd95c' },
]

/** スタンドに立てたバイオリンと弓。底が y=0、高さ約3.3 */
function violin(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const black = kit.solid('#1d1a1c', 0.4)
  const varnish = kit.solid('#a5401a', 0.22)
  const maple = kit.solid('#c9793a', 0.35)

  kit.add(new THREE.CylinderGeometry(0.75, 0.82, 0.1, 40), black, root, 0, 0.05)
  kit.add(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 12), black, root, 0, 1.2, -0.3)
  const body = kit.group(root, 0, 0.28, 0)
  body.rotation.x = -0.1
  for (const x of [-0.24, 0.24]) {
    kit.add(kit.box(0.09, 0.09, 0.6, 0.03), black, root, x, 0.27, 0)
  }

  // 胴: 右半分の輪郭を左右に写す
  const half = [
    [0, 0], [0.32, 0.03], [0.56, 0.2], [0.61, 0.45], [0.5, 0.68], [0.47, 0.76],
    [0.36, 0.88], [0.35, 1.02], [0.45, 1.14], [0.49, 1.34], [0.42, 1.58], [0.22, 1.72], [0, 1.75],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const outline = [...half, ...half.slice(1, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y))]
  const shape = new THREE.Shape(new THREE.SplineCurve([...outline, outline[0]]).getPoints(120))
  const slab = (scale: number, depth: number, z: number, material: THREE.Material) => {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      bevelSegments: 4,
      curveSegments: 60,
    })
    const mesh = kit.add(geometry, material, body, 0, (1 - scale) * 0.86, z)
    mesh.scale.set(scale, scale, 1)
  }
  slab(0.95, 0.2, -0.1, maple)
  slab(1, 0.02, 0.12, varnish)

  // ネック・指板・渦巻き
  kit.add(kit.box(0.17, 1.2, 0.13, 0.04), maple, body, 0, 2.2, 0.1)
  kit.add(kit.box(0.2, 1.75, 0.07, 0.03), black, body, 0, 1.92, 0.24)
  kit.add(kit.box(0.17, 0.42, 0.17, 0.05), maple, body, 0, 2.95, 0.1)
  const scroll = kit.add(new THREE.TorusGeometry(0.1, 0.06, 12, 24), maple, body, 0, 3.2, 0.1)
  scroll.rotation.y = Math.PI / 2
  ;[2.84, 2.93, 3.02, 3.11].forEach((y, i) => {
    const side = i % 2 ? 1 : -1
    const peg = kit.add(new THREE.CylinderGeometry(0.045, 0.025, 0.26, 10), black, body, side * 0.17, y, 0.1)
    peg.rotation.z = -side * (Math.PI / 2)
  })
  // 緒止め・駒・あご当て・f字孔・弦
  kit.add(kit.box(0.2, 0.5, 0.05, 0.02), black, body, 0, 0.33, 0.24)
  kit.add(kit.box(0.34, 0.05, 0.13, 0.02), '#ecc58c', body, 0, 0.78, 0.23)
  const chin = kit.add(new THREE.SphereGeometry(0.22, 24, 16), black, body, -0.3, 0.17, 0.2)
  chin.scale.set(1, 0.75, 0.3)
  for (const side of [-1, 1]) {
    const hole = kit.group(body, side * 0.26, 0.82, 0.182)
    hole.rotation.z = side * 0.16
    kit.add(kit.box(0.028, 0.3, 0.012, 0.004), black, hole)
    for (const end of [-1, 1]) {
      kit.add(new THREE.SphereGeometry(0.032, 10, 8), black, hole, end * -0.025, end * 0.16).scale.z = 0.3
    }
  }
  const string = new THREE.MeshStandardMaterial({ color: '#f2f2f2', metalness: 0.6, roughness: 0.3 })
  for (const x of [-0.06, -0.02, 0.02, 0.06]) {
    kit.add(new THREE.CylinderGeometry(0.006, 0.006, 2.3, 5), string, body, x, 1.68, 0.3)
  }

  // 弓はスタンドに立てかける
  const bow = kit.group(root, 0.86, 0.08, 0.1)
  bow.rotation.z = 0.1
  kit.add(new THREE.CylinderGeometry(0.03, 0.035, 3, 10), '#5b2a14', bow, 0, 1.5)
  kit.add(kit.box(0.02, 2.75, 0.07, 0.005), '#fbf6ea', bow, -0.11, 1.5)
  kit.add(kit.box(0.15, 0.24, 0.09, 0.03), black, bow, -0.06, 0.26)
  kit.add(kit.box(0.14, 0.09, 0.07, 0.03), '#5b2a14', bow, -0.06, 2.93)
  return root
}

function snowDome(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const gate = tsuzumiGate(kit, root)
  gate.scale.setScalar(0.5)
  gate.position.y = 0.42
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#d8efff',
    transparent: true,
    opacity: 0.25,
    roughness: 0.05,
    clearcoat: 1,
    depthWrite: false,
  })
  kit.add(new THREE.SphereGeometry(1.15, 40, 28), glass, root, 0, 1.32).castShadow = false
  kit.add(new THREE.CylinderGeometry(0.8, 0.92, 0.42, 40), BLUE, root, 0, 0.23)
  for (let n = 0; n < 22; n++) {
    const angle = n * 2.4
    const r = 0.65 + (n % 3) * 0.12
    kit.add(
      new THREE.SphereGeometry(0.028, 6, 5),
      '#ffffff',
      root,
      Math.cos(angle) * r,
      0.75 + (n / 22) * 1.1,
      Math.sin(angle) * r,
    ).castShadow = false
  }
  return root
}

/** 自己紹介の机。押せるのはバイオリン・ノートPC・|> の置物で、ほかは飾り */
export function create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle {
  const kit = createKit(canvas, {
    background: '#f6cdb4',
    paused: options.paused,
    view: { at: [0, 0.9, 0.2], width: 15.2, height: 10, yaw: -0.14, pitch: 0.36 },
  })
  const { scene } = kit
  kit.add(kit.box(13, 0.45, 7.6, 0.14), '#b87440', scene, 0, -0.23, 0)
  for (const [x, z] of [[-5.9, 3.2], [5.9, 3.2], [-5.9, -3.2], [5.9, -3.2]]) {
    kit.add(kit.box(0.5, 6, 0.5), '#8f5529', scene, x, -3.3, z)
  }

  // ノートPC
  const laptop = kit.group(scene, 0.3, 0, -0.9)
  kit.add(kit.box(4.7, 0.16, 2.9, 0.07), '#d9dde4', laptop, 0, 0.1, 0.6)
  kit.add(kit.box(4.1, 0.04, 1.35, 0.02), INK, laptop, 0, 0.19, 0.25)
  kit.add(kit.box(1.4, 0.03, 0.8, 0.01), '#c2c8d2', laptop, 0, 0.19, 1.5)
  const lid = kit.group(laptop, 0, 0.15, -0.85)
  lid.rotation.x = -0.2
  kit.add(kit.box(4.7, 3, 0.14, 0.07), INK, lid, 0, 1.5)
  let selected = options.selected ?? 0
  const first = SCREENS[selected]
  const screen = kit.label(lid, 4.4, 2.7, first.text, first.color, first.background)
  screen.mesh.position.set(0, 1.5, 0.08)

  // 電気スタンド
  const lamp = kit.group(scene, 5.3, 0, -2.5)
  lamp.rotation.y = Math.PI
  kit.add(new THREE.CylinderGeometry(0.75, 0.8, 0.16, 36), RED, lamp, 0, 0.08)
  kit.add(new THREE.CylinderGeometry(0.07, 0.07, 3.5, 12), INK, lamp, 0.25, 1.8).rotation.z = -0.15
  const shade = kit.add(new THREE.CylinderGeometry(0.3, 0.85, 0.9, 36, 1, true), RED, lamp, 0.75, 3.6)
  shade.rotation.z = 0.4
  ;(shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
  const bulb = new THREE.MeshBasicMaterial({ color: '#fff3c4' })
  kit.add(new THREE.SphereGeometry(0.3, 20, 14), bulb, lamp, 0.85, 3.35).castShadow = false
  const glow = new THREE.PointLight('#ffd99a', 14, 9)
  glow.position.set(4.2, 2.8, -1.7)
  scene.add(glow)

  // 飾り: 本とマグカップ、金沢のスノードーム
  const books = kit.group(scene, 4.95, 0, -0.5)
  ;[BLUE, YELLOW, RED, '#f4ead7'].forEach((color, i) => {
    kit.add(kit.box(2.1 - i * 0.15, 0.3, 1.45, 0.05), color, books, 0, 0.16 + i * 0.31).rotation.y =
      [0.1, -0.08, 0.16, -0.05][i]
  })
  const mug = kit.group(books, 0.1, 1.24, 0)
  kit.add(new THREE.CylinderGeometry(0.4, 0.36, 0.8, 32), '#ffffff', mug, 0, 0.4)
  kit.add(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 32), '#5b3420', mug, 0, 0.8)
  kit.add(new THREE.TorusGeometry(0.24, 0.07, 12, 24), '#ffffff', mug, 0.44, 0.42)
  const dome = snowDome(kit, scene)
  dome.position.set(-1.7, 0, 2.6)
  dome.scale.setScalar(0.8)

  // 押せる物
  const violinRoot = violin(kit, scene)
  violinRoot.position.set(-4.4, 0, 0)
  violinRoot.rotation.y = 0.18
  const toy = kit.group(scene, 2.2, 0, 3)
  pipeOperator(kit, toy).scale.setScalar(0.7)
  const items = [
    { root: violinRoot, base: 1.15, turn: 0.18, sway: 0.14, lift: 0 },
    { root: laptop, base: 1, turn: 0, sway: 0, lift: 0 },
    { root: toy, base: 1, turn: 0, sway: 0.25, lift: 0 },
  ]
  items.forEach(({ root }, i) => kit.clickable(root, () => options.onSelect(i)))

  kit.start((dt, time) => {
    items.forEach((item, i) => {
      item.lift = kit.damp(item.lift, i === selected ? 1 : 0, 8, dt)
      item.root.scale.setScalar(item.base * (1 + item.lift * (i === 1 ? 0.04 : 0.12)))
      item.root.rotation.y = item.turn + item.lift * Math.sin(time * 1.1) * item.sway
    })
  })
  return {
    select(index) {
      if (index === null) return
      selected = index
      const { text, color, background } = SCREENS[index]
      screen.set(text, color, background)
    },
    setPaused: kit.setPaused,
    dispose: kit.dispose,
  }
}
