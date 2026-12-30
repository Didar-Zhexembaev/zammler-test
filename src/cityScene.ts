// The login page city: a van carries a parcel along the route to the pin, over and over.
import type { BufferGeometry, ColorRepresentation, Material, MeshStandardMaterialParameters } from 'three'
import {
  AmbientLight,
  BoxGeometry,
  Color,
  ConeGeometry,
  CurvePath,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Fog,
  Group,
  InstancedMesh,
  LineCurve3,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  QuadraticBezierCurve3,
  RingGeometry,
  Scene,
  Shape,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'

type Triple = [number, number, number]
/** Position, scale, turn around the vertical axis. */
type Item = { p: Triple; s?: Triple; r?: number }
type SceneState = { dark: boolean; signup: boolean; busy: boolean; failed: boolean }
export type CityScene = ReturnType<typeof createCityScene>

const PITCH = 6 // from one street to the next
const DRIVE = 13 // seconds on the way
const HANDOVER = 3 // seconds at the door
const LIME = '#c8f250'
const THEMES = {
  light: {
    sky: '#dfe7ee',
    ground: '#c3cbd3',
    block: '#d9dfe4',
    house: '#ffffff',
    window: '#a9bccb',
    tree: '#7fae72',
    sun: 2.6,
    ambient: 1.9,
    lamp: 0,
    route: '#18181b',
  },
  dark: {
    sky: '#121216',
    ground: '#1c1c22',
    block: '#26262d',
    house: '#3a3a45',
    window: '#ffd58a',
    tree: '#2c4a38',
    sun: 0.9,
    ambient: 0.9,
    lamp: 14,
    route: LIME,
  },
}

// Fixed seed: the same city on every visit.
function randomizer(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function instanced(geometry: BufferGeometry, material: Material, items: Item[], shadow = true) {
  const mesh = new InstancedMesh(geometry, material, items.length)
  const o = new Object3D()
  items.forEach(({ p, s = [1, 1, 1], r = 0 }, i) => {
    o.position.set(...p)
    o.scale.set(...s)
    o.rotation.y = r
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  })
  mesh.castShadow = mesh.receiveShadow = shadow
  return mesh
}

/** Straight streets with rounded corners through the given crossings. */
function buildRoute(points: [number, number][]) {
  const route = new CurvePath<Vector3>()
  const at = points.map(([x, z]) => new Vector3(x, 0, z))
  let from = at[0]!
  for (let i = 1; i < at.length - 1; i++) {
    const corner = at[i]!
    const near = (other: Vector3) => corner.clone().lerp(other, 1.1 / corner.distanceTo(other))
    const before = near(at[i - 1]!)
    const after = near(at[i + 1]!)
    route.add(new LineCurve3(from, before))
    route.add(new QuadraticBezierCurve3(before, corner, after))
    from = after
  }
  route.add(new LineCurve3(from, at.at(-1)))
  return route
}

export function createCityScene(canvas: HTMLCanvasElement, { still = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const scene = new Scene()
  const sky = (scene.background = new Color())
  const fog = (scene.fog = new Fog('#000', 48, 88))
  const camera = new PerspectiveCamera(30, 1, 1, 200)

  const mat = (color: ColorRepresentation = '#fff', more?: MeshStandardMaterialParameters) =>
    new MeshStandardMaterial({ color, roughness: 0.85, ...more })
  const paint = {
    ground: mat(),
    block: mat(),
    house: mat(),
    tree: mat(),
    window: new MeshBasicMaterial(),
    route: new MeshBasicMaterial({ transparent: true, opacity: 0.28 }),
    driven: new MeshBasicMaterial(),
    pin: mat(LIME, { emissive: LIME, emissiveIntensity: 0.35, side: DoubleSide }),
    ring: new MeshBasicMaterial({ color: LIME, transparent: true, side: DoubleSide }),
  }
  const add = (
    geometry: BufferGeometry,
    material: Material,
    position: Triple = [0, 0, 0],
    parent: Object3D = scene,
  ) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...position)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  // ---------- city ----------
  const random = randomizer(42)
  const blocks: Item[] = []
  const houses: Item[] = []
  const windows: Item[] = []
  const trees: Item[] = []
  for (let i = -5; i <= 4; i++) {
    for (let j = -6; j <= 4; j++) {
      const [cx, cz] = [i * PITCH, j * PITCH]
      blocks.push({ p: [cx, 0.06, cz], s: [4.5, 0.12, 4.5] })
      const park = random() < 0.16
      // Low houses around the route, so that the way and the pin stay in sight.
      const tallest = Math.abs(cx) <= PITCH && Math.abs(cz) <= 2 * PITCH ? 0.75 : 3.1
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const [x, z] = [cx + dx * 1.08, cz + dz * 1.08]
        if (park || random() < 0.14) {
          for (let k = 0; k < 3; k++) {
            const p: Triple = [x + (random() - 0.5) * 1.5, 0.75, z + (random() - 0.5) * 1.5]
            const size = 0.7 + random() * 0.5
            trees.push({ p, s: [size, size, size] })
          }
          continue
        }
        const [w, d, h] = [1.35 + random() * 0.5, 1.35 + random() * 0.5, 0.8 + random() ** 2 * tallest]
        houses.push({ p: [x, 0.12 + h / 2, z], s: [w, h, d] })
        // Only the two walls the camera sees get windows.
        for (let y = 0.5; y < h - 0.15; y += 0.5) {
          for (const side of [-0.28, 0.28]) {
            if (random() < 0.6) windows.push({ p: [x + side * w, 0.12 + y, z + d / 2 + 0.01], s: [0.24, 0.2, 1] })
            if (random() < 0.6)
              windows.push({ p: [x + w / 2 + 0.01, 0.12 + y, z + side * d], s: [0.24, 0.2, 1], r: Math.PI / 2 })
          }
        }
      }
    }
  }
  add(new PlaneGeometry(240, 240).rotateX(-Math.PI / 2), paint.ground)
  const box = new BoxGeometry()
  scene.add(
    instanced(box, paint.block, blocks),
    instanced(box, paint.house, houses),
    instanced(new PlaneGeometry(), paint.window, windows, false),
    instanced(new ConeGeometry(0.42, 1.3, 7), paint.tree, trees),
  )

  // ---------- route ----------
  const route = buildRoute([
    [-3, 9],
    [-3, 3],
    [3, 3],
    [3, -3],
    [-3, -3],
    [-3, -9],
  ])
  const finish = route.getPointAt(1)
  const line = new TubeGeometry(route, 260, 0.13, 6).scale(1, 0.3, 1).translate(0, 0.05, 0)
  const driven = line.clone().translate(0, 0.02, 0)
  add(line, paint.route).castShadow = false
  add(driven, paint.driven).castShadow = false
  add(new CylinderGeometry(0.42, 0.42, 0.1, 24), paint.driven, [-3, 0.06, 9])

  // ---------- parcel, van, pin ----------
  const makeParcel = (size: number) => {
    const g = new Group()
    add(box, mat('#c98f55'), [0, 0, 0], g).scale.setScalar(size)
    add(box, mat('#f0dfb8'), [0, 0, 0], g).scale.set(size * 0.2, size * 1.02, size * 1.02)
    return g
  }
  const van = new Group() // looks along +z
  const lime = mat(LIME, { emissive: LIME, emissiveIntensity: 0.12 }),
    black = mat('#18181b'),
    lamp = new MeshBasicMaterial({ color: '#fff3c4' })
  add(box, lime, [0, 0.62, -0.2], van).scale.set(0.82, 0.86, 1.25)
  add(box, lime, [0, 0.46, 0.68], van).scale.set(0.8, 0.54, 0.52)
  add(box, black, [0, 0.62, 0.8], van).scale.set(0.7, 0.24, 0.31)
  add(box, black, [0, 0.56, -0.2], van).scale.set(0.84, 0.2, 1.26)
  for (const x of [-0.4, 0.4]) {
    for (const z of [-0.5, 0.58])
      add(new CylinderGeometry(0.2, 0.2, 0.14, 14).rotateZ(Math.PI / 2), black, [x, 0.2, z], van)
    add(box, lamp, [x * 0.65, 0.38, 0.95], van).scale.set(0.15, 0.1, 0.02)
  }
  const headlight = new PointLight('#ffe9b0', 0, 7)
  headlight.position.set(0, 0.8, 1.7)
  van.add(headlight)
  van.scale.setScalar(1.25)
  scene.add(van)

  const pinShape = new Shape()
  pinShape.moveTo(0, 0)
  pinShape.bezierCurveTo(-0.5, 0.75, -1.05, 1.3, -1.05, 2)
  pinShape.absarc(0, 2, 1.05, Math.PI, 0, true)
  pinShape.bezierCurveTo(1.05, 1.3, 0.5, 0.75, 0, 0)
  pinShape.holes.push(new Path().absarc(0, 2, 0.7, 0, Math.PI * 2))
  const pin = new Group()
  add(
    new ExtrudeGeometry(pinShape, {
      depth: 0.3,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 2,
      curveSegments: 24,
    }).translate(0, 0, -0.15),
    paint.pin,
    [0, 0, 0],
    pin,
  )
  const prize = makeParcel(0.62)
  prize.position.y = 2
  pin.add(prize)
  pin.position.copy(finish)
  pin.scale.setScalar(1.25)
  scene.add(pin)
  const flying = makeParcel(0.5)
  scene.add(flying)
  const ring = add(new RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), paint.ring, [finish.x, 0.16, finish.z])
  ring.castShadow = false

  // Everyday traffic on the streets beside the route.
  const cars: [color: string, axis: 'x' | 'z', lane: number, speed: number, offset: number][] = [
    ['#8b95a1', 'x', 9, 1.5, 0],
    ['#d9694f', 'z', 9, -1.8, 20],
    ['#5a7fb5', 'x', -15, -2.1, 10],
    ['#e8e8ea', 'z', -9, 1.6, 34],
    ['#c9a13b', 'x', -9, 2, 40],
  ]
  const traffic = cars.map(([color, axis, lane, speed, offset]) => {
    const car = new Group()
    add(box, mat(color), [0, 0.32, 0], car).scale.set(0.62, 0.3, 1.3)
    add(box, black, [0, 0.55, -0.05], car).scale.set(0.54, 0.24, 0.7)
    car.rotation.y = (axis === 'x' ? Math.PI / 2 : 0) + (speed < 0 ? Math.PI : 0)
    scene.add(car)
    return { car, axis, lane: lane + (axis === 'x' ? Math.sign(speed) : -Math.sign(speed)) * 0.36, speed, offset }
  })

  // ---------- light ----------
  const ambient = new AmbientLight('#dfe8ff')
  const sun = new DirectionalLight('#fff4e0')
  sun.position.set(-14, 26, 12)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 80 })
  sun.shadow.normalBias = 0.04
  scene.add(ambient, sun)

  // ---------- what the form is doing ----------
  let signup = false,
    busy = false,
    failed = false
  let clock = still ? DRIVE * 0.62 : DRIVE * 0.12 // a still picture shows the van mid-route
  let pace = 1,
    swing = 0,
    failedFor = 0
  const eye = new Vector3(),
    look = new Vector3(),
    tangent = new Vector3(),
    door = new Vector3()

  function update(dt: number, time: number) {
    pace += ((busy ? 3 : failed ? 0.35 : 1) - pace) * Math.min(1, dt * 4)
    clock = (clock + dt * pace) % (DRIVE + HANDOVER)
    const t = Math.min(clock / DRIVE, 1)
    const way = t * t * (3 - 2 * t) * 0.955 // stops just before the pin
    const handover = Math.max(0, (clock - DRIVE) / HANDOVER)

    van.position.copy(route.getPointAt(way))
    van.rotation.y = Math.atan2(route.getTangentAt(way, tangent).x, tangent.z)
    van.position.y = t < 1 ? Math.abs(Math.sin(time * 14)) * 0.02 : 0
    van.scale.setScalar(1.25 * Math.min(1, clock * 2.5, Math.max(0, (1 - handover) * 8)))
    driven.setDrawRange(0, Math.floor(way * 260) * 36)

    // The parcel hops from the van into the pin, the pin jumps, a ring says "delivered".
    const hop = Math.min(1, handover / 0.3)
    flying.visible = hop > 0 && hop < 1
    door.copy(finish).setY(2.5)
    flying.position.copy(van.position).lerp(door, hop)
    flying.position.y = 0.9 + (door.y - 0.9) * hop + Math.sin(hop * Math.PI) * 1.4
    flying.rotation.y = hop * 5
    prize.visible = hop === 1
    prize.rotation.set(0.45, time * 1.2, 0)
    const cheer = hop === 1 ? Math.max(0, 1 - (handover - 0.3) / 0.45) : 0
    pin.position.y = 0.15 + Math.sin(time * 2) * 0.08 + Math.abs(Math.sin(cheer * Math.PI * 2)) * cheer * 1.1
    const wave = hop === 1 ? (handover - 0.3) / 0.7 : (time * 0.45) % 1
    ring.scale.setScalar(0.5 + wave * (hop === 1 ? 4.5 : 1.6))
    paint.ring.opacity = (1 - wave) * 0.8

    // A refused login: the pin turns red and shakes its head.
    failedFor = failed ? failedFor + dt : 0
    pin.rotation.y = Math.PI / 4 + swing * 0.12 + (failed ? Math.sin(failedFor * 22) * Math.max(0, 0.6 - failedFor) : 0)

    for (const c of traffic) {
      const along = (((c.offset + time * Math.abs(c.speed)) % 54) - 27) * Math.sign(c.speed)
      c.car.position.set(c.axis === 'x' ? along : c.lane, 0, c.axis === 'x' ? c.lane : along)
    }

    // Signing in looks at the destination, signing up at the starting point.
    swing += ((signup ? -1 : 0) - swing) * Math.min(1, dt * 1.8)
    const drift = Math.sin(time * 0.16) * 0.09 + swing * 0.38
    eye.set(Math.sin(Math.PI / 4 + drift) * 38, 31 + swing * 5, Math.cos(Math.PI / 4 + drift) * 38)
    camera.position.copy(eye)
    camera.lookAt(look.set(2.4 + swing * 0.5, 0, 4.4 + swing * -2))
  }

  const apply: { [K in keyof SceneState]: (value: SceneState[K]) => void } = {
    dark(value) {
      const c = THEMES[value ? 'dark' : 'light']
      sky.set(c.sky)
      fog.color.set(c.sky)
      for (const key of ['ground', 'block', 'house', 'window', 'tree', 'route'] as const) paint[key].color.set(c[key])
      paint.driven.color.set(value ? LIME : '#7ea314')
      sun.intensity = c.sun
      ambient.intensity = c.ambient
      headlight.intensity = c.lamp
    },
    signup(value) {
      signup = value
    },
    busy(value) {
      busy = value
    },
    failed(value) {
      failed = value
      const color = value ? '#ef4444' : LIME
      paint.pin.color.set(color)
      paint.pin.emissive.set(color)
      paint.ring.color.set(color)
    },
  }

  let last = 0,
    frame = 0
  function draw(ms: number) {
    const time = ms / 1000
    update(Math.min(time - last, 0.05), time) // a tab that slept does not jump ahead
    last = time
    renderer.render(scene, camera)
    frame = requestAnimationFrame(draw)
  }
  const drawStill = () => {
    swing = signup ? -1 : 0
    update(0, 1)
    renderer.render(scene, camera)
  }
  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // Keep the route in view on narrow panels.
    camera.fov = Math.min(48, Math.max(30, 27 / camera.aspect))
    camera.updateProjectionMatrix()
    if (still) drawStill()
  })
  observer.observe(canvas)
  if (!still) frame = requestAnimationFrame(draw)

  return {
    set(state: SceneState) {
      for (const key of Object.keys(apply) as (keyof SceneState)[]) apply[key](state[key])
      if (still) drawStill()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return
        const mesh = o as Mesh<BufferGeometry, Material>
        mesh.geometry.dispose()
        mesh.material.dispose()
        if (mesh instanceof InstancedMesh) mesh.dispose()
      })
      sun.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
