import * as T from 'three'

export function disposeObject(object) {
  const geometries = new Set()
  const materials = new Set()
  object.traverse(node => {
    if (node.geometry) geometries.add(node.geometry)
    if (node.material) [].concat(node.material).forEach(material => materials.add(material))
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
}

function buildOrgan({ organType, geometry }) {
  const group = new T.Group()
  const green = new T.MeshStandardMaterial({ color: 0x438641 })
  const add = (shape, material, x = 0, y = 0, z = 0) => {
    const mesh = new T.Mesh(shape, material)
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }
  if (organType === 'stem') {
    const length = geometry.lengthCm / 100
    const radius = geometry.radiusMm / 1000
    add(new T.CylinderGeometry(radius * .82, radius, length, 10), green, 0, length / 2)
    return group
  }
  if (organType === 'leaf') {
    const length = geometry.lengthCm / 100
    const width = geometry.widthCm / 100
    const count = Math.max(1, geometry.leafletCount)
    const pairs = Math.ceil((count - 1) / 2)
    const stalk = add(new T.CylinderGeometry(.0007,.0014,length * .88,5), green, 0, 0, length * .44)
    stalk.rotation.x = Math.PI / 2
    const outline = new T.Shape()
    outline.moveTo(0,0)
    for (let i = 1; i < 16; i++) outline.lineTo(Math.sin(Math.PI*i/16) * (i%2 ? .46 : .57), i/16)
    outline.lineTo(0,1)
    for (let i = 15; i > 0; i--) outline.lineTo(-Math.sin(Math.PI*i/16) * (i%2 ? .46 : .57), i/16)
    const blade = new T.ShapeGeometry(outline)
    blade.rotateX(Math.PI/2)
    const foliage = new T.MeshStandardMaterial({ color:0x38934b, side:T.DoubleSide, roughness:.78 })
    for (let i = 0; i < count; i++) {
      const tip = i === count-1
      const position = tip ? .68 : .16 + Math.floor(i/2)/Math.max(1,pairs) * .49
      const leaflet = add(blade,foliage,0,0,length*position)
      leaflet.rotation.y = tip ? 0 : (i%2 ? 1 : -1) * 1.02
      leaflet.rotation.x = .08
      leaflet.scale.set(width * .36,1,tip ? length*.32 : Math.min(width*.55,length*.44))
    }
    return group
  }
  if (organType === 'flower') {
    const diameter = geometry.diameterCm / 100
    const petals = new T.MeshStandardMaterial({ color:0xffdb44 })
    const petal = new T.SphereGeometry(1,10,6)
    for (let i = 0; i < 5; i++) {
      const angle = i*Math.PI*2/5
      const mesh = add(petal,petals,Math.sin(angle)*diameter*.26,0,Math.cos(angle)*diameter*.26)
      mesh.rotation.y = angle
      mesh.scale.set(diameter*.12,diameter*.055,diameter*.24)
    }
    add(new T.SphereGeometry(diameter*.13,10,6),new T.MeshStandardMaterial({ color:0xf29f20 }))
    return group
  }
  if (organType === 'fruit') {
    const radius = geometry.diameterCm/200
    const maturity = T.MathUtils.clamp(geometry.maturityStage,0,1)
    const color = maturity < .5
      ? new T.Color(0x469936).lerp(new T.Color(0xffab37), maturity*2)
      : new T.Color(0xffab37).lerp(new T.Color(0xe63d26),(maturity-.5)*2)
    const fruit = add(new T.SphereGeometry(radius,20,14),new T.MeshStandardMaterial({ color, roughness:.38 }))
    fruit.scale.y = .93
    add(new T.ConeGeometry(radius*.32,radius*.23,5),green,0,radius*.93)
    return group
  }
  return group
}

export function updateTomatoPlant(group, state) {
  const { x, y, z } = state.basePositionCm
  group.position.set(x/100,y/100,z/100)
  const existing = new Map(group.children.map(organ => [organ.name,organ]))
  for (const organ of state.organs) {
    let entry = existing.get(organ.organId)
    existing.delete(organ.organId)
    if (!entry) {
      entry = new T.Group()
      entry.name = organ.organId
      group.add(entry)
    }
    const signature = JSON.stringify([organ.organType,organ.geometry])
    if (entry.userData.signature !== signature) {
      disposeObject(entry)
      entry.clear()
      entry.add(buildOrgan(organ))
      entry.userData.signature = signature
    }
    const { positionCm, rotationDeg } = organ
    entry.position.set(positionCm.x/100,positionCm.y/100,positionCm.z/100)
    entry.rotation.set(...['x','y','z'].map(axis => T.MathUtils.degToRad(rotationDeg[axis])))
  }
  for (const obsolete of existing.values()) {
    disposeObject(obsolete)
    group.remove(obsolete)
  }
}

export function createTomatoPlant(state) {
  const group = new T.Group()
  group.name = state.plantId
  updateTomatoPlant(group,state)
  return group
}
