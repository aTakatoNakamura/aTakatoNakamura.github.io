import * as THREE from 'three'
import { BLUE, INK, RED, YELLOW, createKit, type Kit, type VariantHandle, type VariantOptions } from './kit'
import { pipeOperator, tsuzumiGate } from './props'
import { violinOnStand } from './violin'

/** 選んだ項目に合わせてPCに映す文字。並びは about.ts と対応 */
const SCREENS = [
  { text: ['♪', 'バイオリン'], color: '#ffffff', background: '#8e1f30' },
  { text: ['TypeScript', 'React / Next.js', 'AWS'], color: '#ffffff', background: BLUE },
  { text: ['value', '|> play'], color: INK, background: '#ffd95c' },
]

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
  const violinRoot = violinOnStand(kit, scene)
  violinRoot.position.set(-4.5, 0, 0.1)
  violinRoot.rotation.y = 0.18
  const toy = kit.group(scene, 2.2, 0, 3)
  pipeOperator(kit, toy).scale.setScalar(0.7)
  const items = [
    { root: violinRoot, base: 1.5, turn: 0.18, sway: 0.14, lift: 0 },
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
