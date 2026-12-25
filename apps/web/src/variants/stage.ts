import * as THREE from 'three'
import { INK, YELLOW, createKit, type VariantHandle, type VariantOptions } from './kit'
import { PROPS, SCREENS, person } from './props'

/** 登壇ステージ。登壇を選ぶとスクリーンと舞台セットが替わる */
export function create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle {
  const kit = createKit(canvas, {
    background: '#4a1420',
    paused: options.paused,
    view: { at: [0, 2.9, 0], width: 15.4, height: 11.4, yaw: -0.12, pitch: 0.17 },
  })
  const { scene } = kit

  kit.add(kit.box(13, 0.8, 6.4, 0.12), '#c98a4b', scene, 0, -0.4, -0.6)
  kit.add(kit.box(13.1, 0.5, 0.1), '#8a5429', scene, 0, -0.5, 2.62)

  // ひだのある幕
  const curtain = (width: number, height: number, x: number, y: number, z: number, color: string) => {
    const geometry = new THREE.PlaneGeometry(width, height, Math.round(width * 16), 1)
    const p = geometry.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.14)
    geometry.computeVertexNormals()
    const material = kit.solid(color, 0.75)
    material.side = THREE.DoubleSide
    return kit.add(geometry, material, scene, x, y, z)
  }
  curtain(12.6, 7.6, 0, 3.8, -3.5, '#8e1f30')
  curtain(1.9, 7.6, -5.6, 3.8, 1.6, '#c62f3f')
  curtain(1.9, 7.6, 5.6, 3.8, 1.6, '#c62f3f')
  curtain(13, 1.3, 0, 7.4, 1.8, '#d63a49')
  kit.add(kit.box(13.2, 0.16, 0.3), YELLOW, scene, 0, 6.75, 1.95)

  const screenGroup = kit.group(scene, 0, 4.15, -2.9)
  kit.add(kit.box(7.4, 4.3, 0.25, 0.1), INK, screenGroup)
  const first = SCREENS[options.selected ?? 3]
  const screen = kit.label(screenGroup, 7, 3.9, first.text, first.color, first.background)
  screen.mesh.position.z = 0.14

  // 演台と話し手
  const speaker = person(kit, scene, YELLOW, -3.5, 0, -0.4)
  speaker.scale.setScalar(1.25)
  kit.add(kit.box(1.5, 1.15, 0.8), '#8a5429', scene, -3.5, 0.58, 0.6)
  kit.add(kit.box(1.7, 0.12, 1), '#6d3f1d', scene, -3.5, 1.2, 0.6)
  kit.add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), INK, scene, -3.2, 1.45, 0.5)
  kit.add(new THREE.SphereGeometry(0.08, 12, 8), INK, scene, -3.2, 1.72, 0.5)

  const shirts = ['#f4ead7', '#e98b5b', '#6f9fd8', '#f4ead7', YELLOW]
  const audience = Array.from({ length: 13 }, (_, i) => {
    const back = i >= 6
    const x = back ? (i - 9) * 1.75 : (i - 2.5) * 1.75
    return person(kit, scene, shirts[(i * 3) % 5], x, back ? -2.3 : -1.9, back ? 5.2 : 3.9)
  })

  // 舞台セット
  const sets = PROPS.map((build, i) => {
    const root = build(kit, scene)
    root.position.set(3.2, 0, 0.3)
    root.scale.setScalar(0.001)
    // 鼓門は建物なので、ほかの小道具より大きく見せる
    return { root, size: 0, scale: i === 1 ? 1.35 : 1.15 }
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
  for (const [x, targetX] of [[-2.4, -3.5], [2.4, 3.2]]) {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 7, 40, 1, true).translate(0, -3.5, 0),
      new THREE.MeshBasicMaterial({
        color: '#fff0c0',
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    beam.position.set(x, 6.8, 0.8)
    beam.rotation.z = Math.atan((targetX - x) / 7)
    scene.add(beam)
    const light = new THREE.PointLight('#ffe9b8', 14, 8)
    light.position.set(targetX, 3.6, 2)
    scene.add(light)
  }

  let selected = options.selected ?? 3
  const select = (index: number | null) => {
    if (index === null || index === selected) return
    selected = index
    const { text, color, background } = SCREENS[index]
    screen.set(text, color, background)
  }
  kit.clickable(screenGroup, () => options.onSelect((selected + 1) % SCREENS.length))

  kit.start((dt, time) => {
    sets.forEach((set, i) => {
      set.size = kit.damp(set.size, i === selected ? 1 : 0, 9, dt)
      set.root.visible = set.size > 0.02
      set.root.scale.setScalar(Math.max(set.size * set.scale, 0.001))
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
