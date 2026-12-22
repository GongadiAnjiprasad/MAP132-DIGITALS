import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import './ThreeScenePreview.css';

type Shape = 'orb' | 'torus' | 'cube';

export default function ThreeScenePreview() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const frameRef = useRef<number>(0);
  const [shape, setShape] = useState<Shape>('orb');
  const [intensity, setIntensity] = useState(1.2);
  const [autoRotate, setAutoRotate] = useState(true);
  const [ready, setReady] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const autoRotateRef = useRef(autoRotate);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setUnsupported(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x080b12, 0);
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.2, 5.4);
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const key = new THREE.PointLight(0xffcb78, intensity * 2.2, 18);
    key.position.set(3, 3, 4);
    scene.add(key);
    const fill = new THREE.PointLight(0x8d9dbd, 1.2, 16);
    fill.position.set(-3, -1, 2);
    scene.add(fill);
    const material = new THREE.MeshPhysicalMaterial({
      color: 0xd5a85f, metalness: 0.82, roughness: 0.22,
      clearcoat: 1, clearcoatRoughness: 0.16,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.18, 64, 48), material);
    scene.add(mesh);
    meshRef.current = mesh;
    rendererRef.current = renderer;

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dragging = false;
    let previousX = 0;
    let previousY = 0;
    let velocityX = 0;
    let velocityY = 0;
    const canvas = renderer.domElement;
    const onDown = (event: PointerEvent) => {
      dragging = true; previousX = event.clientX; previousY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - previousX;
      const dy = event.clientY - previousY;
      mesh.rotation.y += dx * 0.008;
      mesh.rotation.x += dy * 0.008;
      velocityX = dx * 0.0008;
      velocityY = dy * 0.0008;
      previousX = event.clientX; previousY = event.clientY;
    };
    const onUp = () => { dragging = false; };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    setReady(true);
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      if (!dragging) {
        mesh.rotation.y += autoRotateRef.current && !reducedMotion ? 0.003 : velocityX;
        mesh.rotation.x += velocityY;
        velocityX *= 0.94; velocityY *= 0.94;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameRef.current);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      mesh.geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      scene.clear();
      sceneRef.current = null; rendererRef.current = null; meshRef.current = null;
    };
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const geometries: Record<Shape, THREE.BufferGeometry> = {
      orb: new THREE.SphereGeometry(1.18, 64, 48),
      torus: new THREE.TorusKnotGeometry(0.82, 0.27, 150, 20),
      cube: new THREE.BoxGeometry(1.75, 1.75, 1.75, 5, 5, 5),
    };
    const old = mesh.geometry;
    mesh.geometry = geometries[shape];
    old.dispose();
    mesh.rotation.set(0, 0, 0);
  }, [shape, ready]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.traverse(object => {
      if (object instanceof THREE.PointLight && object.color.getHex() === 0xffcb78) {
        object.intensity = intensity * 2.2;
      }
    });
  }, [intensity]);

  const exportScene = () => {
    const config = { app: 'MAP132 DIGITALS Cinematic Studio', engine: 'Three.js', shape, lightIntensity: intensity, autoRotate, background: '#080B12', note: 'Scene settings only; this export is not a rendered video.' };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'map132-scene.json'; anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="ms-three-studio" aria-label="Interactive Three.js scene preview">
      <div className="ms-three-heading">
        <div><p className="ms-kicker">INTERACTIVE 3D / BROWSER PREVIEW</p><h3>Shape the <em>next frame.</em></h3></div>
        <span className="ms-three-live"><i/> THREE.JS</span>
      </div>
      <div className="ms-three-workbench">
        <div className="ms-three-viewport" ref={hostRef}>
          {unsupported && <div className="ms-three-fallback">3D preview is unavailable in this browser. Enable WebGL or try another browser/device.</div>}
          {!ready && !unsupported && <div className="ms-three-loading">Preparing 3D scene…</div>}
          <span className="ms-three-hint">DRAG TO ROTATE · TOUCH SUPPORTED</span>
        </div>
        <aside className="ms-three-controls" aria-label="3D scene controls">
          <div><span className="ms-three-label">OBJECT</span><div className="ms-three-shapes">
            {(['orb','torus','cube'] as Shape[]).map(value => <button type="button" key={value} className={shape===value?'active':''} onClick={() => setShape(value)}>{value==='orb'?'Orb':value==='torus'?'Knot':'Cube'}</button>)}
          </div></div>
          <label className="ms-three-light">LIGHT INTENSITY <strong>{intensity.toFixed(1)}</strong><input type="range" min="0.4" max="2.4" step="0.1" value={intensity} onChange={event => setIntensity(Number(event.target.value))}/></label>
          <label className="ms-three-toggle"><input type="checkbox" checked={autoRotate} onChange={event => setAutoRotate(event.target.checked)}/> Auto rotate</label>
          <button type="button" className="ms-three-export" onClick={exportScene}>Export scene settings <span>↗</span></button>
          <p>Runs in the browser using your device GPU. No AI credits or cloud rendering required for this preview.</p>
        </aside>
      </div>
    </section>
  );
}
