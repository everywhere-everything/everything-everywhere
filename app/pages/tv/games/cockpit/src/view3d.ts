// The cockpit in 3D with Three.js: space, the rings and the asteroids through the window, and in front of it a fixed
// cockpit (the window frame, the nose and the dashboard as a console). The 2D canvas still draws the dashboard and
// what is painted over the window (the cross, the sparks, a crash); it is hidden and used as a texture.
// Objects in space sit where the 2D projection put them: a world x, y and depth z land at 1 + 5z in front of the
// camera, scaled so that a ring or rock covers the same part of the window as in 2D.
import * as THREE from 'three';
import { WIDTH, HEIGHT, RING_RADIUS, ASTEROID_RADIUS, RING_SPEED, DT, unrest } from './world.ts';
import type { World } from './world.ts';
import { noise } from '#shared/ink.ts';

const VIEW = { height: 440, unitX: 520, unitY: 185 };
const FOV = 60;
const FOCAL = VIEW.height / 2 / Math.tan((FOV / 2) * (Math.PI / 180));
const KX = VIEW.unitX / FOCAL;
const KY = VIEW.unitY / FOCAL;
const depth = (z: number) => 1 + z * 5;
const GOLD = 0xf2c53d;
const PAPER = '#f7f2e7';
const BRICK = '#be3e32';
const CONSOLE = '#2b313d';
const FRAME = '#3d4656';
const DUST = 120;
// The cockpit's own camera, and how far away its dashboard's top edge, the nose and the window's glass are (the frame is at 1).
const SEAT_FOV = 40;
const DASH_DEPTH = 1.12;
const NOSE_DEPTH = 1.35;
const GLASS_DEPTH = 1.06;

// Where a point of the 1280 by 720 screen is, `distance` in front of the cockpit's camera.
function seen(x: number, y: number, distance: number): THREE.Vector3 {
  const half = Math.tan((SEAT_FOV / 2) * (Math.PI / 180)) * distance;
  return new THREE.Vector3((x / WIDTH - 0.5) * 2 * half * (WIDTH / HEIGHT), (0.5 - y / HEIGHT) * 2 * half, -distance);
}

// An ellipse in the plane facing the camera, for the ring's tube to follow.
class Ellipse extends THREE.Curve<THREE.Vector3> {
  constructor(private rx: number, private ry: number) { super(); }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * Math.PI * 2;
    return target.set(Math.cos(a) * this.rx, Math.sin(a) * this.ry, 0);
  }
}

type Thing = { group: THREE.Group; materials: THREE.Material[]; geometry?: THREE.BufferGeometry; spin?: THREE.Object3D; lights?: THREE.Mesh[] };

