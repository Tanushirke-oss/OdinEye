import { ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

interface SplashScreenProps {
  onDone: () => void;
}

// Total choreography timing (seconds)
const T_TWIST_END = 1.25;
const T_ALIGN_END = 1.82;
const T_BURST_END = 2.52;
const T_HOLD_END = 2.95;
const FADE_DURATION_MS = 480;

// Vivid, saturated greenish-blue & olive-emerald palette (tuned to stay richly colored under ACES tone mapping)
const CORE_PALETTE: Record<string, { core: string; emissive: string; glass: string; edge: string }> = {
  // Back-Top-Left (-1, 1, -1) — vivid olive-lime / chartreuse
  '-1,1,-1': { core: '#68C428', emissive: '#3D8210', glass: '#9CE05A', edge: '#DDF7B8' },
  // Front-Top-Left (-1, 1, 1) — vibrant seafoam emerald
  '-1,1,1': { core: '#10B87A', emissive: '#07784F', glass: '#4CE0A4', edge: '#B8F7DE' },
  // Back-Top-Right (1, 1, -1) — bright moss-mint blend
  '1,1,-1': { core: '#44B852', emissive: '#22752E', glass: '#7CE086', edge: '#CCF5CF' },
  // Front-Top-Right (1, 1, 1) — luminous site aqua-cyan (#3BD8D8 family)
  '1,1,1': { core: '#08B8BA', emissive: '#007B80', glass: '#45E5E5', edge: '#BAF7F7' },
  // Back-Bottom-Left (-1, -1, -1) — rich greenish-blue teal
  '-1,-1,-1': { core: '#069FA6', emissive: '#00686E', glass: '#3AD4DA', edge: '#B0F2F5' },
  // Front-Bottom-Left (-1, -1, 1) — crisp lagoon cyan-blue
  '-1,-1,1': { core: '#048FA8', emissive: '#005A6E', glass: '#32C4DE', edge: '#AEEAF5' },
  // Back-Bottom-Right (1, -1, -1) — deep site teal (#006A6A)
  '1,-1,-1': { core: '#006E6E', emissive: '#004545', glass: '#1AA6A6', edge: '#96E0E0' },
  // Front-Bottom-Right (1, -1, 1) — deep petrol greenish-blue
  '1,-1,1': { core: '#007A85', emissive: '#004C54', glass: '#24B0BC', edge: '#9CE4EA' },
};

interface TwistStep {
  axis: 'x' | 'y' | 'z';
  layer: -1 | 1;
  angle: number;
  start: number;
  end: number;
}

// 4 rapid-fire crisp 90-degree slice rotations packed in 0.00s - 1.25s
const TWIST_SEQUENCE: TwistStep[] = [
  { axis: 'y', layer: 1, angle: Math.PI / 2, start: 0.04, end: 0.32 },
  { axis: 'x', layer: 1, angle: -Math.PI / 2, start: 0.34, end: 0.62 },
  { axis: 'z', layer: 1, angle: Math.PI / 2, start: 0.64, end: 0.92 },
  { axis: 'y', layer: -1, angle: -Math.PI / 2, start: 0.94, end: 1.24 },
];

// Pre-allocated math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _axisVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quatStep = new THREE.Quaternion();
const _camTarget = new THREE.Vector3(0, 0.48, 0);
const _isoTiltX = Math.atan(1 / Math.SQRT2); // 35.264° classic isometric corner balance
const _isoTiltY = Math.PI / 4; // 45° diamond symmetry

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBackSoft(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function easeInOutQuart(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

function easeOutExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

/** Procedural soft radial light-gray studio backdrop texture */
function createStudioBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(512, 490, 40, 512, 512, 620);
  grad.addColorStop(0.0, '#ECEEF1');
  grad.addColorStop(0.32, '#DFE2E7');
  grad.addColorStop(0.68, '#C8CCD3');
  grad.addColorStop(1.0, '#B3B8C2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural pedestal diffuser top surface with soft neon pastel dispersion */
function createDiffuserTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Cool white-silver luminous base
  const base = ctx.createRadialGradient(256, 256, 12, 256, 256, 250);
  base.addColorStop(0.0, '#F5FFFF');
  base.addColorStop(0.45, '#DCF8FA');
  base.addColorStop(0.78, '#E6F0F5');
  base.addColorStop(1.0, '#DFE4EB');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Vivid greenish-blue & olive-green prism pools inside pedestal diffuser
  const pools = [
    { x: 195, y: 210, r: 135, color: 'rgba(130, 198, 42, 0.36)' },
    { x: 315, y: 215, r: 140, color: 'rgba(16, 208, 198, 0.46)' },
    { x: 255, y: 310, r: 148, color: 'rgba(6, 162, 178, 0.44)' },
    { x: 280, y: 270, r: 115, color: 'rgba(0, 106, 106, 0.34)' },
  ];
  for (const p of pools) {
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
    g.addColorStop(0, p.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }

  // Crisp subtle precision concentric rim rings & tick marks
  ctx.strokeStyle = 'rgba(155, 168, 182, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 236, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(140, 156, 170, 0.25)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();

  // Four minimal precision recessed seam notches matching the pedestal rim
  ctx.strokeStyle = 'rgba(120, 134, 148, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const notchAngles = [0.25, 0.25 + Math.PI / 2, 0.25 + Math.PI, 0.25 + (3 * Math.PI) / 2];
  for (const a of notchAngles) {
    ctx.beginPath();
    ctx.arc(256, 256, 241, a - 0.14, a + 0.14);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural soft hexagonal caustic bounce projected onto the pedestal */
function createCausticTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Soft diamond/hexagon neon caustic shape simulating refracted cube shadow
  ctx.save();
  ctx.translate(256, 256);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 - Math.PI / 6;
    const x = Math.cos(angle) * 165;
    const y = Math.sin(angle) * 165;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(0, -10, 10, 0, 0, 180);
  grad.addColorStop(0.0, 'rgba(8, 206, 204, 0.78)');
  grad.addColorStop(0.45, 'rgba(6, 154, 168, 0.62)');
  grad.addColorStop(0.76, 'rgba(104, 196, 40, 0.38)');
  grad.addColorStop(1.0, 'rgba(0, 106, 106, 0.0)');
  ctx.fillStyle = grad;
  ctx.filter = 'blur(14px)';
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural radial contact shadow texture for grounding the pedestal */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(55, 65, 82, 0.42)');
  grad.addColorStop(0.55, 'rgba(55, 65, 82, 0.16)');
  grad.addColorStop(1.0, 'rgba(55, 65, 82, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface CubeletRecord {
  group: THREE.Group;
  coreMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  edgeMat: THREE.LineBasicMaterial;
  rimMat: THREE.MeshBasicMaterial;
  baseEmissive: number;
  // Discrete logical grid coordinates in {-1, 1}^3
  gridPos: THREE.Vector3;
  // Committed base orientation after previous completed twists
  baseQuat: THREE.Quaternion;
  // Initial radial burst direction normalized from cube center
  burstDir: THREE.Vector3;
  spinAxis: THREE.Vector3;
}

export function SplashScreen({ onDone }: SplashScreenProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const flashGlowRef = useRef<HTMLDivElement | null>(null);
  const [exiting, setExiting] = useState(false);

  const dismissedRef = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const fadeTimerRef = useRef<number | null>(null);

  const triggerExit = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setExiting(true);
    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    fadeTimerRef.current = window.setTimeout(() => {
      onDoneRef.current();
    }, FADE_DURATION_MS);
  }, []);

  // Keyboard & pointer skip shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        triggerExit();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('keydown', handleKey, true);
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    };
  }, [triggerExit]);

  // WebGL / Three.js 2x2x2 Glass Cube Choreography
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      if (logoWrapRef.current) {
        logoWrapRef.current.style.opacity = '1';
        logoWrapRef.current.style.transform = 'translate(-50%, -50%) scale(1)';
      }
      const t = window.setTimeout(() => triggerExit(), 1100);
      return () => window.clearTimeout(t);
    }

    // Detect software WebGL via renderer string only (never UA)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      // Fallback gracefully to logo display if WebGL context cannot be created
      if (logoWrapRef.current) {
        logoWrapRef.current.style.opacity = '1';
        logoWrapRef.current.style.transform = 'translate(-50%, -50%) scale(1)';
      }
      const t = window.setTimeout(() => triggerExit(), 1200);
      return () => window.clearTimeout(t);
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Scene & Studio Backdrop
    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    scene.background = backdropTex;
    scene.fog = new THREE.Fog('#CFD3DA', 10, 26);

    // Mandatory procedural RoomEnvironment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera with responsive mobile/desktop framing
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    const getResponsiveDist = (aspect: number) => {
      if (aspect < 0.72) return 7.6; // narrow portrait phone
      if (aspect < 1.0) return 6.6; // tablet / wide phone
      return 5.6; // desktop
    };
    let baseDist = getResponsiveDist(width / height);
    camera.position.set(0, 1.48, baseDist);
    camera.lookAt(_camTarget);

    // Balanced studio lighting (kept restrained so pastel-neon cube colors never wash out to white)
    const hemiLight = new THREE.HemisphereLight('#ECF2F6', '#B2BAC4', 0.72);
    hemiLight.position.set(0, 12, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFBF4', 1.18);
    keyLight.position.set(4.5, 7.5, 5.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7CE8E0', 0.72);
    rimLight.position.set(-5.0, 4.0, -4.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight('#FFFFFF', 0.75, 4.5, 2.5);
      softboxTop.position.set(0, 6.2, 2.0);
      softboxTop.lookAt(0, 0.5, 0);
      scene.add(softboxTop);
    }

    // Center greenish-blue internal light blooming onto pedestal diffuser
    const corePointLight = new THREE.PointLight('#0EC9C0', 1.65, 6.0, 1.8);
    corePointLight.position.set(0, 0.65, 0.15);
    scene.add(corePointLight);

    // ========================================================
    // Pedestal Assembly (Composite 4-part precision Lathe puck)
    // ========================================================
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.06, 0);
    scene.add(pedestalGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // 1. Ground contact shadow directly underneath pedestal
    const contactShadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(4.6, 4.6);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.01;
    pedestalGroup.add(shadowPlane);

    // 2. Sculpted brushed white/silver chamfered puck body (LatheGeometry)
    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.56, 0.0),
      new THREE.Vector2(1.62, 0.04),
      new THREE.Vector2(1.62, 0.24),
      new THREE.Vector2(1.55, 0.30),
      new THREE.Vector2(1.44, 0.30),
      new THREE.Vector2(1.42, 0.27),
      new THREE.Vector2(0.0, 0.27),
    ];
    const puckGeo = new THREE.LatheGeometry(lathePoints, 72);
    const puckMat = new THREE.MeshPhysicalMaterial({
      color: '#E6E9EE',
      metalness: 0.28,
      roughness: 0.26,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.95,
    });
    const puckMesh = new THREE.Mesh(puckGeo, puckMat);
    puckMesh.receiveShadow = !isSoftwareGl;
    pedestalGroup.add(puckMesh);

    // 3. Thin brushed silver inner accent bezel ring
    const bezelGeo = new THREE.TorusGeometry(1.46, 0.016, 16, 72);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: '#C9D0DA',
      metalness: 0.78,
      roughness: 0.22,
      envMapIntensity: 1.15,
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    bezelMesh.rotation.x = Math.PI / 2;
    bezelMesh.position.y = 0.295;
    pedestalGroup.add(bezelMesh);

    // 4. Luminous frosted light-diffuser top disc
    const diffuserTex = createDiffuserTexture();
    diffuserTex.anisotropy = maxAniso;
    const diffuserGeo = new THREE.CylinderGeometry(1.425, 1.425, 0.02, 72);
    const diffuserMat = new THREE.MeshStandardMaterial({
      map: diffuserTex,
      color: '#EEF6F8',
      emissive: '#0EC2C2',
      emissiveMap: diffuserTex,
      emissiveIntensity: 0.44,
      roughness: 0.48,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const diffuserMesh = new THREE.Mesh(diffuserGeo, diffuserMat);
    diffuserMesh.position.y = 0.278;
    pedestalGroup.add(diffuserMesh);

    // 5. Projected greenish-blue caustic pool shifting with cube twists
    const causticTex = createCausticTexture();
    causticTex.anisotropy = maxAniso;
    const causticGeo = new THREE.PlaneGeometry(2.35, 2.35);
    const causticMat = new THREE.MeshBasicMaterial({
      map: causticTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      blending: THREE.NormalBlending,
    });
    const causticMesh = new THREE.Mesh(causticGeo, causticMat);
    causticMesh.rotation.x = -Math.PI / 2;
    causticMesh.position.y = 0.296;
    pedestalGroup.add(causticMesh);

    // ========================================================
    // 2x2x2 Segmented Frosted Glass Cube Assembly
    // ========================================================
    const cubePivot = new THREE.Group();
    cubePivot.position.set(0, 0.72, 0);
    // Start balanced squarely on its corner tip in classic isometric diamond tilt
    cubePivot.rotation.set(_isoTiltX, _isoTiltY, 0);
    scene.add(cubePivot);

    const subSize = 0.72;
    const gap = 0.068;
    const halfStep = (subSize + gap) / 2;

    const glassGeo = new RoundedBoxGeometry(subSize, subSize, subSize, 4, 0.074);
    const coreGeo = new RoundedBoxGeometry(
      subSize * 0.85,
      subSize * 0.85,
      subSize * 0.85,
      3,
      0.062
    );
    // Slightly inset bevelled frame for crisp translucent frosted edge lines
    const edgeBoxGeo = new THREE.BoxGeometry(
      subSize * 0.94,
      subSize * 0.94,
      subSize * 0.94
    );
    const edgeGeo = new THREE.EdgesGeometry(edgeBoxGeo);
    edgeBoxGeo.dispose();

    const rimGeo = new RoundedBoxGeometry(
      subSize * 0.91,
      subSize * 0.91,
      subSize * 0.91,
      3,
      0.07
    );

    const cubelets: CubeletRecord[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [
      shadowGeo,
      puckGeo,
      bezelGeo,
      diffuserGeo,
      causticGeo,
      glassGeo,
      coreGeo,
      edgeGeo,
      rimGeo,
    ];
    const disposableMats: THREE.Material[] = [
      shadowMat,
      puckMat,
      bezelMat,
      diffuserMat,
      causticMat,
    ];
    const disposableTextures: THREE.Texture[] = [
      backdropTex,
      diffuserTex,
      causticTex,
      contactShadowTex,
    ];

    const coords: (-1 | 1)[] = [-1, 1];
    let idx = 0;
    for (const gx of coords) {
      for (const gy of coords) {
        for (const gz of coords) {
          const key = `${gx},${gy},${gz}`;
          const palette = CORE_PALETTE[key];

          const unitGroup = new THREE.Group();
          unitGroup.position.set(gx * halfStep, gy * halfStep, gz * halfStep);

          // Inner richly saturated glowing greenish-blue core (low emissive prevents white ACES clipping)
          const coreMat = new THREE.MeshPhysicalMaterial({
            color: palette.core,
            emissive: palette.emissive,
            emissiveIntensity: 0.38,
            roughness: 0.42,
            metalness: 0.0,
            clearcoat: 0.14,
            clearcoatRoughness: 0.35,
            transparent: true,
            opacity: 0.98,
          });
          const coreMesh = new THREE.Mesh(coreGeo, coreMat);
          coreMesh.renderOrder = 1;
          unitGroup.add(coreMesh);

          // Subtle colored inner halo (never white, so core color stays bold & vivid)
          const rimMat = new THREE.MeshBasicMaterial({
            color: palette.glass,
            transparent: true,
            opacity: 0.08,
            depthWrite: false,
          });
          const rimMesh = new THREE.Mesh(rimGeo, rimMat);
          rimMesh.renderOrder = 2;
          unitGroup.add(rimMesh);

          // Outer color-tinted frosted glass shell (sharp bevels without milky white glare)
          const glassMat = new THREE.MeshPhysicalMaterial({
            color: palette.glass,
            roughness: 0.16,
            metalness: 0.02,
            ior: 1.5,
            iridescence: 0.18,
            iridescenceIOR: 1.32,
            transparent: true,
            opacity: 0.24,
            clearcoat: 0.48,
            clearcoatRoughness: 0.16,
            reflectivity: 0.75,
            envMapIntensity: 0.48,
            depthWrite: false,
          });
          const glassMesh = new THREE.Mesh(glassGeo, glassMat);
          glassMesh.renderOrder = 3;
          unitGroup.add(glassMesh);

          // Crisp pastel-tinted frosted glass border lines
          const edgeMat = new THREE.LineBasicMaterial({
            color: palette.edge,
            transparent: true,
            opacity: 0.68,
            depthWrite: false,
          });
          const edges = new THREE.LineSegments(edgeGeo, edgeMat);
          edges.renderOrder = 4;
          unitGroup.add(edges);

          cubePivot.add(unitGroup);

          const burstDir = new THREE.Vector3(gx, gy, gz).normalize();
          const spinAxis = new THREE.Vector3(
            gy * (idx % 2 === 0 ? 1 : -1),
            gx * -0.7,
            gz * 0.9
          ).normalize();

          cubelets.push({
            group: unitGroup,
            coreMat,
            glassMat,
            edgeMat,
            rimMat,
            baseEmissive: 0.38,
            gridPos: new THREE.Vector3(gx, gy, gz),
            baseQuat: new THREE.Quaternion(),
            burstDir,
            spinAxis,
          });

          disposableMats.push(coreMat, rimMat, glassMat, edgeMat);
          idx += 1;
        }
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Track twist commit state cleanly
    let committedTwists = 0;
    let exitTriggered = false;
    let frameId = 0;
    let disposed = false;
    const startTime = performance.now();

    function applyCubeletTransformForTwist(
      c: CubeletRecord,
      axis: 'x' | 'y' | 'z',
      angle: number,
      targetPos: THREE.Vector3,
      targetQuat: THREE.Quaternion
    ) {
      _axisVec.set(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
      _quatStep.setFromAxisAngle(_axisVec, angle);

      targetPos.copy(c.gridPos).multiplyScalar(halfStep).applyQuaternion(_quatStep);
      targetQuat.copy(_quatStep).multiply(c.baseQuat);
    }

    function commitTwist(step: TwistStep) {
      _axisVec.set(step.axis === 'x' ? 1 : 0, step.axis === 'y' ? 1 : 0, step.axis === 'z' ? 1 : 0);
      _quatStep.setFromAxisAngle(_axisVec, step.angle);

      for (const c of cubelets) {
        const coord = step.axis === 'x' ? c.gridPos.x : step.axis === 'y' ? c.gridPos.y : c.gridPos.z;
        if (Math.round(coord) === step.layer) {
          c.gridPos.applyQuaternion(_quatStep);
          c.gridPos.set(
            Math.round(c.gridPos.x) === 0 ? 1 : Math.round(c.gridPos.x),
            Math.round(c.gridPos.y) === 0 ? 1 : Math.round(c.gridPos.y),
            Math.round(c.gridPos.z) === 0 ? 1 : Math.round(c.gridPos.z)
          );
          c.baseQuat.premultiply(_quatStep).normalize();
          c.group.position.copy(c.gridPos).multiplyScalar(halfStep);
          c.group.quaternion.copy(c.baseQuat);
        }
      }
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateFrame(t: number) {
      // 1) Camera Orbit & Zoom Choreography
      const aspect = (container?.clientWidth || window.innerWidth) / Math.max(1, container?.clientHeight || window.innerHeight);
      baseDist = getResponsiveDist(aspect);

      const camApproach = easeInOutQuart(Math.min(1, t / 1.55));
      const camPullBack = t > T_ALIGN_END ? easeOutCubic(Math.min(1, (t - T_ALIGN_END) / 0.7)) : 0;
      const camAzimuth = -0.34 + 0.34 * camApproach;
      const camDist = baseDist * (1.06 - 0.14 * camApproach + 0.08 * camPullBack);
      const camY = 1.62 - 0.24 * camApproach - 0.08 * camPullBack;

      camera.position.set(
        Math.sin(camAzimuth) * camDist,
        camY,
        Math.cos(camAzimuth) * camDist
      );
      _camTarget.set(0, 0.38 + 0.18 * camPullBack, 0);
      camera.lookAt(_camTarget);

      // 2) Phase 1: 0.0s - 1.25s (Rapid Assembly & Crisp Layer Twists)
      while (committedTwists < TWIST_SEQUENCE.length && t >= TWIST_SEQUENCE[committedTwists].end) {
        commitTwist(TWIST_SEQUENCE[committedTwists]);
        committedTwists += 1;
      }

      const activeTwist =
        committedTwists < TWIST_SEQUENCE.length ? TWIST_SEQUENCE[committedTwists] : null;

      if (t <= T_TWIST_END) {
        const activeProgress = activeTwist
          ? (t - activeTwist.start) / (activeTwist.end - activeTwist.start)
          : 0;
        const twistEase =
          activeTwist && activeProgress > 0 ? easeOutBackSoft(activeProgress) : 0;
        const currentAngle = activeTwist && activeProgress > 0 ? activeTwist.angle * twistEase : 0;

        for (const c of cubelets) {
          const isInActiveLayer =
            activeTwist &&
            Math.round(
              activeTwist.axis === 'x'
                ? c.gridPos.x
                : activeTwist.axis === 'y'
                  ? c.gridPos.y
                  : c.gridPos.z
            ) === activeTwist.layer;

          if (isInActiveLayer && activeTwist && activeProgress > 0) {
            applyCubeletTransformForTwist(c, activeTwist.axis, currentAngle, _vec3, _quat);
            c.group.position.copy(_vec3);
            c.group.quaternion.copy(_quat);
          } else {
            c.group.position.copy(c.gridPos).multiplyScalar(halfStep);
            c.group.quaternion.copy(c.baseQuat);
          }
          c.coreMat.emissiveIntensity = c.baseEmissive;
        }

        // Gentle bob + crisp corner-tip isometric poise
        const bob = Math.sin(t * 4.2) * 0.085;
        cubePivot.position.y = 0.72 + bob;
        cubePivot.rotation.set(
          _isoTiltX + Math.sin(t * 2.4) * 0.04,
          _isoTiltY + t * 0.14,
          Math.sin(t * 3.1) * 0.03
        );
        cubePivot.scale.setScalar(1.0);

        // Caustic shimmer beneath twisting cube
        causticMesh.rotation.z = t * 0.45;
        causticMat.opacity = 0.78 + Math.sin(t * 6.0) * 0.08;
        diffuserMat.emissiveIntensity = 0.44 + Math.sin(t * 4.5) * 0.06;
        corePointLight.intensity = 1.65 + Math.sin(t * 5.0) * 0.2;
      } else if (t <= T_ALIGN_END) {
        // 3) Phase 2: 1.25s - 1.82s (Alignment Lock & Saturated Color Surge)
        const p = Math.max(0, Math.min(1, (t - T_TWIST_END) / (T_ALIGN_END - T_TWIST_END)));
        const snap = easeOutCubic(Math.min(1, p * 1.9));
        // Subtle crisp pulse peaking at p = 0.52
        const pulse = Math.sin(p * Math.PI);

        cubePivot.rotation.set(
          THREE.MathUtils.lerp(cubePivot.rotation.x, _isoTiltX, Math.max(0.18, snap)),
          THREE.MathUtils.lerp(cubePivot.rotation.y, _isoTiltY, Math.max(0.18, snap)),
          THREE.MathUtils.lerp(cubePivot.rotation.z, 0, Math.max(0.18, snap))
        );
        cubePivot.position.y = 0.72 + pulse * 0.06;
        cubePivot.scale.setScalar(1.0 + pulse * 0.085);

        const glowBoost = 0.38 + pulse * 0.42;
        for (const c of cubelets) {
          c.group.position.copy(c.gridPos).multiplyScalar(halfStep);
          c.group.quaternion.copy(c.baseQuat);
          c.coreMat.emissiveIntensity = glowBoost;
          c.edgeMat.opacity = 0.68 + pulse * 0.24;
        }

        diffuserMat.emissiveIntensity = 0.48 + pulse * 0.42;
        causticMat.opacity = 0.84 + pulse * 0.14;
        causticMesh.scale.setScalar(1.0 + pulse * 0.16);
        corePointLight.intensity = 1.85 + pulse * 1.35;
      } else {
        // 4) Phase 3: 1.82s - 2.52s (Segments Burst Outward & OdinEye Logo Reveal)
        const p = Math.max(0, Math.min(1, (t - T_ALIGN_END) / (T_BURST_END - T_ALIGN_END)));
        const burst = easeOutExpo(p);
        const fade = Math.max(0, 1 - Math.pow(Math.max(0, (p - 0.35) / 0.65), 1.45));

        cubePivot.position.y = 0.72 - 0.06 * burst;
        cubePivot.rotation.set(_isoTiltX, _isoTiltY + p * 0.12, 0);
        cubePivot.scale.setScalar(1.0);

        const explodeDist = burst * 2.55;
        const spinAmt = burst * 0.92;

        for (const c of cubelets) {
          _vec3.copy(c.gridPos).multiplyScalar(halfStep);
          _vec3.addScaledVector(c.burstDir, explodeDist);
          c.group.position.copy(_vec3);

          _quatStep.setFromAxisAngle(c.spinAxis, spinAmt);
          c.group.quaternion.copy(_quatStep).multiply(c.baseQuat);

          const scaleC = Math.max(0.45, 1.0 - burst * 0.28);
          c.group.scale.setScalar(scaleC);

          c.coreMat.opacity = fade * 0.98;
          c.coreMat.emissiveIntensity = 0.68 * fade + 0.12;
          c.glassMat.opacity = 0.24 * fade;
          c.edgeMat.opacity = 0.72 * fade;
          c.rimMat.opacity = 0.08 * fade;
        }

        // Diffuser softens gracefully as segments disperse
        diffuserMat.emissiveIntensity = THREE.MathUtils.lerp(0.75, 0.36, burst);
        causticMat.opacity = Math.max(0.08, 0.85 * (1 - burst * 0.85));
        causticMesh.scale.setScalar(1.0 + burst * 0.45);
        corePointLight.intensity = THREE.MathUtils.lerp(2.6, 0.8, burst);

        // Reveal crisp OdinEye logo directly in center aperture with zero React re-render hitch
        if (logoWrapRef.current) {
          const revealEase = easeOutCubic(Math.min(1, p / 0.68));
          const scale = 0.62 + 0.38 * revealEase;
          logoWrapRef.current.style.opacity = String(revealEase);
          logoWrapRef.current.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
        }

        if (flashGlowRef.current) {
          const flash = Math.sin(Math.min(1, p / 0.55) * Math.PI);
          flashGlowRef.current.style.opacity = String(flash * 0.55);
          flashGlowRef.current.style.transform = `scale(${(0.75 + burst * 0.65).toFixed(3)})`;
        }
      }
    }

    function tick() {
      if (disposed || dismissedRef.current) return;
      const elapsed = (performance.now() - startTime) / 1000;
      updateFrame(elapsed);
      renderer.render(scene, camera);

      if (elapsed >= T_HOLD_END && !exitTriggered) {
        exitTriggered = true;
        triggerExit();
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    // Responsive Resize Observer
    const onResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [triggerExit]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to OdinEye"
      onClick={triggerExit}
      className={`fixed inset-0 z-[100] overflow-hidden select-none cursor-pointer bg-[#DFE2E7] transition-opacity duration-[480ms] ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Dedicated empty Three.js WebGL canvas mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Crisp soft radial aperture flash right as glass segments disperse */}
      <div
        ref={flashGlowRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30rem] h-[30rem] max-w-[90vw] max-h-[90vw] rounded-full opacity-0"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(97,245,244,0.40) 38%, rgba(216,216,59,0.20) 66%, rgba(255,255,255,0) 80%)',
        }}
      />

      {/* Centered Unobstructed OdinEye Logo Reveal */}
      <div
        ref={logoWrapRef}
        className="pointer-events-none absolute top-1/2 left-1/2 z-10 flex flex-col items-center justify-center text-center px-6"
        style={{
          opacity: 0,
          transform: 'translate(-50%, -50%) scale(0.62)',
          willChange: 'transform, opacity',
        }}
      >
        <div
          className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full p-1.5 bg-white shadow-2xl"
          style={{
            boxShadow:
              '0 18px 46px rgba(0, 62, 62, 0.22), 0 0 0 1px rgba(255, 255, 255, 0.9), 0 0 38px rgba(59, 216, 216, 0.45)',
          }}
        >
          <img
            src="/assets/aistudio/image_03657006.png"
            alt="OdinEye logo"
            className="w-full h-full rounded-full object-cover"
          />
        </div>

        <h1 className="mt-5 font-headline text-5xl sm:text-6xl font-medium tracking-tight text-[#1B1C18] leading-none">
          OdinEye
        </h1>
        <p className="mt-2 font-label text-label-sm uppercase tracking-[0.26em] text-[#484835]">
          See Beyond Sight.
        </p>
      </div>

      {/* Subtle Corner Skip Button (solid surface, zero backdrop-blur over WebGL) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerExit();
        }}
        className="absolute bottom-5 right-5 sm:bottom-7 sm:right-7 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/92 border border-[#CBD2DC] text-[#3B4252] hover:text-[#1B1C18] hover:border-[#626200] transition-colors font-label text-label-sm cursor-pointer shadow-sm"
      >
        <span>Skip</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
