import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createTomatoPlant, updateTomatoPlant, disposeObject } from './createTomatoPlant'

function buildShell({ widthM: w, lengthM: l, eaveHeightM: h, ridgeHeightM: r }) {
  const shell = new T.Group()
  const steel = new T.MeshStandardMaterial({ color: 0x6893a8, metalness: .45, roughness: .48 })
  const beamGeometry = new T.BoxGeometry(.034, 1, .034)
  const glass = new T.MeshBasicMaterial({ color: 0x5ccdeb, transparent: true, opacity: .075, side: T.DoubleSide, depthWrite: false })
  function beam(a, b) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b)
    const direction = end.clone().sub(start)
    const mesh = new T.Mesh(beamGeometry, steel)
    mesh.position.copy(start).addScaledVector(direction, .5)
    mesh.scale.y = direction.length()
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
    shell.add(mesh)
  }
  const profile = [[0,0],[0,h],[w/2,r],[w,h],[w,0]]
  const sections = Math.ceil(l / 2)
  for (let i = 0; i <= sections; i++) {
    const z = i * l / sections
    for (let j = 1; j < profile.length; j++) beam([...profile[j-1],z], [...profile[j],z])
  }
  for (const [x,y] of profile) beam([x,y,0],[x,y,l])
  for (let j = 1; j < profile.length; j++) {
    const [a,b] = [profile[j-1],profile[j]]
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute([...a,0,...b,0,...b,l,...a,l],3))
    geometry.setIndex([0,1,2,0,2,3])
    shell.add(new T.Mesh(geometry, glass))
  }
  const floor = new T.Mesh(new T.PlaneGeometry(w,l), new T.MeshStandardMaterial({ color:0x263a3e }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(w/2,-.014,l/2)
  shell.add(floor)
  return shell
}

export function createGreenhouseScene(container, config) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x081c30)
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  container.appendChild(renderer.domElement)
  const camera = new T.PerspectiveCamera(45,1,.015,400)
  const controls = new OrbitControls(camera,renderer.domElement)
  controls.enableDamping = true
  controls.maxPolarAngle = Math.PI * .54
  scene.add(new T.HemisphereLight(0xe4faff,0x59674a,2.3))
  const sun = new T.DirectionalLight(0xffefd6,2.7)
  sun.position.set(4,7,3)
  scene.add(sun,buildShell(config))

  const plants = new Map()
  const raycaster = new T.Raycaster()
  const marker = new T.Mesh(new T.RingGeometry(.17,.20,40), new T.MeshBasicMaterial({ color:0x6df4ff, side:T.DoubleSide }))
  marker.rotation.x = -Math.PI/2
  marker.visible = false
  scene.add(marker)
  let frame, selected, pointerStart, disposed = false

  function resetView() {
    const bounds = new T.Box3()
    for (const plant of plants.values()) bounds.expandByObject(plant)
    const target = bounds.isEmpty()
      ? new T.Vector3(config.widthM/2, .65, config.lengthM/2)
      : bounds.getCenter(new T.Vector3())
    const size = bounds.getSize(new T.Vector3())
    const distance = Math.max(1.8, Math.max(size.x, size.z) / Math.min(1, camera.aspect) * .77)
    controls.target.copy(target)
    camera.position.copy(target).add(new T.Vector3(distance * .64, distance * .38, distance * .81))
    controls.update()
  }
  function resize() {
    const width = Math.max(1,container.clientWidth), height = Math.max(1,container.clientHeight)
    renderer.setSize(width,height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  function updateMarker() {
    const plant = plants.get(selected)
    marker.visible = Boolean(plant)
    if (plant) {
      marker.position.copy(plant.position)
      marker.position.y += .009
    } else if (selected != null) {
      selected = null
      api.onSelect?.(null)
    }
  }
  function pointerDown(event) {
    pointerStart = event.button === 0 ? [event.clientX,event.clientY] : null
  }
  function pointerUp(event) {
    if (event.button !== 0 || !pointerStart) return
    const [x,y] = pointerStart
    pointerStart = null
    if (Math.hypot(event.clientX-x,event.clientY-y) > 5) return
    const rect = renderer.domElement.getBoundingClientRect()
    raycaster.setFromCamera(new T.Vector2(
      (event.clientX-rect.left)/rect.width*2-1, 1-(event.clientY-rect.top)/rect.height*2,
    ),camera)
    let hit = raycaster.intersectObjects([...plants.values()],true)[0]?.object
    while (hit && hit.parent !== scene) hit = hit.parent
    selected = hit?.name ?? null
    updateMarker()
    api.onSelect?.(selected)
  }
  function updateSnapshot(snapshot) {
    const ids = new Set(snapshot.plants.map(plant => plant.plantId))
    for (const [id,group] of plants) {
      if (ids.has(id)) continue
      disposeObject(group)
      scene.remove(group)
      plants.delete(id)
    }
    for (const plant of snapshot.plants) {
      const group = plants.get(plant.plantId)
      if (group) updateTomatoPlant(group,plant)
      else {
        const created = createTomatoPlant(plant)
        plants.set(plant.plantId,created)
        scene.add(created)
      }
    }
    updateMarker()
  }
  function dispose() {
    disposed = true
    cancelAnimationFrame(frame)
    renderer.domElement.removeEventListener('pointerdown',pointerDown)
    renderer.domElement.removeEventListener('pointerup',pointerUp)
    controls.dispose()
    disposeObject(scene)
    renderer.dispose()
    renderer.domElement.remove()
  }
  const api = { resize, updateSnapshot, resetView, dispose, onSelect:null }
  renderer.domElement.addEventListener('pointerdown',pointerDown)
  renderer.domElement.addEventListener('pointerup',pointerUp)
  function animate() {
    if (disposed) return
    controls.update()
    renderer.render(scene,camera)
    frame = requestAnimationFrame(animate)
  }
  resize()
  resetView()
  animate()
  return api
}
