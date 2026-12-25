import * as THREE from 'three'
import { YELLOW, createKit, type VariantHandle, type VariantOptions } from './kit'
import { PROPS, SCREENS, person } from './props'

/** 技術カンファレンスの会場。登壇を選ぶとスクリーン、照明の色、舞台の小道具が替わる */
export function create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle {
  const kit = createKit(canvas, {
    background: '#202a40',
    paused: options.paused,
    view: { at: [0, 2.9, 0], width: 15.4, height: 11.4, yaw: -0.12, pitch: 0.17 },
  })
  const { scene } = kit

  const first = SCREENS[options.selected]
  const black = kit.solid('#161a24', 0.7)
  const metal = new THREE.MeshStandardMaterial({ color: '#9aa3b2', roughness: 0.4, metalness: 0.6 })
  // 映している資料の色に合わせて光る部分
  const accent = new THREE.MeshBasicMaterial({ color: first.background })
  const accentGoal = new THREE.Color(first.background)

  // 低い舞台と、前のふちの照明
  kit.add(kit.box(13, 0.7, 6.4, 0.06), '#3a4256', scene, 0, -0.35, -0.6)
  kit.add(kit.box(12.9, 0.07, 0.06, 0.02), accent, scene, 0, -0.14, 2.62)

  // 背景のパネルと縦の照明
  for (let i = 0; i < 6; i++) {
    kit.add(kit.box(2.08, 6.5, 0.16, 0.03), '#2a3248', scene, (i - 2.5) * 2.12, 3.25, -3.5)
  }
  for (const x of [-5.75, -5.3, -4.85, 4.85, 5.3, 5.75]) {
    kit.add(kit.box(0.09, 4.5, 0.08, 0.03), accent, scene, x, 4.05, -3.36)
  }

  const screenGroup = kit.group(scene, 0, 4.05, -3)
  kit.add(kit.box(8.7, 4.95, 0.2, 0.05), black, screenGroup)
  const screen = kit.label(screenGroup, 8.5, 4.75, first.text, first.color, first.background)
  screen.mesh.position.z = 0.11

  // 照明を吊るトラス
  const bar = (from: THREE.Vector3, to: THREE.Vector3, radius: number) => {
    const direction = to.clone().sub(from)
    const mesh = kit.add(
      new THREE.CylinderGeometry(radius, radius, direction.length(), 8),
      metal,
      scene,
      ...from.clone().add(to).multiplyScalar(0.5).toArray(),
    )
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  }
  const TRUSS = { y: 7.1, z: 1.2, half: 6.6, size: 0.42 }
  for (const y of [TRUSS.y, TRUSS.y + TRUSS.size]) {
    for (const z of [TRUSS.z, TRUSS.z - TRUSS.size]) {
      bar(new THREE.Vector3(-TRUSS.half, y, z), new THREE.Vector3(TRUSS.half, y, z), 0.045)
    }
  }
  const BAYS = 22
  for (let i = 0; i < BAYS; i++) {
    const x = (n: number) => -TRUSS.half + (n / BAYS) * TRUSS.half * 2
    const [from, to] = i % 2 ? [TRUSS.size, 0] : [0, TRUSS.size]
    bar(new THREE.Vector3(x(i), TRUSS.y + from, TRUSS.z), new THREE.Vector3(x(i + 1), TRUSS.y + to, TRUSS.z), 0.025)
  }
  for (const x of [-4.6, -2.4, 0, 2.4, 4.6]) {
    const lamp = kit.group(scene, x, TRUSS.y - 0.3, TRUSS.z)
    lamp.rotation.x = 0.35
    kit.add(kit.box(0.34, 0.12, 0.3, 0.03), black, lamp, 0, 0.18)
    kit.add(new THREE.CylinderGeometry(0.15, 0.2, 0.42, 20), black, lamp, 0, -0.1)
    kit.add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20), new THREE.MeshBasicMaterial({ color: '#fff4d6' }), lamp, 0, -0.31)
  }

  // 左右に吊ったスピーカー
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const cabinet = kit.add(kit.box(0.95, 0.36, 0.5, 0.04), black, scene, side * 6.15, 6.75 - i * 0.38, 1.3 - i * i * 0.025)
      cabinet.rotation.x = i * 0.07
    }
  }

  // 演台、ノートPC、マイク、話し手
  const speaker = person(kit, scene, '#f4f6fa', -4.1, 0, -0.4, '#4a342b')
  speaker.scale.setScalar(1.25)
  kit.add(kit.box(1.15, 1.2, 0.6, 0.05), '#e9edf4', scene, -4.1, 0.6, 0.6)
  kit.add(kit.box(1.4, 0.08, 0.85, 0.03), black, scene, -4.1, 1.24, 0.6)
  kit.add(kit.box(0.5, 0.05, 0.02, 0.01), accent, scene, -4.1, 0.8, 0.91)
  kit.add(kit.box(0.72, 0.46, 0.03, 0.02), metal, scene, -4.2, 1.5, 0.78).rotation.x = 0.2
  kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 8), black, scene, -3.6, 1.52, 0.45).rotation.x = -0.25
  kit.add(new THREE.SphereGeometry(0.06, 12, 8), black, scene, -3.6, 1.8, 0.38)
  // 話し手から見る、足元の返しモニター
  const wedge = kit.add(kit.box(1.5, 0.7, 0.12, 0.03), black, scene, -0.6, 0.3, 2)
  wedge.rotation.x = 0.7

  // 椅子に座った参加者
  const shirts = ['#f4ead7', '#e98b5b', '#6f9fd8', '#dfe5ee', YELLOW]
  const hair = ['#6b4a35', '#3a2d2a', '#8b7a6a', '#4a342b']
  const audience = Array.from({ length: 13 }, (_, i) => {
    const back = i >= 6
    const seat = kit.group(scene, back ? (i - 9) * 1.75 : (i - 2.5) * 1.75, back ? -2.3 : -1.9, back ? 5.2 : 3.9)
    kit.add(kit.box(0.86, 0.62, 0.07, 0.05), '#59647c', seat, 0, 0.62, 0.42)
    kit.add(kit.box(0.86, 0.08, 0.7, 0.03), '#59647c', seat, 0, 0.16, 0.08)
    for (const x of [-0.36, 0.36]) {
      kit.add(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), metal, seat, x, 0.1, 0.42)
    }
    return person(kit, seat, shirts[(i * 3) % 5], 0, 0.1, 0, hair[(i * 5) % 4])
  })

  // 舞台セット
  const sets = PROPS.map((build) => {
    const root = build(kit, scene)
    root.position.set(4.2, 0, 0.5)
    root.scale.setScalar(0.001)
    return { root, size: 0 }
  })
  const snowGeometry = new THREE.SphereGeometry(0.06, 8, 6)
  const snowMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const snowfall = kit.group(scene)
  const flakes = Array.from({ length: 50 }, (_, i) => {
    const mesh = new THREE.Mesh(snowGeometry, snowMaterial)
    mesh.position.set(Math.sin(i * 12.9) * 4.6, 0, Math.cos(i * 7.3) * 2)
    snowfall.add(mesh)
    return mesh
  })

  // 照明
  for (const [x, targetX] of [[-4.6, -4.1], [4.6, 4]]) {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 7, 40, 1, true).translate(0, -3.5, 0),
      new THREE.MeshBasicMaterial({
        color: '#eaf0ff',
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    beam.position.set(x, 6.75, 1)
    beam.rotation.z = Math.atan((targetX - x) / 7)
    scene.add(beam)
    const light = new THREE.PointLight('#fff3dc', 14, 8)
    light.position.set(targetX, 3.6, 2)
    scene.add(light)
  }

  let selected = options.selected
  const select = (index: number) => {
    if (index === selected) return
    selected = index
    const { text, color, background } = SCREENS[index]
    screen.set(text, color, background)
    accentGoal.set(background)
  }

  kit.start((dt, time) => {
    accent.color.lerp(accentGoal, 1 - Math.exp(-6 * dt))
    sets.forEach((set, i) => {
      set.size = kit.damp(set.size, i === selected ? 1 : 0, 9, dt)
      set.root.visible = set.size > 0.02
      set.root.scale.setScalar(Math.max(set.size * 1.15, 0.001))
      set.root.rotation.y = Math.sin(time * 0.6) * 0.18
    })
    snowfall.visible = selected === 1
    flakes.forEach((flake, i) => {
      flake.position.y = 6.6 - ((time * (0.5 + (i % 4) * 0.12) + i * 0.77) % 6.6)
    })
    speaker.rotation.y = Math.sin(time * 0.8) * 0.4
    speaker.position.y = Math.abs(Math.sin(time * 1.6)) * 0.06
    audience.forEach((member, i) => {
      member.rotation.z = Math.sin(time * 0.9 + i * 1.7) * 0.05
    })
  })
  return { select, setPaused: kit.setPaused, dispose: kit.dispose }
}
