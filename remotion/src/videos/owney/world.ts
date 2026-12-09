// Owney the Postal Dog (1888-1897): Albany post office, mail wagon and
// Railway Mail Service train, tags/harness, suitcase analogy, Tacoma
// steamship + around-the-world, Smithsonian museum, 2011 stamp.
// update(id,f,camera) poses all (pure). Bridge look values unchanged:
// day az75/el48, golden az6/el7 (lights.ts presets, no per-shot override).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

type Dog = { g: THREE.Group; legs: THREE.Group[]; tail: THREE.Group; head: THREE.Group };
export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private townSet = new THREE.Group(); private museumSet = new THREE.Group();
  private train = new THREE.Group(); private wagon = new THREE.Group();
  private bags = new THREE.Group(); private ship = new THREE.Group();
  private globe = new THREE.Group(); private suitcase = new THREE.Group();
  private stamp = new THREE.Group(); private landmarks = new THREE.Group();
  private hero: any = null; private hero2: any = null;
  private wheels: THREE.Mesh[] = []; private confetti: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const snowM = M("snow", "#eef3fa"), snowShade = M("snowShade", "#d7e4f2"), trailM = M("trail", "#c9d9ec");
    const iceM = M("seaIce", "#bcd9ea"), iceDeep = M("iceDeep", "#7fb2d4"), crackM = M("crack", "#2e5a7d");
    const pineM = M("pine", "#2e5a44"), pine2 = M("pine2", "#38684e"), trunkM = M("trunk", "#5a4230");
    const bronze = M("bronze", "#6b5636"), bronzeD = M("bronzeD", "#54432a");
    const grassM = M("parkGrass", "#6a9a4e"), pathM = M("parkPath", "#d8c9a8");
    const glowWin = new THREE.MeshBasicMaterial({ color: "#ffd98a" });
    const gold = M("goldTag", "#e8b93a"), silver = M("silverTag", "#d8dde2");
    const sackM = M("mailSack", "#c9b18a"), sackD = M("mailSackD", "#a8906a");
    const navy = M("mailNavy", "#2c4a7c"), locoM = M("locoGreen", "#2e5a44");
    const oceanM = M("ocean", "#3e7fb8"), globeM = M("globeBlue", "#4a90c9"), landM = M("globeLand", "#6a9a4e");

    // ---------- dog builder (facing +x, origin at paws) ----------
    const makeDog = (furCol: string, creamCol: string, harnessCol: string, greyMuzzle = false) => {
      const G = new THREE.Group();
      const fur = M("fur" + furCol, furCol), cr = M("furC" + creamCol, creamCol);
      const dark = M("furD" + furCol, "#2e2a26"), pink = M("dogPink", "#d98a96");
      const legs: THREE.Group[] = [];
      G.add(sph(fur, 0.52, -0.1, 0.72, 0, 1.5, 0.92, 0.92)); // body
      G.add(sph(cr, 0.42, 0.34, 0.58, 0.1, 1.0, 0.85, 0.85)); // cream chest
      G.add(sph(fur, 0.4, -0.72, 0.78, 0, 1.0, 0.9, 0.95)); // rump
      const saddle = sph(dark, 0.5, -0.18, 0.86, 0, 1.35, 0.72, 0.9); G.add(saddle); // dark saddle marking
      for (const [lx, lz] of [[0.48, 0.28], [0.48, -0.28], [-0.62, 0.3], [-0.62, -0.3]] as const) {
        const leg = new THREE.Group(); leg.position.set(lx, 0.62, lz);
        leg.add(cyl(fur, 0.11, 0.13, 0.58, 0, -0.28, 0, 10));
        leg.add(sph(cr, 0.14, 0.07, -0.56, 0, 1.3, 0.55, 1)); // paw
        G.add(leg); legs.push(leg);
      }
      const head = new THREE.Group(); head.position.set(0.72, 1.08, 0);
      head.add(sph(fur, 0.44, 0, 0, 0, 1, 0.95, 0.94));
      head.add(sph(cr, 0.3, 0.22, -0.16, 0, 1.05, 0.75, 0.9)); // muzzle base
      const muzzle = mesh(new THREE.ConeGeometry(0.24, 0.46, 12), greyMuzzle ? M("greyMuzzle", "#b8b4ac") : cr, 0.48, -0.14, 0);
      muzzle.rotation.z = -Math.PI / 2 + 0.1; head.add(muzzle);
      head.add(sph(black, 0.1, 0.72, -0.1, 0, 0.8, 0.75, 1)); // nose
      for (const ez of [-0.17, 0.17]) head.add(sph(black, 0.065, 0.38, 0.12, ez, 0.6, 1.2, 1)); // eyes
      for (const ez of [-0.3, 0.3]) { // floppy terrier ears
        const ear = sph(dark, 0.2, -0.12, 0.18, ez, 0.75, 1.25, 0.45);
        ear.rotation.x = ez > 0 ? 0.35 : -0.35; head.add(ear);
      }
      head.add(sph(cr, 0.26, -0.08, 0.36, 0, 0.9, 0.4, 0.8)); // scruffy cream topknot
      G.add(head);
      const tail = new THREE.Group(); tail.position.set(-0.92, 0.88, 0);
      tail.add(cableBetween(fur, V(0, 0, 0), V(-0.34, 0.42, 0), 0.09));
      tail.add(sph(cr, 0.11, -0.36, 0.46, 0));
      G.add(tail);
      // red collar + harness straps, jingling tags and medals
      const band = mesh(new THREE.TorusGeometry(0.44, 0.08, 9, 20), M("harness" + harnessCol, harnessCol), 0.48, 0.82, 0);
      band.rotation.y = Math.PI / 2; band.scale.set(1, 1, 0.95); G.add(band);
      const chest = mesh(new THREE.TorusGeometry(0.5, 0.06, 9, 20), M("harnessC" + harnessCol, harnessCol), 0.05, 0.72, 0);
      chest.rotation.y = Math.PI / 2; G.add(chest);
      G.add(bx(M("harnessB" + harnessCol, harnessCol), -0.55, 1.1, -0.09, 0.5, 1.22, 0.09));
      for (let i = 0; i < 14; i++) { // tags/medals on collar + chest, faces toward +z
        const a = -1.15 + (i % 7) * 0.38, onCollar = i < 7;
        const disc = cyl(i % 3 ? gold : silver, 0.16, 0.16, 0.04,
          (onCollar ? 0.52 : 0.1) + Math.sin(a) * 0.3,
          (onCollar ? 0.62 : 0.42) - Math.abs(Math.sin(a)) * 0.12,
          0.48 + Math.cos(a) * 0.1, 14);
        disc.rotation.x = Math.PI / 2; G.add(disc);
      }
      for (let i = 0; i < 6; i++) { // medal row along the harness side strap
        const disc = cyl(i % 2 ? gold : silver, 0.14, 0.14, 0.04, -0.45 + i * 0.19, 0.98, 0.5, 14);
        disc.rotation.x = Math.PI / 2; G.add(disc);
      }
      G.traverse((o) => { o.frustumCulled = false; });
      return { g: G, legs, tail, head };
    };


    // Owney: scruffy tan-and-cream terrier mix, red collar/harness + tags
    this.hero = makeDog("#b58a5a", "#f2e6d2", "#c0353a"); this.hero.g.scale.setScalar(0.98); R.add(this.hero.g);
    this.hero2 = makeDog("#b58a5a", "#f2e6d2", "#c0353a"); this.hero2.g.scale.setScalar(1.5); R.add(this.hero2.g);

    const mailbag = (x: number, y: number, z: number, sc = 1, yaw = 0) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(sc); g.rotation.y = yaw;
      g.add(sph(sackM, 0.66, 0, 0.46, 0, 1.18, 0.78, 0.92));
      g.add(cyl(sackD, 0.16, 0.3, 0.34, 0, 0.98, 0, 10));
      const tie = mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 16), red, 0, 0.88, 0);
      tie.rotation.x = Math.PI / 2; g.add(tie);
      g.add(bx(red, -0.5, 0.42, 0.52, 0.5, 0.62, 0.6)); // red mail stripe, no text
      g.add(bx(cream, -0.3, 0.68, 0.54, 0.3, 0.92, 0.6)); // blank label
      g.traverse((o) => { o.frustumCulled = false; });
      return g;
    };
    // pile of mailbags (Owney's bed / guard post)
    for (const [x, y, z, sc, yaw] of [[-1.5,0,0,1.15,0.3],[0,0,0.3,1.3,-0.2],[1.5,0,0,1.1,-0.4],[-0.8,0.95,-0.2,1.05,0.7],[0.8,0.9,-0.25,1.0,0.1],[0,1.75,0,0.95,-0.3]] as const)
      this.bags.add(mailbag(x, y, z, sc, yaw));
    R.add(this.bags);

    // ---------- town / Albany post office set ----------
    {
      const G = this.townSet;
      const ground = mesh(new THREE.PlaneGeometry(360, 200), M("townGround", "#8aa86a"), 0, -0.02, -40);
      ground.rotation.x = -Math.PI / 2; ground.castShadow = false; G.add(ground);
      G.add(bx(M("street", "#9a8f7d"), -60, 0, 2.4, 60, 0.07, 4.8)); // street / platform
      G.add(bx(M("platform", "#c9bda6"), -60, 0, -3.4, 60, 0.32, 2.4));
      // rails + sleepers
      for (const rz of [-1.55, -0.55]) G.add(bx(steelD, -60, 0.38, rz - 0.07, 60, 0.5, rz + 0.07));
      for (let i = 0; i < 44; i++) G.add(bx(wood, -32 + i * 1.5, 0.3, -1.95, -31.55 + i * 1.5, 0.42, -0.15));
      // post office (centre back): brick, columns, pediment, steps, flag
      const PO = new THREE.Group(); PO.position.set(0, 0, -13);
      PO.add(bx(M("poBrick", "#a85a44"), -7, 0, -2.5, 7, 6.4, 2.5));
      PO.add(bx(cream, -7.5, 6.4, -2.9, 7.5, 7.1, 2.9));
      const ped = mesh(new THREE.ConeGeometry(6.4, 2.2, 4), M("poRoof", "#6b4a3a"), 0, 8.2, 0);
      ped.rotation.y = Math.PI / 4; ped.scale.set(1.25, 1, 0.55); PO.add(ped);
      for (const cx of [-5.4, -2.7, 0, 2.7, 5.4]) PO.add(cyl(white, 0.34, 0.4, 5.6, cx, 3.1, 3.1, 12));
      PO.add(bx(stone, -6.4, 0, 2.5, 6.4, 0.35, 4.6)); // steps
      PO.add(bx(wood, -1.1, 0.35, 2.5, 1.1, 3.6, 2.72)); // door
      for (const wx of [-4.6, 4.6]) { const win = bx(glassSolid, wx - 0.95, 2.4, 2.5, wx + 0.95, 4.9, 2.66); win.castShadow = false; PO.add(win); }
      PO.add(bx(navy, -2.6, 5.35, 2.52, 2.6, 6.15, 2.7)); // blank blue sign board, no text
      const pole = cyl(steelD, 0.06, 0.08, 5.2, 6.2, 9.2, 0, 8); PO.add(pole);
      for (let i = 0; i < 5; i++) PO.add(bx(i % 2 ? white : red, 6.28, 11.0 - i * 0.26, -0.03, 8.3, 11.24 - i * 0.26, 0.03));
      PO.add(bx(navy, 6.28, 10.2, -0.04, 7.15, 11.24, 0.04));
      G.add(PO);
      // neighbouring houses + trees + lamps
      const houseCols = ["#c9a06a", "#a8b8c4", "#c48a7a", "#9ab88a", "#d8c49a", "#b89ac4"];
      for (let i = 0; i < 6; i++) {
        const x = i < 3 ? -24 + i * 8.5 : 8.5 + (i - 3) * 8.5, h = 4.6 + (i % 3) * 1.1;
        const hg = new THREE.Group(); hg.position.set(x, 0, -15 - (i % 2) * 2);
        hg.add(bx(M("house" + i, houseCols[i]), -3.1, 0, -2.4, 3.1, h, 2.4));
        const rf = mesh(new THREE.ConeGeometry(4.6, 2.5, 4), M("hroof" + (i % 2), i % 2 ? "#6b4a3a" : "#8c3b2e"), 0, h + 1.25, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.9); hg.add(rf);
        hg.add(bx(wood, -0.6, 0, 2.4, 0.6, 2.6, 2.56));
        for (const wx of [-1.9, 1.9]) hg.add(bx(glassSolid, wx - 0.55, h * 0.48, 2.4, wx + 0.55, h * 0.48 + 1.25, 2.54));
        G.add(hg);
      }
      const leafTree = (x: number, z: number, h: number, col: string) => {
        const p = new THREE.Group(); p.position.set(x, 0, z);
        p.add(cyl(trunkM, 0.2, 0.32, h * 0.45, 0, h * 0.22, 0, 9));
        p.add(sph(M("leaf" + col, col), h * 0.34, 0, h * 0.78, 0, 1, 0.92, 1));
        p.add(sph(M("leafB" + col, col), h * 0.25, h * 0.24, h * 0.62, 0.3, 1, 0.9, 1));
        G.add(p);
      };
      const leafCols = ["#4a7d3a", "#5d8c42", "#3e6d34", "#6a9a4e"];
      for (let i = 0; i < 10; i++) leafTree(-32 + i * 7 + ((i * 29) % 10) / 7, -9.5 - ((i * 37) % 8), 5.5 + (i % 4) * 1.2, leafCols[i % 4]);
      leafTree(-13.5, 6.5, 8, leafCols[1]); leafTree(13.5, 7, 9, leafCols[0]);
      for (const lx of [-8.5, 8.5]) {
        const lamp = new THREE.Group(); lamp.position.set(lx, 0, 3.4);
        lamp.add(cyl(steelD, 0.09, 0.13, 4.4, 0, 2.2, 0, 9));
        const bulb = sph(glowWin, 0.4, 0, 4.65, 0); bulb.castShadow = false; lamp.add(bulb);
        lamp.add(mesh(new THREE.ConeGeometry(0.6, 0.55, 12), steelD, 0, 5.15, 0));
        G.add(lamp);
      }
      // red post box
      const pb = new THREE.Group(); pb.position.set(6.4, 0, 3.6);
      pb.add(cyl(red, 0.55, 0.6, 1.9, 0, 0.95, 0, 14));
      pb.add(sph(red, 0.57, 0, 1.9, 0, 1, 0.55, 1));
      pb.add(bx(black, -0.34, 1.45, 0.52, 0.34, 1.62, 0.6));
      G.add(pb);
      for (const [fx, fz] of [[-9.6, 5.2], [9.8, 5.4]] as const) {
        const crate = new THREE.Group(); crate.position.set(fx, 0, fz);
        crate.add(bx(planks, -0.85, 0, -0.65, 0.85, 1.15, 0.65));
        crate.add(bx(wood, -0.9, 1.15, -0.7, 0.9, 1.32, 0.7));
        G.add(crate);
      }
      R.add(G);
    }

    // ---------- mail train: locomotive + Railway Mail car ----------
    {
      const T = this.train;
      const wheel = (x: number, r: number, z = 0) => {
        const wm = cyl(black, r, r, 0.22, x, r, z, 18); wm.rotation.x = Math.PI / 2;
        T.add(wm); this.wheels.push(wm);
        const hub = cyl(red, r * 0.32, r * 0.32, 0.3, x, r, z, 12); hub.rotation.x = Math.PI / 2; T.add(hub);
      };
      // mail car (left): navy, windows, sliding door open with bags inside
      const car = new THREE.Group(); car.position.set(-4.6, 0.45, 0);
      car.add(bx(navy, -4.4, 0.7, -1.35, 4.4, 3.9, 1.35));
      car.add(bx(M("carRoof", "#3a3f4a"), -4.6, 3.9, -1.5, 4.6, 4.35, 1.5));
      car.add(bx(cream, -4.4, 3.25, 1.35, 4.4, 3.6, 1.44)); // cream stripe, no text
      car.add(bx(black, 0.7, 0.95, 1.3, 3.1, 3.2, 1.46)); // open doorway
      car.add(bx(M("carDoor", "#243a5e"), 3.15, 0.95, 1.38, 4.35, 3.2, 1.52)); // slid door
      for (const wx of [-3.6, -2.2, -0.8]) car.add(bx(glowWin, wx - 0.5, 2.2, 1.35, wx + 0.5, 3.05, 1.46));
      car.add(mailbag(1.5, 0.85, 0.75, 0.95, 0.2)); car.add(mailbag(2.5, 0.85, 0.7, 0.85, -0.3));
      T.add(car);
      // locomotive (right): green boiler, cab, chimney, cowcatcher, lamp
      const loco = new THREE.Group(); loco.position.set(5.2, 0.45, 0);
      const boiler = cyl(locoM, 0.95, 0.95, 4.6, 0.7, 2.15, 0, 18); boiler.rotation.z = Math.PI / 2; loco.add(boiler);
      loco.add(sph(black, 0.95, 3.0, 2.15, 0, 0.5, 1, 1));
      loco.add(cyl(black, 0.3, 0.48, 1.25, 2.45, 3.65, 0, 14)); // chimney
      loco.add(sph(gold, 0.5, 0.9, 3.25, 0, 1, 0.8, 1)); // steam dome
      loco.add(bx(M("cab", "#7d3a2e"), -2.9, 1.0, -1.3, -1.1, 4.1, 1.3));
      loco.add(bx(black, -3.15, 4.1, -1.55, -0.85, 4.45, 1.55));
      loco.add(bx(glowWin, -2.45, 2.9, 1.3, -1.55, 3.7, 1.42));
      loco.add(bx(red, -3.1, 0.55, -1.35, 3.3, 1.05, 1.35)); // frame
      const cow = mesh(new THREE.ConeGeometry(1.5, 2.0, 4), red, 3.9, 0.75, 0);
      cow.rotation.set(0, Math.PI / 4, -Math.PI / 2.6); cow.scale.set(1, 1, 0.85); loco.add(cow);
      const lampB = sph(glowWin, 0.42, 3.55, 3.1, 0); lampB.castShadow = false; loco.add(lampB);
      loco.add(bx(black, 3.2, 2.62, -0.5, 3.85, 3.58, 0.5));
      T.add(loco);
      for (const [x, r] of [[-8.2,0.62],[-6.6,0.62],[-2.6,0.62],[-1.0,0.62],[2.6,0.85],[4.6,0.85],[7.2,0.55],[8.6,0.55]] as const) wheel(x, r, 0.95);
      T.traverse((o) => { o.frustumCulled = false; });
      R.add(T);
    }

    // ---------- horse mail wagon ----------
    {
      const W = this.wagon;
      W.add(bx(navy, -2.3, 1.15, -1.15, 1.1, 3.0, 1.15));
      W.add(bx(cream, -2.3, 2.55, 1.15, 1.1, 2.85, 1.24));
      W.add(bx(M("wagonRoof", "#3a3f4a"), -2.5, 3.0, -1.3, 1.3, 3.35, 1.3));
      W.add(mailbag(-1.4, 2.95, 0, 0.8, 0.3)); W.add(mailbag(-0.2, 2.95, 0.2, 0.75, -0.2));
      for (const [x, r] of [[-1.8, 0.85], [0.7, 0.62]] as const) {
        const wm = mesh(new THREE.TorusGeometry(r, 0.09, 9, 22), wood, x, r, 1.18); W.add(wm);
        for (let sp = 0; sp < 4; sp++) { const spoke = bx(wood, x - r, r - 0.05, 1.14, x + r, r + 0.05, 1.22); spoke.rotation.z = sp * Math.PI / 4; spoke.position.set(x, r, 1.18); W.add(spoke); }
      }
      // horse (simple, facing +x)
      const H = new THREE.Group(); H.position.set(3.4, 0, 0);
      const horseM = M("horse", "#7d5a3e"), maneM = M("mane", "#3a2a1c");
      H.add(sph(horseM, 0.72, 0, 1.75, 0, 1.65, 0.95, 0.85));
      const neck = cyl(horseM, 0.34, 0.48, 1.35, 1.25, 2.35, 0, 12); neck.rotation.z = -0.7; H.add(neck);
      H.add(sph(horseM, 0.42, 1.95, 2.95, 0, 1.45, 0.8, 0.75));
      H.add(sph(maneM, 0.16, 2.55, 2.8, 0));
      for (const ez of [-0.2, 0.2]) { const ear = mesh(new THREE.ConeGeometry(0.11, 0.34, 8), horseM, 1.62, 3.42, ez); H.add(ear); }
      H.add(bx(maneM, 0.75, 2.35, -0.09, 1.55, 3.25, 0.09));
      for (const [lx, lz] of [[0.85,0.34],[0.85,-0.34],[-0.9,0.36],[-0.9,-0.36]] as const) {
        H.add(cyl(horseM, 0.15, 0.12, 1.45, lx, 0.72, lz, 10));
        H.add(bx(black, lx - 0.14, 0, lz - 0.14, lx + 0.2, 0.18, lz + 0.14));
      }
      const tailH = cyl(maneM, 0.09, 0.2, 1.25, -1.35, 1.7, 0, 9); tailH.rotation.z = 0.35; H.add(tailH);
      H.add(bx(red, -0.25, 2.28, -0.62, 0.55, 2.48, 0.62)); // harness pad
      W.add(H);
      W.add(cableBetween(wood, V(1.1, 1.5, 0.75), V(2.7, 1.85, 0.55), 0.06));
      W.add(cableBetween(wood, V(1.1, 1.5, -0.75), V(2.7, 1.85, -0.55), 0.06));
      W.traverse((o) => { o.frustumCulled = false; });
      R.add(W);
    }

    // ---------- steamship + globe (around the world) ----------
    {
      const S = this.ship;
      const sea = mesh(new THREE.PlaneGeometry(360, 160), oceanM, 0, -0.05, -30);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; S.add(sea);
      for (let i = 0; i < 16; i++) { const wv = sph(M("wave", "#7fb8d9"), 1.4 + (i % 4) * 0.4, -30 + i * 4.2, -0.35, 5 + (i % 3) * 2.4, 1.8, 0.3, 0.8); wv.castShadow = false; S.add(wv); }
      const hull = bx(M("hull", "#2e3440"), -7.5, 0.4, -1.7, 6.5, 2.3, 1.7); S.add(hull);
      const bow = mesh(new THREE.ConeGeometry(1.75, 3.4, 4), M("hullB", "#2e3440"), 8.1, 1.35, 0);
      bow.rotation.set(0, Math.PI / 4, -Math.PI / 2); bow.scale.set(1, 1, 0.95); S.add(bow);
      S.add(bx(red, -7.5, 0.25, -1.72, 6.5, 0.75, 1.72));
      S.add(bx(white, -6.2, 2.3, -1.45, 4.6, 3.9, 1.45));
      S.add(bx(cream, -6.5, 3.9, -1.6, 4.9, 4.2, 1.6));
      for (let i = 0; i < 7; i++) S.add(sph(glowWin, 0.3, -5.2 + i * 1.55, 3.15, 1.48, 1, 1, 0.4));
      for (const fx of [-3.4, -0.6]) {
        S.add(cyl(black, 0.62, 0.72, 3.4, fx, 5.8, 0, 16));
        S.add(cyl(red, 0.66, 0.66, 0.7, fx, 7.2, 0, 16));
      }
      for (const mx of [3.6, -5.6]) {
        S.add(cyl(wood, 0.09, 0.13, 6.4, mx, 6.6, 0, 9));
        S.add(bx(white, mx - 1.15, 7.6, -0.05, mx + 1.15, 9.3, 0.05));
      }
      S.add(mailbag(1.8, 4.2, 0.4, 0.9, 0.2)); S.add(mailbag(3.0, 4.2, -0.3, 0.8, -0.3));
      S.traverse((o) => { o.frustumCulled = false; });
      R.add(S);
      const GL = this.globe;
      GL.add(sph(globeM, 2.6, 0, 3.1, 0));
      for (const [x, y, z, sc] of [[-1.5,3.9,1.9,1.0],[0.9,4.4,1.8,0.85],[1.7,2.6,1.7,0.8],[-0.6,2.0,2.2,0.75],[0.2,3.2,2.45,0.65]] as const)
        GL.add(sph(landM, 0.85 * sc, x, y, z, 1.25, 0.8, 0.55));
      const ring = mesh(new THREE.TorusGeometry(3.15, 0.07, 9, 40), gold, 0, 3.1, 0);
      ring.rotation.set(1.15, 0.3, 0); GL.add(ring);
      GL.add(cyl(wood, 0.14, 0.2, 1.1, 0, 0.55, 0, 10));
      GL.add(cyl(wood, 0.95, 1.1, 0.28, 0, 0.14, 0, 18));
      GL.traverse((o) => { o.frustumCulled = false; });
      R.add(GL);
    }

    // ---------- giant suitcase (analogy) + landmarks (Asia / Europe) ----------
    {
      const SC = this.suitcase;
      SC.add(bx(M("caseBrown", "#8c5a34"), -2.6, 0.25, -1.05, 2.6, 2.5, 1.05));
      SC.add(bx(M("caseDark", "#6b4226"), -2.6, 1.28, -1.1, 2.6, 1.5, 1.1));
      for (const sx of [-1.7, 1.7]) SC.add(bx(red, sx - 0.22, 0.25, -1.12, sx + 0.22, 2.5, 1.12));
      const handle = mesh(new THREE.TorusGeometry(0.75, 0.11, 9, 20, Math.PI), M("caseHandle", "#4a3426"), 0, 2.5, 0);
      SC.add(handle);
      for (const [x, y, col] of [[-1.9,0.75,"#e8b93a"],[1.15,0.7,"#7fb6c9"],[0.1,1.85,"#c48a7a"]] as const)
        SC.add(bx(M("sticker" + col, col), x - 0.42, y - 0.3, 1.06, x + 0.42, y + 0.3, 1.14));
      SC.traverse((o) => { o.frustumCulled = false; });
      R.add(SC);
      const LM = this.landmarks;
      // pagoda (Asia)
      const PG = new THREE.Group(); PG.position.set(-4.3, 0, -6.2);
      for (let i = 0; i < 4; i++) {
        PG.add(bx(M("pagoda" + i, i % 2 ? "#c9a06a" : "#b5542e"), -1.5 + i * 0.28, i * 1.55, -1.5 + i * 0.28, 1.5 - i * 0.28, i * 1.55 + 1.35, 1.5 - i * 0.28));
        const rf = mesh(new THREE.ConeGeometry(2.5 - i * 0.42, 0.85, 4), M("pagRoof", "#2e5a6b"), 0, i * 1.55 + 1.75, 0);
        rf.rotation.y = Math.PI / 4; PG.add(rf);
      }
      PG.add(cyl(gold, 0.07, 0.07, 1.3, 0, 7.3, 0, 8));
      LM.add(PG);
      // iron tower (Europe)
      const ET = new THREE.Group(); ET.position.set(5.6, 0, -7.0);
      const ironM = M("ironTower", "#8c6a4a");
      for (const [lx, lz] of [[-1.7,0],[1.7,0]] as const) {
        const leg = bx(ironM, -0.28, 0, -0.28, 0.28, 7.6, 0.28);
        leg.position.set(lx * 0.55, 3.8, lz); leg.rotation.z = lx > 0 ? 0.13 : -0.13; ET.add(leg);
      }
      for (const [y, hw] of [[2.2,1.45],[4.4,1.05],[6.4,0.68]] as const) ET.add(bx(ironM, -hw, y, -0.3, hw, y + 0.32, 0.3));
      ET.add(cyl(ironM, 0.05, 0.3, 2.2, 0, 8.6, 0, 10));
      LM.add(ET);
      LM.traverse((o) => { o.frustumCulled = false; });
      R.add(LM);
    }

    // ---------- museum set + giant stamp ----------
    {
      const G = this.museumSet;
      const floor = mesh(new THREE.PlaneGeometry(360, 200), M("museumFloor", "#d8c9a8"), 0, -0.02, -40);
      floor.rotation.x = -Math.PI / 2; floor.castShadow = false; G.add(floor);
      G.add(bx(M("museumWall", "#e8dcc2"), -34, 0, -16, 34, 15, -14.5));
      for (let i = 0; i < 7; i++) G.add(cyl(white, 0.55, 0.65, 12.5, -24 + i * 8, 6.25, -13.6, 14));
      G.add(bx(cream, -34, 12.5, -16, 34, 13.6, -13.2));
      for (const wx of [-16, 0, 16]) { const win = bx(glassSolid, wx - 2.6, 5.5, -14.45, wx + 2.6, 11, -14.3); win.castShadow = false; G.add(win); }
      // pedestal + glass case for preserved Owney
      G.add(bx(stone, -2.7, 0, -2.1, 2.7, 0.6, 2.1));
      G.add(bx(M("pedestal", "#a89a82"), -2.1, 0.6, -1.6, 2.1, 2.0, 1.6));
      G.add(bx(cream, -2.4, 2.0, -1.85, 2.4, 2.3, 1.85));
      const glass = bx(new THREE.MeshPhysicalMaterial({ color: "#bfe0ea", transparent: true, opacity: 0.12, roughness: 0.1 }),
        -2.35, 2.3, -1.8, 2.35, 5.1, 1.8);
      glass.castShadow = false; G.add(glass);
      G.add(bx(gold, -2.45, 5.1, -1.9, 2.45, 5.32, 1.9));
      R.add(G);
      const ST = this.stamp;
      ST.add(bx(white, -3.4, 0, -0.18, 3.4, 7.6, 0.18));
      for (let i = 0; i < 13; i++) for (const ex of [-3.55, 3.55]) ST.add(sph(white, 0.3, ex, 0.3 + i * 0.6, 0));
      for (let i = 0; i < 11; i++) for (const ey of [-0.15, 7.75]) ST.add(sph(white, 0.3, -3.2 + i * 0.64, ey, 0));
      ST.add(bx(M("stampBlue", "#7fb6d9"), -2.95, 0.55, 0.18, 2.95, 7.05, 0.3)); // stamp field, dog stands in front
      ST.add(sph(M("stampSun", "#ffd98a"), 0.75, 2.0, 6.1, 0.32, 1, 1, 0.35));
      ST.add(bx(M("stampHill", "#6a9a4e"), -2.95, 0.55, 0.3, 2.95, 1.5, 0.38));
      ST.traverse((o) => { o.frustumCulled = false; });
      R.add(ST);
      // confetti
      const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
      for (let i = 0; i < 30; i++) {
        const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22),
          new THREE.MeshBasicMaterial({ color: buntCols[i % 4], side: THREE.DoubleSide }));
        cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK);
        this.confetti.push(cf); R.add(cf);
      }
    }

    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el); // locked presets: day 75/48, golden 6/7
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = true;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.townSet.visible = ![11, 13, 14, 15].includes(id);
    this.museumSet.visible = id === 14 || id === 13;
    this.train.visible = [1, 4, 5, 8, 10, 14, 16].includes(id);
    this.wagon.visible = id === 4;
    this.bags.visible = [1, 3, 5, 6, 7, 10, 13, 16].includes(id);
    this.ship.visible = id === 11;
    this.globe.visible = id === 11 || id === 12;
    this.suitcase.visible = id === 9;
    this.landmarks.visible = id === 12;
    this.stamp.visible = id === 15;
    this.hero.g.visible = false; this.hero2.g.visible = false;

    const runDog = (d: Dog, speed: number, amp = 0.55) => {
      d.legs.forEach((leg, i) => { leg.rotation.z = Math.sin(t * speed + (i % 2) * Math.PI + (i > 1 ? 0.7 : 0)) * amp; });
      d.tail.rotation.z = Math.sin(t * 5.2) * 0.3;
      d.head.rotation.y = Math.sin(t * 1.3) * 0.14;
      d.head.rotation.z = Math.sin(t * speed) * 0.05;
    };
    const idleDog = (d: Dog) => {
      d.legs.forEach((leg) => { leg.rotation.z *= 0.2; });
      d.tail.rotation.z = Math.sin(t * 6.0) * 0.38;
      d.head.rotation.y = Math.sin(t * 1.1) * 0.24;
    };
    const heroAt = (x: number, y: number, z: number, yaw: number, running: boolean, sc = 0.98) => {
      this.hero.g.visible = true;
      this.hero.g.position.set(x, y + (running ? Math.abs(Math.sin(t * 9)) * 0.13 : 0), z);
      this.hero.g.rotation.set(0, yaw, 0);
      this.hero.g.scale.setScalar(sc);
      if (running) runDog(this.hero, 9); else idleDog(this.hero);
    };
    const trainAt = (x: number, z = -1.05, sc = 1) => {
      this.train.position.set(x, 0, z); this.train.scale.setScalar(sc);
      this.wheels.forEach((wm) => { wm.rotation.y = t * 2.2; });
    };

    if (id === 1) { // hook: Owney rides the mailbags on the moving train, medals shining
      const run = smooth(tau / 4.2);
      trainAt(-2.2 + run * 3.4);
      this.bags.position.set(-3.4 + run * 3.4, 1.35, 0.55); this.bags.scale.setScalar(0.82);
      heroAt(-3.4 + run * 3.4, 3.35, 0.55, -0.35, false, 0.88);
    } else if (id === 2) { // Albany 1888: Owney follows his owner to the post office
      const walk = smooth((tau - 4.4) / 4.2);
      heroAt(-3.9 + walk * 3.0, 0.32, 1.7, -0.55, true, 0.82);
    } else if (id === 3) { // owner moves away; Owney stays, sleeping on the mailbags
      this.bags.position.set(-0.6, 0.32, 0.6); this.bags.scale.setScalar(1.05);
      heroAt(-0.6, 2.7, 0.6, -0.4, false, 0.82);
      this.hero.head.rotation.z = -0.32; // sleepy head down
    } else if (id === 4) { // bags to wagon, then train: Owney goes too
      const hop = smooth((tau - 12.6) / 2.4);
      this.wagon.position.set(-5.5, 0.1, 1.7); this.wagon.scale.setScalar(0.8);
      trainAt(5.6);
      heroAt(-6.0 + hop * 7.2, 2.9 + Math.sin(hop * Math.PI) * 1.0, 1.2 - hop * 0.6, -0.3, hop > 0.05 && hop < 0.95, 0.85);
    } else if (id === 5) { // clerks adopt him: mascot + good-luck charm, train rolls safely
      const run = smooth((tau - 15.6) / 4.6);
      trainAt(-1.6 + run * 2.6);
      this.bags.position.set(-2.8 + run * 2.6, 1.35, 0.55); this.bags.scale.setScalar(0.8);
      heroAt(-2.8 + run * 2.6, 3.3, 0.55, -0.35, false, 0.86);
    } else if (id === 6) { // every stop: another tag clipped to his collar
      this.bags.position.set(0, 0.32, -0.6); this.bags.scale.setScalar(0.95);
      heroAt(0.3, 0.32, 1.6, -0.45, false, 0.98);
    } else if (id === 7) { // jingling like sleigh bells: harness from the Postmaster General
      this.bags.position.set(2.8, 0.32, -0.8); this.bags.scale.setScalar(0.85);
      const shake = Math.max(0, 1 - Math.abs(tau - 24.6) * 1.4);
      heroAt(0.4 + Math.sin(t * 22) * 0.05 * shake, 0.32, 1.5, -0.45, shake > 0.25, 0.95);
    } else if (id === 8) { // luckily finds the mail; unluckily it never stays still
      const chase = smooth((tau - 29.4) / 1.7);
      trainAt(-3.4 + chase * 5.2);
      heroAt(-3.1 + chase * 5.4, 0.32 + Math.sin(chase * Math.PI) * 1.4, 1.8, -0.35, true, 0.85);
    } else if (id === 9) { // suitcase analogy: nap, wake in a new city
      this.suitcase.position.set(0, 0.32, -0.4);
      heroAt(0, 2.85, -0.4, -0.4, false, 0.88);
      this.hero.head.rotation.z = -0.3;
    } else if (id === 10) { // 140,000 miles guarding the bags
      const run = smooth((tau - 34.9) / 3.4);
      trainAt(-2.6 + run * 4.2, -1.05, 0.94);
      this.bags.position.set(-3.8 + run * 4.2, 1.3, 0.5); this.bags.scale.setScalar(0.78);
      heroAt(-3.8 + run * 4.2, 3.25, 0.5, -0.35, false, 0.85);
    } else if (id === 11) { // Tacoma 1895: around the world by steamship and train
      const sail = smooth((tau - 38.7) / 3.6);
      this.ship.position.set(-2.4 + sail * 3.6, Math.sin(t * 1.4) * 0.12, -3.2);
      this.ship.scale.setScalar(0.92);
      this.globe.position.set(6.9, 0, -0.6); this.globe.scale.setScalar(0.55);
      heroAt(-0.6 + sail * 3.6, 4.3, -2.6, -0.4, false, 0.82);
    } else if (id === 12) { // Asia + Europe, home a celebrity
      this.globe.position.set(-6.4, 0, 0.8); this.globe.scale.setScalar(0.52);
      const trot = smooth((tau - 42.8) / 3.4);
      heroAt(-3.2 + trot * 5.0, 0.32, 2.0, -0.4, true, 0.88);
    } else if (id === 13) { // died 1897; clerks preserve him (golden, gentle)
      this.museumSet.position.set(0, 0, -2.5);
      this.bags.visible = false;
      heroAt(0, 2.32, -2.5, -0.4, false, 0.95);
      this.hero.tail.rotation.z = 0; this.hero.head.rotation.z = -0.12;
    } else if (id === 14) { // Smithsonian museum today, beside a mail train
      this.museumSet.position.set(0, 0, -3.4);
      trainAt(6.6, -3.0, 0.52);
      heroAt(-0.6, 2.32, -3.4, -0.4, false, 0.95);
      this.hero.tail.rotation.z = 0;
    } else if (id === 15) { // 2011 postage stamp
      this.stamp.position.set(0, 0.1, -2.6);
      const pop = smooth((tau - 54.7) / 0.8);
      this.hero2.g.visible = true;
      this.hero2.g.position.set(0, 1.55, -1.7);
      this.hero2.g.rotation.set(0, -0.42, 0);
      this.hero2.g.scale.setScalar(1.0 + pop * 0.3);
      idleDog(this.hero2);
    } else if (id === 16) { // callback: special delivery, forever (golden)
      const run = smooth((tau - 57.5) / 2.9);
      trainAt(-2.4 + run * 3.6);
      this.bags.position.set(-3.6 + run * 3.6, 1.35, 0.55); this.bags.scale.setScalar(0.82);
      heroAt(-3.6 + run * 3.6, 3.35, 0.55, -0.35, false, 0.88);
    }

    this.confetti.forEach((cf, i) => {
      cf.visible = id === 12 || id === 16;
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 30) % 1);
      cf.position.set(-9 + ((i * 61) % 180) / 10, 8.2 - cyc * 7.6, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
