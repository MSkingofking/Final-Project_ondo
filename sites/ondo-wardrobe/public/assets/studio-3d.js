import {GLTFLoader} from './studio-gltf.js';
import {buildWardrobe, releaseWardrobe} from './studio-wardrobe.js';

export async function loadStudioAvatar(renderer) {
  const {THREE} = globalThis;
  const modelUrl = new URL('./studio-model.glb', import.meta.url).href;
  const {scene: scan} = await new GLTFLoader().loadAsync(modelUrl);
  const bounds = new THREE.Box3().setFromObject(scan);
  const center = bounds.getCenter(new THREE.Vector3());
  const height = bounds.max.y - bounds.min.y;
  const scale = 3.74 / height;
  scan.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  scan.scale.setScalar(scale);
  scan.name = 'textured head';

  // The licensed source mesh has a baked outfit. Keep its textured head and
  // replace the silhouette below the neck with independently modeled garments.
  const neckCut = bounds.min.y + 3.145 / scale;
  const collarCut = bounds.min.y + 3.245 / scale;
  const hairCut = {value: bounds.max.y + 1};
  scan.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.material.envMapIntensity = .72;
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.ondoNeckCut = {value: neckCut};
      shader.uniforms.ondoCollarCut = {value: collarCut};
      shader.uniforms.ondoHairCut = hairCut;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 ondoHeadXY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nondoHeadXY=position.xy;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 ondoHeadXY; uniform float ondoNeckCut, ondoCollarCut, ondoHairCut;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          if(ondoHeadXY.y < ondoNeckCut || (ondoHeadXY.y < ondoCollarCut &&
            (abs(ondoHeadXY.x) > .069 || diffuseColor.b > diffuseColor.r + .045)) ||
            ondoHeadXY.y > ondoHairCut)discard;`);
    };
  });

  const group = new THREE.Group();
  group.add(scan, contactShadow(THREE));
  const environment = studioEnvironment(THREE, renderer);

  let wardrobe;
  return {
    group,
    environment,
    dress(items) {
      const next = buildWardrobe(items);
      if (wardrobe) {
        group.remove(wardrobe.garmentGroup);
        releaseWardrobe(wardrobe.garmentGroup);
      }
      wardrobe=next;
      hairCut.value = items.some(item=>item.category==='hat')
        ? bounds.min.y + 3.557 / scale : bounds.max.y + 1;
      group.add(wardrobe.garmentGroup);
      return wardrobe.accessories;
    },
  };
}
function studioEnvironment(THREE, renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#363837');
  const softboxes = [
    {size:[3.6,5.1], position:[-3,3.3,4.2], color:'#fff6eb', brightness:4.6},
    {size:[2.6,3.8], position:[3.2,1,3.8], color:'#eef3f7', brightness:1.05},
    {size:[2.3,4.6], position:[1.8,2.7,-3.5], color:'#eff4ff', brightness:2.5},
    {size:[4,3], position:[-.5,4.3,.2], color:'#faf7f1', brightness:1.8},
  ];
  for (const {size,position,color,brightness} of softboxes) {
    const surface = new THREE.MeshBasicMaterial({
      color:new THREE.Color(color).multiplyScalar(brightness), side:THREE.DoubleSide,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), surface);
    panel.position.set(...position);
    panel.lookAt(0,0,0);
    room.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, .075);
  } finally {
    generator.dispose();
    for (const panel of room.children) {
      panel.geometry.dispose();
      panel.material.dispose();
    }
  }
}

function contactShadow(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  for (const x of [39,89]) {
    const gradient = context.createRadialGradient(x, 69, 1, x, 69, 35);
    gradient.addColorStop(0, 'rgba(29,28,26,.50)');
    gradient.addColorStop(.43, 'rgba(29,28,26,.23)');
    gradient.addColorStop(1, 'rgba(29,28,26,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, toneMapped: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.13, .93), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .003;
  return shadow;
}
