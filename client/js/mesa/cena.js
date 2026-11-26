import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// A cena 3D: mesa, luzes, câmera que gira e aproxima.
export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141019');
  scene.fog = new THREE.Fog('#141019', 60, 140);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  camera.position.set(0, 18, 18);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minDistance = 2;
  controls.maxDistance = 90;
  controls.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight('#fff4e0', '#2a2236', 1.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(12, 25, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 80 });
  scene.add(sun);

  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.9 }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.02;
  table.receiveShadow = true;
  scene.add(table);

  const frameFns = [];
  let tween = null;
  const cena = {
    THREE, scene, camera, renderer, controls, table, topView: false,
    onFrame(fn) { frameFns.push(fn); },
    // Ponto da mesa (y=0) embaixo do mouse.
    tablePoint(ev) {
      const r = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const p = new THREE.Vector3();
      return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
    },
    focus(x, z) {
      const offset = camera.position.clone().sub(controls.target);
      tween = { from: controls.target.clone(), to: new THREE.Vector3(x, 0, z), offset, t: 0 };
    },
    setTopView(on) {
      cena.topView = on;
      const dist = camera.position.distanceTo(controls.target);
      if (on) {
        controls.minPolarAngle = controls.maxPolarAngle = 0;
        controls.enableRotate = false;
        camera.position.set(controls.target.x, controls.target.y + dist, controls.target.z + 0.001);
      } else {
        controls.minPolarAngle = 0;
        controls.maxPolarAngle = Math.PI / 2 - 0.05;
        controls.enableRotate = true;
        camera.position.set(controls.target.x, controls.target.y + dist * 0.7, controls.target.z + dist * 0.7);
      }
      controls.update();
    },
  };

  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(container);
  resize();

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 0.6);
      const k = 1 - Math.pow(1 - tween.t, 3);
      controls.target.lerpVectors(tween.from, tween.to, k);
      camera.position.copy(controls.target).add(tween.offset);
      if (tween.t >= 1) tween = null;
    }
    controls.update();
    frameFns.forEach((fn) => fn(dt));
    renderer.render(scene, camera);
  });
  return cena;
}