export class View3d {
  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private space = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, WIDTH / VIEW.height, 0.05, 400);
  private cockpit = new THREE.Scene();
  private seat = new THREE.PerspectiveCamera(SEAT_FOV, WIDTH / HEIGHT, 0.1, 10);
  private painted: THREE.CanvasTexture;
  private ringLight = new THREE.PointLight(GOLD, 0, 3, 1.5);
  private warningLight = new THREE.PointLight(0xff3b2f, 0, 3, 1.5);
  private rings = new Map<number, Thing>();
  private rocks = new Map<number, Thing>();
  private dust!: THREE.Points;
  private sky = '';
  private size = '';
  private rx = RING_RADIUS * KX;
  private ry = RING_RADIUS * KY * 1.6;
  private ringGeometry = new THREE.TubeGeometry(new Ellipse(this.rx, this.ry), 96, 0.03, 12, true);
  private glowGeometry = new THREE.TubeGeometry(new Ellipse(this.rx, this.ry), 96, 0.075, 8, true);
  private bulbGeometry = new THREE.SphereGeometry(0.012, 8, 6);

  // Throws when the browser cannot draw WebGL; the game then stays in 2D.
  constructor(private stage: HTMLElement, source: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(devicePixelRatio);
    this.renderer.autoClear = false;
    this.canvas = this.renderer.domElement;
    this.canvas.style.position = 'absolute';
    // The 2D canvas stays on top, unseen, so it keeps the keyboard focus and its label.
    source.style.position = 'relative';
    source.style.opacity = '0';
    stage.prepend(this.canvas);
    this.camera.setViewOffset(WIDTH, VIEW.height, 0, 0, WIDTH, HEIGHT);

    this.painted = new THREE.CanvasTexture(source);
    this.painted.colorSpace = THREE.SRGBColorSpace;
    this.painted.generateMipmaps = false;
    this.painted.minFilter = THREE.LinearFilter;
    this.painted.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.buildSpace();
    this.buildCockpit();
  }

  draw(world: World, sky: string): void {
    this.fit();
    if (sky !== this.sky) {
      this.sky = sky;
      this.space.background = new THREE.Color(sky);
    }
    // The craft's lean and an open fault's shaking, as the 2D view had them.
    const m = unrest(world);
    const roll = world.craft.vx * 0.12 + Math.sin(world.tick / 9) * 0.035 * m;
    const shakeX = (noise(world.tick) - 0.5) * 10 * m / FOCAL;
    const shakeY = (noise(world.tick + 0.5) - 0.5) * 8 * m / FOCAL;
    this.camera.position.set(world.craft.x * KX + shakeX, -world.craft.y * KY - shakeY, 0);
    this.camera.rotation.set(-world.craft.vy * 0.04, -world.craft.vx * 0.05, -roll);

    this.sync(this.rings, world.rings, () => this.ring(), (thing, ring) => {
      thing.group.position.set(ring.x * KX, -ring.y * KY, -depth(ring.z));
      fade(thing, ring.z);
      const blink = Math.floor(world.tick / 20) % 2;
      thing.lights!.forEach((bulb, i) => (bulb.visible = i % 2 === blink));
    });
    this.sync(this.rocks, world.asteroids, rock => this.rock(rock.id), (thing, rock) => {
      thing.group.position.set(rock.x * KX, -rock.y * KY, -depth(rock.z));
      thing.spin!.rotation.set(world.tick * 0.011 + rock.id, world.tick * 0.007, 0);
      fade(thing, rock.z);
    });

    const positions = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    const travelled = world.tick * DT * RING_SPEED;
    for (let i = 0; i < DUST; i++) {
      const z = (noise(i + 0.4) - travelled) % 1;
      positions.setXYZ(i, (noise(i + 0.1) - 0.5) * 8, (noise(i + 0.2) - 0.5) * 3, -depth(z < 0 ? z + 1 : z) * 1.4);
    }
    positions.needsUpdate = true;

    // A ring about to be flown through lights the cockpit gold; warnings flash it red.
    const nearest = Math.min(1, ...world.rings.map(ring => ring.z));
    this.ringLight.intensity = Math.max(0, 1 - nearest / 0.35) * 0.5;
    this.warningLight.intensity = m > 0 && Math.floor(world.tick / 30) % 2 === 0 ? 0.05 * m : 0;
    this.painted.needsUpdate = true;

    this.renderer.clear();
    this.renderer.render(this.space, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.cockpit, this.seat);
  }

  private buildSpace() {
    this.space.add(new THREE.HemisphereLight(0xfff4dc, 0x3a4a6a, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-3, 4, 2);
    this.space.add(sun);

    // Far stars on a wide wall, and dust close by that streams past at the rings' speed.
    const stars = new Float32Array(400 * 3);
    for (let i = 0; i < 400; i++) stars.set([(noise(i + 1.1) - 0.5) * 400, (noise(i + 2.2) - 0.5) * 160, -150 - noise(i + 3.3) * 50], i * 3);
    const starGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(stars, 3));
    this.space.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xfffae1, size: 1.5, sizeAttenuation: false })));
    const dust = new Float32Array(DUST * 3);
    this.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)),
      new THREE.PointsMaterial({ color: 0xfffae1, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.55 }));
    this.space.add(this.dust);

    // A big green planet below and a ringed one far off in the corner.
    const planet = new THREE.Mesh(new THREE.SphereGeometry(60, 64, 32), new THREE.MeshStandardMaterial({ color: 0x5f9b8a, roughness: 0.9 }));
    planet.position.set(0, -63.8, -30);
    this.space.add(planet);
    const far = new THREE.Group();
    far.add(new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16), new THREE.MeshStandardMaterial({ color: 0xe8a35a, roughness: 0.8 })));
    const band = new THREE.Mesh(new THREE.RingGeometry(12, 16, 64), new THREE.MeshStandardMaterial({ color: 0xc97a3c, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
    band.rotation.x = Math.PI * 0.42;
    far.add(band);
    far.rotation.z = 0.25;
    far.position.set(70, 26, -120);
    this.space.add(far);
  }

  // The cockpit does not move with the craft. Its parts are placed by where they land on the 1280 by 720 screen.
  private buildCockpit() {
    this.cockpit.add(new THREE.HemisphereLight(0xfff4dc, 0x1d1a24, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-3, 4, 2);
    this.cockpit.add(sun);
    this.ringLight.position.copy(seen(WIDTH / 2, 300, 0.7));
    this.warningLight.position.copy(seen(WIDTH / 2, 360, 0.6));
    this.cockpit.add(this.ringLight, this.warningLight);

    // The console's sides, far enough back to show only beside the tilted dashboard.
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshStandardMaterial({ color: CONSOLE, roughness: 0.9 }));
    const wallTop = seen(WIDTH / 2, VIEW.height, 1.4);
    wall.position.set(0, wallTop.y - 0.5, wallTop.z);
    this.cockpit.add(wall);

    // The dashboard, leaning away towards the window; its bottom edge fills the screen's width.
    const near = seen(0, HEIGHT, 1), far = seen(0, VIEW.height, DASH_DEPTH);
    const dashboard = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute([near.x, near.y, near.z, -near.x, near.y, near.z, -near.x, far.y, far.z, near.x, far.y, far.z], 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1 - VIEW.height / HEIGHT, 0, 1 - VIEW.height / HEIGHT], 2))
      .setIndex([0, 1, 2, 0, 2, 3]);
    dashboard.computeVertexNormals();
    this.cockpit.add(new THREE.Mesh(dashboard, new THREE.MeshStandardMaterial({
      map: this.painted, emissiveMap: this.painted, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.85,
    })));

    // The nose, out beyond the window: a dome facing the seat, red with a white stripe round it like the 2D one.
    const nose = new THREE.Group();
    const bands: [number, string][] = [[0, BRICK], [Math.asin(0.4), PAPER], [Math.asin(0.58), BRICK], [Math.PI / 2, '']];
    for (let i = 0; i < 3; i++) {
      const [from, colour] = bands[i];
      const band = new THREE.SphereGeometry(1, 64, 12, Math.PI, Math.PI, from, bands[i + 1][0] - from).rotateX(Math.PI / 2);
      nose.add(new THREE.Mesh(band, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45, metalness: 0.1 })));
    }
    const base = seen(WIDTH / 2, VIEW.height, NOSE_DEPTH);
    const unit = seen(WIDTH / 2 + 1, VIEW.height - 1, NOSE_DEPTH);
    nose.position.copy(base);
    nose.scale.set((unit.x - base.x) * 120, (unit.y - base.y) * 88, NOSE_DEPTH - DASH_DEPTH - 0.03);
    this.cockpit.add(nose);

    // The window frame: a rounded opening with bevelled edges that catch the light.
    const px = (x: number, y: number) => { const p = seen(x, y, 1); return [p.x, p.y] as const; };
    const outline = new THREE.Shape();
    outline.moveTo(...px(-80, -80)); outline.lineTo(...px(WIDTH + 80, -80)); outline.lineTo(...px(WIDTH + 80, VIEW.height - 2)); outline.lineTo(...px(-80, VIEW.height - 2));
    const hole = new THREE.Path();
    const [l, r, t, b, k] = [24, WIDTH - 24, 22, VIEW.height - 16, 44];
    hole.moveTo(...px(l + k, t)); hole.lineTo(...px(r - k, t)); hole.quadraticCurveTo(...px(r, t), ...px(r, t + k));
    hole.lineTo(...px(r, b - k)); hole.quadraticCurveTo(...px(r, b), ...px(r - k, b));
    hole.lineTo(...px(l + k, b)); hole.quadraticCurveTo(...px(l, b), ...px(l, b - k));
    hole.lineTo(...px(l, t + k)); hole.quadraticCurveTo(...px(l, t), ...px(l + k, t));
    outline.holes.push(hole);
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(outline, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.006, bevelSegments: 4, curveSegments: 12 }),
      new THREE.MeshStandardMaterial({ color: FRAME, metalness: 0.5, roughness: 0.35 }));
    frame.position.z = -1.04;
    this.cockpit.add(frame);

    // What the 2D canvas paints over the window (the cross, the sparks and a crash), between the frame and the nose.
    const top = seen(0, 0, GLASS_DEPTH), bottom = seen(WIDTH, VIEW.height, GLASS_DEPTH);
    const glass = new THREE.PlaneGeometry(bottom.x - top.x, top.y - bottom.y);
    const uv = glass.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (1 - uv.getY(i)) * (VIEW.height / HEIGHT));
    const overlay = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ map: this.painted, transparent: true, depthWrite: false }));
    overlay.position.set(0, (top.y + bottom.y) / 2, -GLASS_DEPTH);
    this.cockpit.add(overlay);
  }

  // Covers the 2D canvas, which is contained in the stage at 1280 by 720.
  private fit() {
    const width = this.stage.clientWidth, height = this.stage.clientHeight;
    const key = `${width}x${height}`;
    if (key === this.size) return;
    this.size = key;
    const scale = Math.min(width / WIDTH, height / HEIGHT);
    this.renderer.setSize(WIDTH * scale, HEIGHT * scale);
    this.canvas.style.left = `${(width - WIDTH * scale) / 2}px`;
    this.canvas.style.top = `${(height - HEIGHT * scale) / 2}px`;
  }

  private sync<T extends { id: number }>(things: Map<number, Thing>, items: T[], make: (item: T) => Thing, place: (thing: Thing, item: T) => void) {
    const seen = new Set<number>();
    for (const item of items) {
      seen.add(item.id);
      let thing = things.get(item.id);
      if (!thing) { thing = make(item); things.set(item.id, thing); this.space.add(thing.group); }
      place(thing, item);
    }
    for (const [id, thing] of things) {
      if (seen.has(id)) continue;
      this.space.remove(thing.group);
      thing.materials.forEach(material => material.dispose());
      thing.geometry?.dispose();
      things.delete(id);
    }
  }

  // A glowing golden gate with white lights round it.
  private ring(): Thing {
    const gold = new THREE.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.35, transparent: true });
    const glow = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    const bulb = new THREE.MeshBasicMaterial({ color: PAPER, transparent: true });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(this.ringGeometry, gold), new THREE.Mesh(this.glowGeometry, glow));
    const lights = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const mesh = new THREE.Mesh(this.bulbGeometry, bulb);
      mesh.position.set(Math.cos(a) * this.rx, Math.sin(a) * this.ry, 0.03);
      group.add(mesh);
      return mesh;
    });
    return { group, materials: [gold, glow, bulb], lights };
  }

  // A lumpy grey rock, squashed to the window's shape like the 2D one, tumbling as it comes.
  private rock(seed: number): Thing {
    const geometry = new THREE.IcosahedronGeometry(ASTEROID_RADIUS * KX * 0.95, 2);
    const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
    const point = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i);
      const bump = 0.75 + noise(seed * 13 + Math.round(point.x * 40) * 0.37 + Math.round(point.y * 40) * 0.71 + Math.round(point.z * 40) * 0.13) * 0.4;
      positions.setXYZ(i, point.x * bump, point.y * bump, point.z * bump);
    }
    geometry.computeVertexNormals();
    const stone = new THREE.MeshStandardMaterial({ color: 0x8d8a96, roughness: 1, flatShading: true, transparent: true });
    const spin = new THREE.Mesh(geometry, stone);
    const group = new THREE.Group();
    group.scale.y = (VIEW.unitY * 1.6) / VIEW.unitX;
    group.add(spin);
    return { group, materials: [stone], geometry, spin };
  }
}

// Far things fade in, as they did in 2D.
function fade(thing: Thing, z: number) {
  const opacity = Math.min(1, (1 - z) * 3);
  for (const material of thing.materials) {
    const base = material.userData.opacity ?? (material.userData.opacity = material.opacity);
    material.opacity = base * opacity;
  }
}
