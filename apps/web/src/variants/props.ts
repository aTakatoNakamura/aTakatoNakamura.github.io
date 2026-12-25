import * as THREE from 'three'
import { BLUE, INK, YELLOW, type Kit } from './kit'

/** 登壇ごとの小道具。どれも底が y=0、高さ約2 */

const LANGUAGES = [
  { name: 'Python', color: '#ffd43b', text: INK },
  { name: 'Java', color: '#c22f2f', text: '#ffffff' },
  { name: 'C#', color: '#6a3fb5', text: '#ffffff' },
  { name: 'Go', color: '#a5e6f5', text: INK },
]

/** パイプ演算子 |> を配管が貫く */
export function pipeOperator(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const extrude = (points: [number, number][]) => {
    const geometry = new THREE.ExtrudeGeometry(
      new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
      { depth: 0.5, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 },
    )
    return geometry.translate(0, 0, -0.25)
  }
  const white = kit.solid('#ffffff')
  kit.add(extrude([[-1, 0.05], [-0.65, 0.05], [-0.65, 2.15], [-1, 2.15]]), white, root)
  kit.add(
    extrude([[-0.3, 2.1], [-0.3, 1.65], [0.5, 1.1], [-0.3, 0.55], [-0.3, 0.1], [0.95, 0.92], [0.95, 1.28]]),
    white,
    root,
  )
  const blue = kit.solid(BLUE, 0.3)
  kit.add(new THREE.CylinderGeometry(0.17, 0.17, 2.9, 24), blue, root, 0, 1.1).rotation.z = Math.PI / 2
  for (const x of [-1.4, 1.4]) {
    kit.add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 24), blue, root, x, 1.1).rotation.z = Math.PI / 2
  }
  return root
}

/** TSKaigi Hokuriku の開催地、金沢駅の鼓門 */
export function tsuzumiGate(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const wood = kit.solid('#cf8446', 0.6)
  const darkWood = kit.solid('#8f4f28', 0.6)
  const stone = kit.solid('#d5d8df', 0.8)
  const UP = new THREE.Vector3(0, 1, 0)
  const beam = (from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material) => {
    const direction = to.clone().sub(from)
    const mesh = kit.add(
      new THREE.CylinderGeometry(radius, radius, direction.length(), 8),
      material,
      root,
      ...from.clone().add(to).multiplyScalar(0.5).toArray(),
    )
    mesh.quaternion.setFromUnitVectors(UP, direction.normalize())
  }

  kit.add(kit.box(2.5, 0.36, 1.1, 0.05), stone, root, 0, 0.18)
  kit.label(root, 0.9, 0.34, ['金沢'], INK).mesh.position.set(0, 0.18, 0.56)

  // 鼓のようにくびれた柱: 上下の円を、ひねった斜めの材でつなぐ
  const BOTTOM = 0.42
  const TOP = 2.25
  for (const side of [-1, 1]) {
    const x = side * 0.76
    const COUNT = 14
    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * Math.PI * 2
      const twisted = angle + side * 1.9
      beam(
        new THREE.Vector3(x + Math.cos(angle) * 0.33, BOTTOM, Math.sin(angle) * 0.33),
        new THREE.Vector3(x + Math.cos(twisted) * 0.36, TOP, Math.sin(twisted) * 0.36),
        0.036,
        wood,
      )
    }
    kit.add(new THREE.CylinderGeometry(0.13, 0.13, TOP - BOTTOM, 16), darkWood, root, x, (TOP + BOTTOM) / 2)
    for (const [y, radius] of [[BOTTOM, 0.35], [TOP, 0.38]]) {
      kit.add(new THREE.TorusGeometry(radius, 0.05, 10, 32), darkWood, root, x, y).rotation.x = Math.PI / 2
    }
  }

  // 反りのある大屋根と、下から見える格子
  const HALF = 1.45
  const roofY = (x: number) => 2.68 - 0.16 * (x / HALF) ** 2
  const arc = (z: number, lift: number, radius: number, material: THREE.Material) => {
    const points = Array.from({ length: 13 }, (_, i) => {
      const x = -HALF + (i / 12) * HALF * 2
      return new THREE.Vector3(x, roofY(x) + lift, z)
    })
    kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 8), material, root)
  }
  for (let i = 0; i < 6; i++) arc(-0.55 + i * 0.22, 0.03, 0.03, wood)
  for (const z of [-0.66, 0.66]) arc(z, 0, 0.075, darkWood)
  for (let i = 0; i <= 12; i++) {
    const x = -HALF + (i / 12) * HALF * 2
    beam(new THREE.Vector3(x, roofY(x) + 0.03, -0.66), new THREE.Vector3(x, roofY(x) + 0.03, 0.66), 0.035, wood)
  }
  const roof = new THREE.BoxGeometry(HALF * 2, 0.05, 1.3, 24, 1, 1)
  const vertices = roof.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(i, vertices.getY(i) + roofY(vertices.getX(i)))
  }
  roof.computeVertexNormals()
  kit.add(roof, darkWood, root)
  // 柱から屋根へ広がる受け材
  for (const side of [-1, 1]) {
    for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
      const x = side * 0.76
      beam(
        new THREE.Vector3(x + dx * 0.55, TOP, dz * 0.55),
        new THREE.Vector3(x + dx, roofY(x + dx) - 0.08, dz),
        0.04,
        darkWood,
      )
    }
  }
  return root
}

