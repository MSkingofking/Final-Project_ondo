import {GLTFLoader, RoomEnvironment} from './lookbook-addons.js';

export async function loadLookbook(renderer) {
  const {THREE} = globalThis;
  const modelUrl = new URL('./lookbook-casual.glb', import.meta.url).href;
  const {scene: model} = await new GLTFLoader().loadAsync(modelUrl);
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 3.74 / (bounds.max.y - bounds.min.y);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.scale.setScalar(scale);
  const group = new THREE.Group();
  group.add(model, contactShadow(THREE));

  const lightingRoom = new RoomEnvironment(renderer);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(lightingRoom, .04);
  generator.dispose();
  lightingRoom.dispose();
  return {group, environment};
}

function contactShadow(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(40,34,29,.36)');
  gradient.addColorStop(.42, 'rgba(40,34,29,.18)');
  gradient.addColorStop(1, 'rgba(40,34,29,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.32, .84), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .003;
  return shadow;
}
