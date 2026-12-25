import * as CANNON from 'cannon-es'
import * as THREE from 'three'
import { FontLoader, type FontData } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
// Helvetiker Bold から名前に使う字だけを抜き出したもの（ライセンス: public/helvetiker-LICENSE.txt）
import fontData from './helvetiker-name.json'
import { BLUE, INK, RED, createKit, type VariantHandle, type VariantOptions } from './kit'

const COLORS = [INK, '#ffffff', RED, BLUE]
const STEP_HEIGHT = 2.7

/** 名前で遊ぶ。文字をつかんで投げられる */
export function create(canvas: HTMLCanvasElement, options: VariantOptions): VariantHandle {
  const kit = createKit(canvas, {
    background: '#ffcf33',
    paused: options.paused,
    layout: 'top',
    view: { at: [0, 2.5, 0], width: 18, height: 7.4, yaw: -0.1, pitch: 0.16 },
  })
  const { scene } = kit
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0), allowSleep: true })
  world.defaultContactMaterial.friction = 0.45
  world.defaultContactMaterial.restitution = 0.25

  const fixed = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) })
    body.position.set(x, y, z)
    world.addBody(body)
  }
  // 床・段・見えない囲い
  fixed(40, 2, 40, 0, -1, 0)
  fixed(12, STEP_HEIGHT, 1.8, 0, STEP_HEIGHT / 2, -2)
  fixed(1, 40, 40, -9.2, 20, 0)
  fixed(1, 40, 40, 9.2, 20, 0)
  fixed(40, 40, 1, 0, 20, -4)
  fixed(40, 40, 1, 0, 20, 4.4)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 80).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: '#7a4a00', opacity: 0.28 }),
  )
  floor.receiveShadow = true
  scene.add(floor)
  kit.add(kit.box(12, STEP_HEIGHT, 1.8, 0.12), '#ffb300', scene, 0, STEP_HEIGHT / 2, -2)

  const font = new FontLoader().parse(fontData as unknown as FontData)
  interface Letter {
    mesh: THREE.Mesh
    body: CANNON.Body
    home: CANNON.Vec3
  }
  const letters: Letter[] = []
  const row = (text: string, floorY: number, z: number) => {
    const glyphs = [...text].map((char) => {
      const geometry = new TextGeometry(char, {
        font,
        size: 1.75,
        depth: 0.75,
        curveSegments: 8,
        bevelEnabled: true,
        bevelSize: 0.05,
        bevelThickness: 0.05,
        bevelSegments: 3,
      })
      geometry.center()
      geometry.computeBoundingBox()
      return { geometry, size: geometry.boundingBox!.getSize(new THREE.Vector3()) }
    })
    const gap = 0.28
    const total = glyphs.reduce((sum, g) => sum + g.size.x + gap, -gap)
    let x = -total / 2
    for (const { geometry, size } of glyphs) {
      const mesh = kit.add(geometry, COLORS[letters.length % COLORS.length], scene)
      const body = new CANNON.Body({
        mass: 1,
        shape: new CANNON.Box(new CANNON.Vec3(size.x / 2, size.y / 2, size.z / 2)),
        angularDamping: 0.2,
        sleepSpeedLimit: 0.3,
      })
      const home = new CANNON.Vec3(x + size.x / 2, floorY + size.y / 2 + 0.01, z)
      body.position.copy(home)
      world.addBody(body)
      body.sleep()
      letters.push({ mesh, body, home })
      x += size.x + gap
    }
  }
  row('TAKATO', STEP_HEIGHT, -2)
  row('NAKAMURA', 0, 0.6)

  // ---- つかむ・投げる ----
  let returning = false
  let held: { letter: Letter; pointerId: number } | null = null
  const grabPlane = new THREE.Plane()
  const grabTarget = new THREE.Vector3()
  // 字のすき間でもつかめるよう、形ではなく外枠で判定する
  const letterAt = (event: PointerEvent) => {
    const { ray } = kit.aim(event)
    const point = new THREE.Vector3()
    let nearest: Letter | undefined
    let nearestDistance = Infinity
    for (const letter of letters) {
      const { mesh } = letter
      const local = ray.clone().applyMatrix4(mesh.matrixWorld.clone().invert())
      if (!local.intersectBox(mesh.geometry.boundingBox!, point)) continue
      const distance = point.applyMatrix4(mesh.matrixWorld).distanceTo(ray.origin)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearest = letter
      }
    }
    return nearest
  }
  canvas.style.touchAction = 'none'
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      const letter = letterAt(event)
      if (!letter) return
      grabTarget.copy(letter.mesh.position)
      grabPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), letter.mesh.position)
      held = { letter, pointerId: event.pointerId }
      returning = false
      canvas.setPointerCapture(event.pointerId)
      canvas.style.cursor = 'grabbing'
    },
    { signal: kit.signal },
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (held?.pointerId === event.pointerId) {
        kit.aim(event).ray.intersectPlane(grabPlane, grabTarget)
        grabTarget.y = Math.max(grabTarget.y, 0.8)
      } else if (!held) {
        canvas.style.cursor = letterAt(event) ? 'grab' : ''
      }
    },
    { signal: kit.signal },
  )
  const release = (event: PointerEvent) => {
    if (held?.pointerId !== event.pointerId) return
    held = null
    canvas.style.cursor = ''
  }
  canvas.addEventListener('pointerup', release, { signal: kit.signal })
  canvas.addEventListener('pointercancel', release, { signal: kit.signal })

  const upright = new CANNON.Quaternion()
  kit.start((dt) => {
    if (returning) {
      let settled = true
      for (const { body, home } of letters) {
        const t = kit.damp(0, 1, 7, dt)
        body.position.lerp(home, t, body.position)
        body.quaternion.slerp(upright, t, body.quaternion)
        if (body.position.distanceTo(home) > 0.01) settled = false
      }
      if (settled) {
        returning = false
        for (const { body, home } of letters) {
          body.position.copy(home)
          body.quaternion.copy(upright)
          body.sleep()
        }
      }
    } else if (dt > 0) {
      if (held) {
        const { body } = held.letter
        body.wakeUp()
        const pull = new CANNON.Vec3(
          grabTarget.x - body.position.x,
          grabTarget.y - body.position.y,
          grabTarget.z - body.position.z,
        ).scale(14)
        const speed = pull.length()
        body.velocity.copy(speed > 24 ? pull.scale(24 / speed) : pull)
        body.angularVelocity.scale(0.92, body.angularVelocity)
      }
      world.step(1 / 60, dt, 4)
    }
    for (const { mesh, body } of letters) {
      mesh.position.copy(body.position)
      mesh.quaternion.copy(body.quaternion)
    }
  })

  return {
    action(name) {
      held = null
      for (const { body } of letters) {
        body.velocity.setZero()
        body.angularVelocity.setZero()
      }
      returning = name === 'reset'
      if (returning) return
      for (const { body } of letters) {
        body.wakeUp()
        body.velocity.set((Math.random() - 0.5) * 9, 6 + Math.random() * 7, Math.random() * 5)
        body.angularVelocity.set(...([0, 0, 0].map(() => (Math.random() - 0.5) * 9) as [number, number, number]))
      }
    },
    setPaused: kit.setPaused,
    dispose: kit.dispose,
  }
}