/** jsii: 4言語の積み木 */
export function languageBlocks(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  LANGUAGES.forEach((language, i) => {
    const block = kit.group(root, i % 2 ? 0.56 : -0.56, 0.52 + Math.floor(i / 2) * 1.02)
    block.rotation.y = [0.08, -0.1, -0.06, 0.12][i]
    kit.add(kit.box(1.05, 1, 1), language.color, block)
    kit.label(block, 0.95, 0.5, [language.name], language.text).mesh.position.z = 0.51
  })
  return root
}

/** CSP: 南京錠 */
export function padlock(kit: Kit, parent: THREE.Object3D) {
  const root = kit.group(parent)
  const steel = new THREE.MeshStandardMaterial({ color: '#dfe5ee', roughness: 0.2, metalness: 0.7 })
  kit.add(new THREE.TorusGeometry(0.48, 0.12, 16, 32, Math.PI), steel, root, 0, 1.6)
  for (const x of [-0.48, 0.48]) {
    kit.add(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 20), steel, root, x, 1.35)
  }
  kit.add(kit.box(1.7, 1.35, 0.7, 0.18), YELLOW, root, 0, 0.68)
  kit.label(root, 1.4, 0.8, ['CSP'], INK).mesh.position.set(0, 0.68, 0.36)
  return root
}

export const PROPS = [pipeOperator, tsuzumiGate, languageBlocks, padlock]

/** スクリーンに映す題名の折り返し */
export const SCREENS = [
  { text: ['パイプ演算子を', 'TypeScriptに', '勝手に実装して遊ぶ話'], color: '#ffffff', background: BLUE },
  { text: ['TSKaigi Hokurikuで', 'LT登壇してきた話'], color: INK, background: '#cfe7f8' },
  { text: ['CDKが多言語で', '使用できる仕組み'], color: INK, background: '#ffb27a' },
  { text: ['その CSP、', 'ちゃんと効いてる？'], color: INK, background: '#ffd95c' },
]

export function person(
  kit: Kit,
  parent: THREE.Object3D,
  shirt: string,
  x: number,
  y: number,
  z: number,
  hair: string,
) {
  const root = kit.group(parent, x, y, z)
  kit.add(new THREE.CapsuleGeometry(0.32, 0.5, 8, 20), shirt, root, 0, 0.57)
  kit.add(new THREE.SphereGeometry(0.27, 24, 16), hair, root, 0, 1.4)
  return root
}
