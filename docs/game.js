// The World Beyond: a Three.js fantasy learning adventure with Go practice challenges.
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const $ = id => document.getElementById(id);
const GAP = 26, N = CHAMBERS.length;
const gateZ = i => -GAP*(i+1);
const END = gateZ(N-1) - 30;   // great hall
const state = { language: "go", address: "", solved: 0, open: false, playing: false, save: false, coins: 0, health: 3, invulnerableUntil: 0, hurtUntil: 0, wallTrialDone:false,
  keys: new Set(), boxKeys: new Set(), codeKeys: new Set(), submitted: new Set(), seen: new Set(), learned: new Set(), stay: false, won: false, offering:false, learning:false, challenge:false, challengeLevel:"beginner", hintActive:false };
const cam = { x: 0, y: 2.3, z: 6, yaw: 0, pitch: -0.04 };
const keys = {};

let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$("view"),antialias:false,powerPreference:"high-performance"});}
catch(error){const loading=$("loading");if(loading)loading.textContent="WebGL could not start on this browser or device. Try updating your browser or using a device with WebGL support.";throw error;}
renderer.shadowMap.enabled = false; // Keep the 3D world smooth on integrated Intel graphics.
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 600);
camera.rotation.order = "YXZ";
scene.fog = new THREE.Fog(0xd98f9a, 45, 170);
scene.add(new THREE.HemisphereLight(0xb9c4ff, 0x4a5a3a, 1.5));
const sun = new THREE.DirectionalLight(0xffd2a8, 2.4);
sun.castShadow = false;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, far: 90 });
scene.add(sun, sun.target);

const rnd = k => { const x = Math.sin(k*91.7)*4375.85; return x - Math.floor(x); };
const color = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
function add(geo, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
}
const matte = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
const glow = c => new THREE.MeshBasicMaterial({ color: c });

// Sky dome that follows the player.
const sky = add(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: `varying vec3 d; void main(){ float h = max(normalize(d).y, 0.0);
    vec3 c = mix(vec3(0.85,0.56,0.60), vec3(0.45,0.36,0.70), smoothstep(0.0,0.2,h));
    c = mix(c, vec3(0.08,0.12,0.32), smoothstep(0.15,0.7,h)); gl_FragColor = vec4(c,1.0); }`
}), 0, 0, 0);
sky.renderOrder = -1;
const starPos = [];
for (let i = 0; i < 700; i++) {
  const a = rnd(i)*Math.PI*2, h = 0.2 + rnd(i+900)*0.8, r = Math.sqrt(1-h*h);
  starPos.push(Math.cos(a)*r*380, h*380, Math.sin(a)*r*380);
}
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position",
  new THREE.Float32BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, fog: false, sizeAttenuation: false }));
scene.add(stars);
const moon = add(new THREE.SphereGeometry(16, 24, 12), new THREE.MeshBasicMaterial({ color: 0xfff1d8, fog: false }), 0, 0, 0);

const seaGeo=new THREE.PlaneGeometry(900,900,24,24).rotateX(-Math.PI/2);
const seaMaterial=new THREE.MeshStandardMaterial({color:0x2b5c9c,roughness:.35,metalness:.25,flatShading:true});
seaMaterial.onBeforeCompile=shader=>{shader.uniforms.uSeaTime={value:0};seaMaterial.userData.shader=shader;shader.vertexShader="uniform float uSeaTime;\\n"+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\\ntransformed.y += sin(position.x*0.11+uSeaTime*0.9)*0.5+cos(position.z*0.09+uSeaTime*0.75)*0.5;");};
seaMaterial.customProgramCacheKey=()=>"odyssey-sea-wave-v1";
const sea=add(seaGeo,seaMaterial,0,-11,0);

// ---- models ----
const HEX = ["building_castle_blue","building_castle_red","building_tower_A_blue","building_tower_A_red","building_tower_B_blue",
  "building_windmill_blue","building_well_blue","building_home_A_blue","building_church_blue","tree_single_A","tree_single_B",
  "trees_A_medium","trees_B_small","rock_single_A","rock_single_C","mountain_A_grass_trees","mountain_B_grass_trees","cloud_big"];
const DUN = ["chest","chest_gold","key","torch_lit","banner_blue","banner_red","pillar_decorated","wall","wall_doorway",
  "wall_archedwindow_open","shelf_large","coin","coin_stack_large","barrel_large","crates_stacked","candle_triple","table_long_decorated_A"];
const models = {}, modelBounds = {};
async function loadModels() {
  const loader = new GLTFLoader();
  const all = [...HEX.map(n => [n, n+".gltf"]), ...DUN.map(n => [n, n+".glb"])];
  let done = 0;
  await Promise.all(all.map(async ([name,file])=>{
    let model;
    try{model=(await loader.loadAsync("assets/"+file)).scene;}
    catch(err){
      console.warn("Using a lightweight fallback for missing asset:",file,err);
      model=new THREE.Group();
      const fallbackMat=new THREE.MeshStandardMaterial({color:name.includes("castle")?0x9a8061:name.includes("tree")?0x426b49:0x8b8175,roughness:.86});
      const body=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.4,1.4),fallbackMat);body.position.y=.7;model.add(body);
      if(name.includes("castle")||name.includes("tower")){const roof=new THREE.Mesh(new THREE.ConeGeometry(1.05,1.25,5),new THREE.MeshStandardMaterial({color:0x7b293d,roughness:.7}));roof.position.y=2;model.add(roof);}
      if(name.includes("tree")){body.geometry=new THREE.CylinderGeometry(.12,.2,1.5,6);body.position.y=.75;const crown=new THREE.Mesh(new THREE.ConeGeometry(.9,2.1,7),fallbackMat);crown.position.y=2.2;model.add(crown);}
    }
    model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
    models[name]=model; modelBounds[name]=new THREE.Box3().setFromObject(model);$("loading").textContent=`Building the world... ${Math.round(++done/all.length*100)}%`;
  }));
  // Load the optional bat in the background so a slow external asset cannot freeze game startup.
  loader.load("https://tevy.dev/models/bat/v1/lod1.glb", bat=>{batTemplate=bat;}, undefined,
    err=>console.warn("Optional animated bat asset could not be loaded:",err));
}
// Place a model so that it is `height` units tall and stands on y.
function place(name, x, y, z, height, rot = 0, parent = scene) {
  if(name==="pillar_decorated"){const empty=new THREE.Group();parent.add(empty);return empty;}
  const g = models[name].clone(true);
  const box = modelBounds[name] || new THREE.Box3().setFromObject(models[name]);
  const s = height / Math.max(0.001, box.max.y - box.min.y);
  g.scale.setScalar(s); g.rotation.y = rot; g.position.set(x, y - box.min.y*s, z);
  parent.add(g); return g;
}
const solids = [];                        // round colliders: [x, z, radius]
const realmPaletteMeshes = [], terrainMeshes = [], pathMeshes = [], goCourtyard = [], goHideObjects = [];
const prop = (name, x, z, h, rot, r = 0.8) => { solids.push([x, z, r]); return place(name, x, 0, z, h, rot); };

function island(x, y, z, r, depth, top) {
  const t = add(new THREE.CylinderGeometry(r, r*0.96, 0.8, 14), matte(top), x, y-0.4, z); t.receiveShadow = true;
  const cone=add(new THREE.ConeGeometry(r*0.96, depth, 11), matte(0x55406a), x, y-0.8-depth/2, z);cone.rotation.x=Math.PI;
  realmPaletteMeshes.push({mesh:t,original:top},{mesh:cone,original:0x55406a}); terrainMeshes.push(t,cone);
}
function beam(x, z, c, h = 9) {
  return add(new THREE.CylinderGeometry(0.22, 0.38, h, 12, 1, true), new THREE.MeshBasicMaterial(
    { color: c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), x, h/2, z);
}
const gates = [], gateLocks = [], gateUnlockAnimations = [], keyItems = [], keyBoxes = [], coins = [], spin = [], flames = [], learningScrolls = [];
const keyCollecting = new Map();
const palaceDoors = []; let palaceDoorProgress = 0, palaceDoorTarget = 0, palaceBlocker = -1;
const hazardWheels = [], flyingBats = [], batMixers = []; let batTemplate=null, damageOverlay, healthHud;
const pythonRealmDecor = [], goRealmDecor = [], pythonCommonDecor = [];
let treasureGlow;
const GROUND = [0x4f8f6a, 0x5ea35c, 0x8a8f74, 0x3f7d5c, 0x9a8570, 0x6d78a8, 0x8a6f96, 0x7b7fa8];

function buildSpikeWheel(z,index){
  const rig=new THREE.Group();scene.add(rig);
  const iron=new THREE.MeshStandardMaterial({color:0x17191e,metalness:.9,roughness:.24}),worn=new THREE.MeshStandardMaterial({color:0x5d626a,metalness:.82,roughness:.3}),crimson=new THREE.MeshStandardMaterial({color:0x651b29,metalness:.72,roughness:.28,emissive:0x43000b,emissiveIntensity:.65});
  const wheel=new THREE.Group();rig.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.55,.23,14,40),iron));wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.91,.13,10,32),worn));wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.57,.075,8,28),crimson));
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.72,16),crimson);hub.rotation.x=Math.PI/2;wheel.add(hub);const axle=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,1.05,12),worn);axle.rotation.x=Math.PI/2;wheel.add(axle);
  for(let n=0;n<20;n++){const angle=n*Math.PI/10,tooth=new THREE.Mesh(new THREE.ConeGeometry(.19,.92,7),worn);tooth.position.set(Math.cos(angle)*1.68,Math.sin(angle)*1.68,0);tooth.rotation.z=angle-Math.PI/2;wheel.add(tooth);const bolt=new THREE.Mesh(new THREE.SphereGeometry(.075,8,6),crimson);bolt.position.set(Math.cos(angle)*1.2,Math.sin(angle)*1.2,.2);wheel.add(bolt);}
  for(let n=0;n<8;n++){const angle=n*Math.PI/4,blade=new THREE.Mesh(new THREE.ConeGeometry(.13,.72,6),iron);blade.position.set(Math.cos(angle)*.76,Math.sin(angle)*.76,.34);blade.rotation.z=angle-Math.PI/2;wheel.add(blade);}
  wheel.rotation.y=Math.PI/2;rig.position.set(0,1.9,z);const coreLight=new THREE.PointLight(0xd71935,1.25,6);coreLight.position.set(0,0,1.2);rig.add(coreLight);
  hazardWheels.push({rig,wheel,z,phase:index*1.7,lastHit:0,chapter:index,cleared:false,warningActive:false});
}
function ensureDamageUI(){
  if(damageOverlay)return;
  damageOverlay=document.createElement("div");
  Object.assign(damageOverlay.style,{position:"fixed",inset:"0",pointerEvents:"none",zIndex:"20",background:"radial-gradient(ellipse, transparent 35%, rgba(150,0,18,.72) 100%)",opacity:"0",transition:"opacity .12s"});
  document.body.appendChild(damageOverlay);
  healthHud=document.createElement("div");
  Object.assign(healthHud.style,{position:"fixed",top:"18px",left:"50%",transform:"translateX(-50%)",zIndex:"15",padding:"8px 15px",borderRadius:"20px",background:"rgba(20,12,18,.72)",color:"#ffe4d0",font:"700 14px system-ui",letterSpacing:"2px",pointerEvents:"none"});
  document.body.appendChild(healthHud);
}
function hurt(source){
  const now=performance.now();
  if(now<state.invulnerableUntil||!state.playing||state.open)return;
  state.health=Math.max(0,state.health-1);state.invulnerableUntil=now+1450;state.hurtUntil=now+420;
  ensureDamageUI();damageOverlay.style.opacity=".95";
  setTimeout(()=>{if(damageOverlay)damageOverlay.style.opacity="0";},190);
  healthHud.textContent="♥ ".repeat(state.health)+"♡ ".repeat(3-state.health);
  if(audio&&audio.state==="running"){
    const osc=audio.createOscillator(),gain=audio.createGain();osc.type="sawtooth";osc.frequency.setValueAtTime(145,now/1000);osc.frequency.exponentialRampToValueAtTime(48,now/1000+.28);gain.gain.setValueAtTime(.12,now/1000);gain.gain.exponentialRampToValueAtTime(.001,now/1000+.3);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now/1000+.31);
  }
  banner("You were hit!",source+" · Watch the trap and move around it.");
  if(state.health===0){state.open=true;state.playing=false;banner("You have been defeated","Restart the challenge to try again.");const panel=$("win");panel.querySelector("h2").textContent="The realm defeated you";panel.querySelectorAll("p")[0].textContent="YOUR ADVENTURE IS NOT OVER";panel.querySelectorAll("p")[1].textContent="The traps caught you. Start again and use the safe path.";panel.querySelector("#winGoldLine").hidden=true;$("again").textContent="Try again";panel.hidden=false;}
}
function buildIsland(i) {
  const z = gateZ(i), mid = z + GAP/2, c = color(CHAMBERS[i].color);
  island(0, 0, mid, 12.6, 13, GROUND[i]);
  for (let k = 0; k < 13; k++) {                                   // stone path
    const t = add(new THREE.BoxGeometry(3.6, 0.12, 1.6), matte(k%2 ? 0xb9aeb8 : 0xa79cae), 0, 0.03, z + 1 + k*2);
    t.receiveShadow = true; pathMeshes.push(t);
  }
  if ([1,3,5,7].includes(i)) buildSpikeWheel(z + GAP*0.54, i);     // moving iron wheel trap
  if (batTemplate && [1,3,5,7].includes(i)) {
    const batGroup=new THREE.Group();batGroup.visible=false;scene.add(batGroup);
    const bat=batTemplate.scene.clone(true);batGroup.add(bat);
    const bounds=new THREE.Box3().setFromObject(bat),height=Math.max(.001,bounds.max.y-bounds.min.y);
    bat.scale.setScalar(5.2/height);
    batGroup.position.set(i%2?-5.8:5.8,2.7,z+13);
    batGroup.rotation.y=i%2?Math.PI:0;
    const mixer=new THREE.AnimationMixer(bat);
    const fly=batTemplate.animations.find(a=>/fly/i.test(a.name))||batTemplate.animations[0];
    if(fly)mixer.clipAction(fly).play();
    flyingBats.push({group:batGroup,mixer,homeX:batGroup.position.x,homeZ:batGroup.position.z,phase:i*1.9,lastHit:0,active:true,shrieked:false});
    batMixers.push(mixer);
  }
  for (const x of [-4.4, 4.4]) {                                   // gate towers and barrier
    prop(i%2 ? "building_tower_A_red" : "building_tower_A_blue", x*1.12, z, 8, 0, 1.6);
    place("torch_lit", x*0.62, 1.2, z+0.9, 1.3);
    flames.push(add(new THREE.SphereGeometry(0.14, 8, 6), glow(0xffb45a), x*0.62, 2.6, z+0.9));
  }
  // Two hinged gate leaves swing apart to reveal the garden beyond.
  const barrier = new THREE.Group(); scene.add(barrier); barrier.position.z=z; barrier.userData.openProgress=0;
  for(const side of [-1,1]){
    const hinge=new THREE.Group();hinge.position.set(side*3.2,0,0);barrier.add(hinge);
    add(new THREE.PlaneGeometry(3.2,5.6),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}),-side*1.6,2.8,0,hinge);
    for(let k=0;k<4;k++){const x=-side*(3-k*.8);add(new THREE.BoxGeometry(.07,5.6,.07),glow(c),x,2.8,0,hinge);}
    add(new THREE.BoxGeometry(3.15,.1,.12),new THREE.MeshStandardMaterial({color:0xb99556,metalness:.65,roughness:.35}),-side*1.6,5.55,.04,hinge);
  }
  gates.push(barrier);
  // One compact antique padlock with one clearly visible keyhole.
  const lockPair=new THREE.Group();scene.add(lockPair);lockPair.position.set(0,1.75,z+.34); // Put the lock on the approach side, facing the player.
  const ironMat=new THREE.MeshStandardMaterial({color:0x252a30,metalness:.9,roughness:.29});
  const edgeMat=new THREE.MeshStandardMaterial({color:0xb18449,metalness:.88,roughness:.23,emissive:0x241506});
  const brassMat=new THREE.MeshStandardMaterial({color:0xe4bd72,metalness:.9,roughness:.2,emissive:0x382006});
  const darkMat=new THREE.MeshStandardMaterial({color:0x090b0e,metalness:.35,roughness:.48});
  const shackle=new THREE.Mesh(new THREE.TorusGeometry(.31,.075,12,32,Math.PI),edgeMat);
  shackle.position.set(0,.53,.02);lockPair.add(shackle);
  const shackleCore=new THREE.Mesh(new THREE.TorusGeometry(.23,.04,10,28,Math.PI),ironMat);
  shackleCore.position.set(0,.53,.035);lockPair.add(shackleCore);
  const back=new THREE.Mesh(new THREE.BoxGeometry(1.34,1.34,.16),edgeMat);back.position.z=-.13;lockPair.add(back);
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.22,1.24,.28),ironMat);body.position.z=.015;lockPair.add(body);
  const innerFrame=new THREE.Mesh(new THREE.BoxGeometry(1.08,1.10,.1),brassMat);innerFrame.position.z=.185;lockPair.add(innerFrame);
  const face=new THREE.Mesh(new THREE.BoxGeometry(.98,1.00,.08),ironMat);face.position.z=.25;lockPair.add(face);
  const bezel=new THREE.Mesh(new THREE.TorusGeometry(.19,.055,10,28),brassMat);bezel.position.set(0,-.04,.32);lockPair.add(bezel);
  const hole=new THREE.Mesh(new THREE.CircleGeometry(.105,24),darkMat);hole.position.set(0,-.04,.34);lockPair.add(hole);
  const keySlot=new THREE.Mesh(new THREE.BoxGeometry(.075,.19,.035),darkMat);keySlot.position.set(0,-.19,.34);lockPair.add(keySlot);
  const innerGlint=new THREE.Mesh(new THREE.TorusGeometry(.12,.018,8,24),edgeMat);innerGlint.position.set(0,-.04,.355);lockPair.add(innerGlint);
  for(const x of [-.47,.47])for(const y of [-.43,.43]){
    const bolt=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.045,12),brassMat);bolt.rotation.x=Math.PI/2;bolt.position.set(x,y,.30);lockPair.add(bolt);
  }
  const crest=new THREE.Mesh(new THREE.OctahedronGeometry(.13,1),brassMat);crest.position.set(0,.37,.34);lockPair.add(crest);
  lockPair.scale.setScalar(.58);
  gateLocks.push(lockPair);
  for (const s of [-1, 1]) for (let x = 6.6; x <= 11; x += 2.2)    // tree line closing the sides of the gate
    place("trees_A_medium", s*x, 0, z, 3.4, x*3);

  const side = i%2 ? 1 : -1;                                       // the hidden key
  const kx = side*6.4, kz = z + 13;
  const key = place("key", kx, 1.2, kz, .82); key.rotation.z = 0.3;
  const light = beam(kx, kz, 0xffd45c, 10); light.material.opacity=0.28;
  const keyHalo=add(new THREE.TorusGeometry(1.05,.045,8,32),new THREE.MeshBasicMaterial({color:0xffd45c,transparent:true,opacity:.82}),kx,.12,kz);keyHalo.rotation.x=Math.PI/2;
  const keySpark=new THREE.PointLight(0xffd45c,2.2,9);keySpark.position.set(kx,2.2,kz);scene.add(keySpark);
  keyItems.push({ x: kx, z: kz, key, light, halo:keyHalo, spark:keySpark, baseY:key.position.y, baseScale:key.scale.clone() });
  // A bonus coin reward is waiting inside the nearby treasure box.
  const bx=-side*6.4, bz=z+13;
  const box=new THREE.Group();
  const base=add(new THREE.BoxGeometry(1.5,.82,1.1),matte(0x8a5429),0,.48,0,box);
  const lid=add(new THREE.BoxGeometry(1.58,.42,1.16),matte(0xe2b34f),0,1.08,0,box);
  const band=add(new THREE.BoxGeometry(.18,1.25,1.2),matte(0xffd66e),0,.72,0,box);
  const rewardCoins=new THREE.Group();box.add(rewardCoins);rewardCoins.visible=false;
  const coinGold=new THREE.MeshStandardMaterial({color:0xffd34e,metalness:.92,roughness:.18,emissive:0x754000,emissiveIntensity:.2});
  for(let n=0;n<3;n++){const coin=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.045,20),coinGold);coin.position.set((n-1)*.25,.91,0);coin.rotation.z=(n-1)*.16;rewardCoins.add(coin);}
  box.position.set(bx,0,bz); scene.add(box);
  const boxGlow=beam(bx,bz,0xffd45c,8); boxGlow.material.opacity=0.2;
  const boxHalo=add(new THREE.TorusGeometry(1.35,.05,8,32),new THREE.MeshBasicMaterial({color:0xffd45c,transparent:true,opacity:.72}),bx,.1,bz);boxHalo.rotation.x=Math.PI/2;
  const boxSpark=new THREE.PointLight(0xffd45c,1.8,8);boxSpark.position.set(bx,2,bz);scene.add(boxSpark);
  keyBoxes.push({x:bx,z:bz,group:box,lid,light:boxGlow,halo:boxHalo,spark:boxSpark,opened:false,rewardCoins});

  for (let k = 0; k < 5; k++) {                                    // coins
    const x = Math.sin(k*1.7+i)*0.9, cz = z + 4 + k*4.2;
    const m = new THREE.Group(); m.position.set(x, 0.9, cz); scene.add(m);
    const face = place("coin", 0, 0, 0, 0.1, 0, m); face.rotation.x = Math.PI/2; face.position.set(0, 0, 0); spin.push(m); coins.push({ x, z: cz, m });
  }
  // Shared legacy scenery belongs to Python; Go gets its own palace architecture.
  const commonDecor=new THREE.Group();scene.add(commonDecor);pythonCommonDecor.push(commonDecor);
  const T = (name, x, dz, h, rot = 0, r = 1) => {solids.push([x,z+dz,r]);return place(name,x,0,z+dz,h,rot,commonDecor);};
  if (i === 0) { T("building_home_A_blue",-9,19,4,0.8,1.8); T("building_well_blue",9,16,2.6,0,1.3); T("building_windmill_blue",9.3,6,6.5,-0.9,1.6); }
  if (i === 1) for (let k = 0; k < 12; k++) T(k%3 ? "tree_single_A" : "tree_single_B", (k%2?1:-1)*(6+rnd(k)*4.4), 3+k*1.8, 3+rnd(k+7)*2, k, 0.6);
  if (i === 2) for (let k = 0; k < 4; k++) for (const s of [-1,1]) { T("pillar_decorated", s*5.6, 5+k*5, 4.2, 0, 0.9); if (k%2) place("banner_red", s*5.6, 1.6, z+5.9+k*5, 2.2); }
  if (i === 3) { for (let k = 0; k < 4; k++) for (const s of [-1,1]) T("wall", s*5.8, 4+k*5.6, 2.2, Math.PI/2*((k%2)?1:0), 1.1);
                 T("rock_single_A",-10,12,2,1,1.2); T("rock_single_C",10,18,2.4,2,1.2); }
  if (i === 4) { T("building_church_blue",-9,14,6,0.9,2); T("building_church_blue",9,8,6,-0.9,2);
                 for (let k = 0; k < 4; k++) T("pillar_decorated", (k%2?1:-1)*6, 17+(k>1?4:0), 4, 0, 0.9); }
  if (i === 5) for (let k = 0; k < 5; k++) for (const s of [-1,1]) { T("shelf_large", s*9.4, 4+k*4, 2.4, -s*Math.PI/2, 1.2); if (k%2===0) T("candle_triple", s*5.4, 6+k*4, 1, 0, 0.4); }
  if (i === 6) { T("building_castle_red",-9.2,13,6,0.7,2.2); T("building_tower_A_blue",9.4,7,6,0,1.4); T("building_home_A_blue",9,19,3.6,-0.8,1.6);
                 T("barrel_large",5.8,15,1.2,0,0.7); T("crates_stacked",-5.8,20,1.6,0.4,0.9); }
  if (i === 7) for (let k = 0; k < 8; k++) { const s = k%2?1:-1, m = add(new THREE.OctahedronGeometry(0.9), glow(c), s*(8+rnd(k)*3), 2+rnd(k+2)*3, z+3+k*2.6); m.scale.y = 1.8; spin.push(m); }
  for (let k = 0; k < 8; k++) place(k%2 ? "rock_single_A" : "trees_B_small", (k%2?1:-1)*(10.4+rnd(i*9+k)), 0, z+2+k*3, k%2 ? 1 : 2.4, k);

  // Each language gets its own lightweight scenery group; Go ruins stay beside the route.
  const grove=new THREE.Group();grove.visible=false;scene.add(grove);pythonRealmDecor.push(grove);
  const palace=new THREE.Group();palace.visible=false;scene.add(palace);goRealmDecor.push(palace);
  const estate=new THREE.Group();estate.visible=false;scene.add(estate);goRealmDecor.push(estate);
  for(const side of [-1,1]){
    place("building_tower_A_red",side*9.3,0,mid+3.5,6.5,side<0?0:Math.PI,estate);
    place("building_castle_red",side*9.6,0,mid-5.5,6.2,side<0?Math.PI/2:-Math.PI/2,estate);
    place("tree_single_A",side*7.2,0,mid+9,3.8,side*.12,estate);
    place("banner_red",side*8.5,1.1,mid+1,2.4,side*Math.PI/2,estate);
    place("torch_lit",side*8.2,.2,mid-1,1.35,0,estate);
  }
}

function buildHall() {
  const gardenZ=END+24,garden=new THREE.Group();scene.add(garden);
  const pathMat=new THREE.MeshStandardMaterial({color:0xc7b99e,roughness:.88}),grassMat=new THREE.MeshStandardMaterial({color:0x496b45,roughness:1}),stemMat=new THREE.MeshStandardMaterial({color:0x3f7044,roughness:.9});
  const flowerMats=[0xe58eaf,0xf4cf75,0xb998e8,0xf7eee1,0xd96f9b].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.58}));
  const stemGeo=new THREE.CylinderGeometry(.035,.045,.58,5),bloomGeo=new THREE.IcosahedronGeometry(.25,1),dummy=new THREE.Object3D(),flowers=[];
  for(let n=0;n<42;n++){
    const z=gardenZ-n*1.55,x=Math.sin(n*.19)*1.7,tile=add(new THREE.BoxGeometry(4.5,.14,1.68),pathMat,x,.02,z,garden);tile.rotation.y=Math.sin(n*.19)*.08;tile.receiveShadow=true;
    for(const side of [-1,1]){
      const bx=x+side*4.05,bz=z,bed=add(new THREE.CylinderGeometry(1.2,1.3,.2,16),grassMat,bx,.015,bz,garden);bed.receiveShadow=true;
      for(let f=0;f<7;f++){const angle=f*Math.PI*2/7+n*.63,radius=.42+(f%3)*.13;flowers.push({x:bx+Math.cos(angle)*radius,y:.72+(f%2)*.06,z:bz+Math.sin(angle)*radius,color:(f+n)%flowerMats.length,scale:.9+(f%3)*.12});}
      if(n%7===2){place("torch_lit",bx+side*.48,.25,bz,1.45,0,garden);const lamp=new THREE.PointLight(0xffc77f,.75,8);lamp.position.set(bx+side*.48,2,bz);garden.add(lamp);}
    }
    if(n%10===5){const fx=x+(n%2?6.5:-6.5),fz=z-1.2;add(new THREE.CylinderGeometry(1.05,1.2,.42,20),new THREE.MeshStandardMaterial({color:0xa99a82,roughness:.55}),fx,.22,fz,garden);add(new THREE.CylinderGeometry(.82,.82,.08,20),new THREE.MeshStandardMaterial({color:0x78b8bd,metalness:.32,roughness:.2}),fx,.47,fz,garden);add(new THREE.CylinderGeometry(.045,.075,.85,8),new THREE.MeshBasicMaterial({color:0xe2f7f1,transparent:true,opacity:.42}),fx,.91,fz,garden);}
  }
  const stems=new THREE.InstancedMesh(stemGeo,stemMat,flowers.length);
  flowers.forEach((f,i)=>{dummy.position.set(f.x,.32,f.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();stems.setMatrixAt(i,dummy.matrix);});stems.instanceMatrix.needsUpdate=true;stems.castShadow=false;stems.receiveShadow=false;garden.add(stems);
  flowerMats.forEach((mat,c)=>{const selected=flowers.filter(f=>f.color===c),mesh=new THREE.InstancedMesh(bloomGeo,mat,selected.length);selected.forEach((f,i)=>{dummy.position.set(f.x,f.y,f.z);dummy.rotation.set(.12,(i%7)*.4,.08);dummy.scale.set(.95,f.scale*1.2,.95);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=false;garden.add(mesh);});
  // Exterior palace landmark only: the player never enters another room or gate.
  place("building_castle_red",0,-1,END-61,27);place("building_tower_A_red",-11,-1,END-55,16);place("building_tower_A_red",11,-1,END-55,16);
  for(const side of [-1,1]){const tree=place("tree_single_A",side*10,0,END-34,6,side*.15,garden);tree.traverse(o=>{if(o.isMesh)o.castShadow=false;});}
  // One outdoor treasure chest at the end of the flower-lined path.
  add(new THREE.CylinderGeometry(6.5,7,.62,12),new THREE.MeshStandardMaterial({color:0xd8c7a5,roughness:.55}),0,.25,END-40,garden);
  add(new THREE.CylinderGeometry(6.1,6.1,.09,12),new THREE.MeshStandardMaterial({color:0xc59a54,metalness:.55,roughness:.32}),0,.62,END-40,garden);
  place("chest_gold",0,.68,END-40,3);treasureGlow=new THREE.PointLight(0xffd76a,3.6,32);treasureGlow.position.set(0,4.5,END-40);scene.add(treasureGlow);beam(0,END-40,0xffd76a,12);
  const skyRealm=new THREE.Group();scene.add(skyRealm);
  const skyRock=new THREE.Mesh(new THREE.ConeGeometry(9.5,8,9),new THREE.MeshStandardMaterial({color:0x554d4d,roughness:1}));skyRock.position.set(28,3.2,END-38);skyRock.rotation.x=Math.PI;skyRealm.add(skyRock);
  const skyTop=new THREE.Mesh(new THREE.CylinderGeometry(9.2,9.5,1.15,12),new THREE.MeshStandardMaterial({color:0x647a55,roughness:1}));skyTop.position.set(28,7.2,END-38);skyRealm.add(skyTop);
  const skyStone=new THREE.Mesh(new THREE.CylinderGeometry(7.6,7.6,.18,12),new THREE.MeshStandardMaterial({color:0xcbbd9e,roughness:.7}));skyStone.position.set(28,7.86,END-38);skyRealm.add(skyStone);
  for(let n=0;n<8;n++){const angle=n*Math.PI/4,x=28+Math.cos(angle)*6.2,z=END-38+Math.sin(angle)*6.2,pillar=new THREE.Mesh(new THREE.CylinderGeometry(.35,.48,3.1,8),new THREE.MeshStandardMaterial({color:0xd0b98a,metalness:.25,roughness:.5}));pillar.position.set(x,9.35,z);skyRealm.add(pillar);const flame=new THREE.PointLight(0xffc477,.7,8);flame.position.set(x,11,z);skyRealm.add(flame);}
  const skyCore=new THREE.Mesh(new THREE.OctahedronGeometry(1.8,1),new THREE.MeshStandardMaterial({color:0xffd477,emissive:0x9b531b,emissiveIntensity:1.3,metalness:.5,roughness:.2}));skyCore.position.set(28,11.2,END-38);skyRealm.add(skyCore);
}

const LEARNING_PATH = {
 python:[
  {label:"Variables & Values",lesson:"Store information in a named box. A variable gives a value a name so you can reuse it.",q:"Which line stores the value 7 in a variable named score?",opts:["score = 7","7 = score","let score := 7"],correct:0,code:"score = 7"},
  {label:"Data Types",lesson:"Python has types such as int, float, str and bool. The type describes what kind of value is stored.",q:"Which type represents the text hello?",opts:["int","str","bool"],correct:1,code:"name = 'hello'"},
  {label:"Operators",lesson:"Operators perform calculations and comparisons. The % operator gives the remainder after division.",q:"What is 17 % 5?",opts:["2","3","5"],correct:0,code:"17 % 5 = 2"},
  {label:"Conditions",lesson:"if and else let your program choose a path based on whether a condition is true.",q:"Which keyword starts a conditional branch in Python?",opts:["when","if","case"],correct:1,code:"if score >= 50:\n    print('Pass')"},
  {label:"Loops",lesson:"A for loop repeats an action for each item in a sequence. range(3) produces 0, 1 and 2.",q:"How many times does range(4) repeat in a for loop?",opts:["3","4","5"],correct:1,code:"for i in range(4):\n    print(i)"},
  {label:"Functions",lesson:"Define reusable behavior with def. Parameters let a function receive information.",q:"Which keyword defines a function in Python?",opts:["func","function","def"],correct:2,code:"def greet(name):\n    return 'Hi ' + name"},
  {label:"Lists",lesson:"A list stores an ordered collection. Indexing starts at zero, so items[0] is the first item.",q:"What is the first index in a Python list?",opts:["0","1","-1"],correct:0,code:"colors = ['red', 'blue']"},
  {label:"Dictionaries",lesson:"A dictionary stores key-value pairs. Use a key to look up its matching value.",q:"Which brackets create a Python dictionary literal?",opts:["[]","{}","()"],correct:1,code:"student = {'name': 'Ava'}"}
 ],
 go:[
  {label:"Variables & Values",lesson:"Go uses := to declare and initialize a local variable. The compiler infers its type from the value.",q:"Which operator declares a new local variable in Go?",opts:[":=","==","+="],correct:0,code:"score := 7"},
  {label:"Types & Conversions",lesson:"Go is statically typed. Common types include int, float64, string and bool.",q:"What is 7 / 2 when both values are int in Go?",opts:["3.5","3","2"],correct:1,code:"result := 7 / 2"},
  {label:"Operators",lesson:"Go supports arithmetic operators. The % operator returns the remainder for integer division.",q:"What is the remainder operator in Go?",opts:["/","%","*"],correct:1,code:"17 % 5 = 2"},
  {label:"Conditions",lesson:"An if statement runs its block when its condition is true. else handles the other path.",q:"Which branch runs when an if condition is false?",opts:["if block","else block","both"],correct:1,code:"if score >= 50 {\n    fmt.Println(\"Pass\")\n} else {\n    fmt.Println(\"Try again\")\n}"},
  {label:"Loops",lesson:"Go uses for as its looping keyword. A loop can repeat while a condition remains true.",q:"What does i++ do in Go?",opts:["Adds 1 to i","Stops the loop","Resets i"],correct:0,code:"for i := 0; i < 3; i++ {\n    fmt.Println(i)\n}"},
  {label:"Functions",lesson:"Use func to define a function. return sends a result back to the caller.",q:"Which keyword sends a result back from a function?",opts:["break","return","package"],correct:1,code:"func double(n int) int {\n    return n * 2\n}"},
  {label:"Slices",lesson:"A slice is a flexible view over an array. len returns the number of elements it contains.",q:"Which built-in function returns a slice's element count?",opts:["size","count","len"],correct:2,code:"nums := []int{2, 4, 6}\nfmt.Println(len(nums))"},
  {label:"Maps & Structs",lesson:"Maps store key-value pairs. Structs group related fields into one custom data type.",q:"Which Go type stores key-value pairs?",opts:["map","array","struct"],correct:0,code:"ages := map[string]int{\"Mia\": 21}"},
  {label:"Interfaces",lesson:"A Go type satisfies an interface by implementing its required methods. No explicit implements keyword is needed.",q:"How does a Go type satisfy an interface?",opts:["By implementing its methods","By adding an implements keyword","By importing the interface"],correct:0,code:"type Speaker interface { Speak() }"}
 ]
};
function buildLearningScrolls(){
 const paper=new THREE.MeshStandardMaterial({color:0xf4dba6,roughness:0.88});
 const gold=new THREE.MeshStandardMaterial({color:0xc99b55,metalness:0.5,roughness:0.35});
 const halo=new THREE.MeshBasicMaterial({color:0xffd77a,transparent:true,opacity:0.48});
 LEARNING_PATH.go.slice(0, N).forEach((s,i)=>{
  const group=new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(.92,1.18,.07),paper));
  for(const y of [-.58,.58]){const roll=new THREE.Mesh(new THREE.CylinderGeometry(.095,.095,1.08,12),gold);roll.rotation.z=Math.PI/2;roll.position.y=y;group.add(roll);}
  const seal=new THREE.Mesh(new THREE.CircleGeometry(.13,16),gold);seal.position.set(0,-.12,.05);group.add(seal);
  group.add(new THREE.Mesh(new THREE.TorusGeometry(.9,.035,6,28),halo));
  const side=i%2===0?-2.2:2.2;
  group.position.set(side*0.65,1.75,gateZ(i)+13);
  scene.add(group);learningScrolls.push({...s,index:i,x:side,z:gateZ(i)+13,group,found:false,baseY:1.75});
 });
}

function buildWorld() {
  island(0, 0, 6, 9, 10, 0x4f8f6a);
  // A continuous ground-level royal estate for Go replaces every floating island.
  const royalGround=add(new THREE.PlaneGeometry(30,Math.abs(END)+52),matte(0x777b68),0,-.12,(6+END)/2,scene);royalGround.rotation.x=-Math.PI/2;royalGround.receiveShadow=true;goCourtyard.push(royalGround);
  const royalWalk=add(new THREE.BoxGeometry(5,.16,Math.abs(END)+42),matte(0xb9a77d),0,-.2,(6+END)/2,scene);
  royalWalk.receiveShadow=true;goCourtyard.push(royalWalk);
  // Final approach: shallow reflecting pools on both sides and a solid stone bridge straight to the open arch.
  const approachZ=END+23,waterMat=new THREE.MeshStandardMaterial({color:0x477f91,metalness:.42,roughness:.19,transparent:true,opacity:.86});
  for(const side of [-1,1]){
    const pool=add(new THREE.BoxGeometry(5.2,.08,17),waterMat,side*5.65,-.025,approachZ,scene);goCourtyard.push(pool);
    for(let n=0;n<7;n++){
      const ripple=add(new THREE.TorusGeometry(.22+(n%3)*.12,.018,5,20),new THREE.MeshBasicMaterial({color:0xa9d7d7,transparent:true,opacity:.32}),side*(4.2+(n%2)*1.5),.035,approachZ-6+n*1.9,scene);
      ripple.rotation.x=-Math.PI/2;goCourtyard.push(ripple);
    }
  }
  const bridge=add(new THREE.BoxGeometry(5.8,.32,17.8),matte(0xd4c4a4),0,.12,approachZ,scene);bridge.receiveShadow=true;goCourtyard.push(bridge);
  for(const side of [-1,1]){
    const rail=add(new THREE.BoxGeometry(.18,.62,17.8),matte(0x9c8359),side*2.82,.43,approachZ,scene);goCourtyard.push(rail);
    for(let n=0;n<6;n++){const post=add(new THREE.BoxGeometry(.28,.9,.28),matte(0xe0c995),side*2.82,.55,approachZ-7+n*2.8,scene);goCourtyard.push(post);}
  }
  for(const x of [-9,9]){
    const border=add(new THREE.BoxGeometry(.32,.22,Math.abs(END)+40),matte(0xb18c48),x,-.12,(6+END)/2,scene);
    goCourtyard.push(border);
  }
  buildLearningScrolls();
  for (const s of [-1,1]) { prop("tree_single_A", s*6, 3, 4, s, 0.6); prop("tree_single_B", s*6.5, 9, 3.4, s, 0.6); }
  for (let i = 0; i < N; i++) buildIsland(i);
  buildHall();
  for (let k = 0; k < 20; k++) {                                   // far islands, mountains and clouds
    const x = (k%2?1:-1)*(34+rnd(k)*50), z = 10 - k*14, y = -4 + rnd(k+9)*10;
    island(x, y, z, 6+rnd(k+3)*6, 8+rnd(k+5)*8, 0x4a7a68);
    place(k%2 ? "mountain_A_grass_trees" : "mountain_B_grass_trees", x, y, z, 7+rnd(k+1)*8, k);
    place("cloud_big", -x*0.8, 16+rnd(k+2)*14, z-8, 3+rnd(k+4)*2, k);
  }
}

// ---- sound (made in code) ----
let audio;
let wheelWarning = null;
function setWheelWarning(active){
  if(!audio||audio.state!=="running")return;
  if(active&&!wheelWarning){
    const now=audio.currentTime,master=audio.createGain();
    const low=audio.createOscillator(),grit=audio.createOscillator(),pulse=audio.createOscillator(),pulseGain=audio.createGain();
    const siren=audio.createOscillator(),sweep=audio.createOscillator(),sweepGain=audio.createGain(),sirenGain=audio.createGain();
    low.type="triangle";low.frequency.value=46;
    grit.type="sawtooth";grit.frequency.value=73;
    pulse.type="sine";pulse.frequency.value=1.55;
    pulseGain.gain.setValueAtTime(.018,now);pulse.connect(pulseGain);pulseGain.connect(master.gain);
    siren.type="sine";siren.frequency.value=185;sweep.type="sine";sweep.frequency.value=.72;sweepGain.gain.value=72;
    sweep.connect(sweepGain).connect(siren.frequency);sirenGain.gain.value=.012;siren.connect(sirenGain).connect(master);
    master.gain.setValueAtTime(.0001,now);master.gain.linearRampToValueAtTime(.065,now+.4);
    low.connect(master);grit.connect(master);master.connect(audio.destination);
    low.start();grit.start();pulse.start();siren.start();sweep.start();
    wheelWarning={master,low,grit,pulse,siren,sweep};
  }else if(!active&&wheelWarning){
    const sound=wheelWarning;wheelWarning=null;
    const now=audio.currentTime;
    sound.master.gain.cancelScheduledValues(now);sound.master.gain.setTargetAtTime(.0001,now,.09);
    for(const osc of [sound.low,sound.grit,sound.pulse,sound.siren,sound.sweep]){try{osc.stop(now+.45);}catch(e){}}
  }
}
function updateWheelWarning(){
  // Once a wheel hits the player, keep its danger ambience running until its code is solved.
  const danger=state.playing&&hazardWheels.some(h=>h.warningActive&&!h.cleared);
  setWheelWarning(danger);
}
function beep(notes, type = "sine") {
  if (!audio) return;
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i*0.09;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t+0.3);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t+0.3);
  });
}

function wrongSound(){
  if(!audio||audio.state!=="running")return;
  const now=audio.currentTime;
  [0,.29].forEach((offset,index)=>{
    const mix=audio.createGain(),filter=audio.createBiquadFilter(),level=audio.createGain();filter.type="lowpass";filter.frequency.value=1050;filter.Q.value=1.2;
    level.gain.setValueAtTime(.0001,now+offset);level.gain.linearRampToValueAtTime(index?.13:.16,now+offset+.025);level.gain.setValueAtTime(index?.13:.16,now+offset+.16);level.gain.exponentialRampToValueAtTime(.0001,now+offset+.24);mix.connect(filter).connect(level).connect(audio.destination);
    const low=audio.createOscillator(),edge=audio.createOscillator();low.type="sawtooth";low.frequency.setValueAtTime(index?205:285,now+offset);low.frequency.exponentialRampToValueAtTime(index?78:92,now+offset+.22);edge.type="square";edge.frequency.setValueAtTime(index?310:430,now+offset);edge.frequency.exponentialRampToValueAtTime(index?125:145,now+offset+.22);low.connect(mix);edge.connect(mix);low.start(now+offset);edge.start(now+offset);low.stop(now+offset+.25);edge.stop(now+offset+.25);
  });
}
// ---- play ----
let bannerTimer;
function banner(title, text) {
  $("banner").innerHTML = ""; const b = document.createElement("b"); b.textContent = title;
  const s = document.createElement("span"); s.textContent = text; $("banner").append(b, s);
  $("banner").classList.add("on"); clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $("banner").classList.remove("on"), 4200);
}
function openGate(i) { beep([392,523,659,784,988]);if(gateLocks[i])gateLocks[i].visible=false;banner(state.learning ? "Learning gate opened" : "The final royal gate opens", i+1 < N ? "The passage is open. Follow the path ahead." : "The gates swing wide. Follow the flower-lined path straight to the palace treasure."); }
function showGatePanel(){
 if(state.learning||state.solved>=N||!state.keys.has(state.solved)||state.gatePanelChapter===state.solved)return;
 state.open=false;state.gatePanelChapter=state.solved;
 $("gateSubmit").disabled=false;$("gateSubmit").textContent='Submit key';$("gatePanel").hidden=false;
}
function makeRoyalKey(){
 const key=new THREE.Group();
 const gold=new THREE.MeshStandardMaterial({color:0xffd15c,metalness:.92,roughness:.16,emissive:0x7a4308,emissiveIntensity:.34});
 const darkGold=new THREE.MeshStandardMaterial({color:0xb77927,metalness:.86,roughness:.2});
 const bow=new THREE.Mesh(new THREE.TorusGeometry(.17,.052,10,28),gold);bow.position.y=.32;key.add(bow);
 const centre=new THREE.Mesh(new THREE.SphereGeometry(.065,12,10),darkGold);centre.position.y=.32;key.add(centre);
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.43,12),gold);shaft.position.y=.04;key.add(shaft);
 const toothA=new THREE.Mesh(new THREE.BoxGeometry(.16,.075,.075),darkGold);toothA.position.set(.04,-.12,0);key.add(toothA);
 const toothB=new THREE.Mesh(new THREE.BoxGeometry(.13,.07,.075),darkGold);toothB.position.set(-.025,-.22,0);key.add(toothB);
 const glint=new THREE.PointLight(0xffd36b,.55,2.2);glint.position.set(0,.28,.2);key.add(glint);key.scale.setScalar(.56);return key;
}
function celebrateGate(chapter){
 const z=gateZ(chapter)+.42,group=new THREE.Group();scene.add(group);
 const rings=[];
 for(let i=0;i<2;i++){
  const material=new THREE.MeshBasicMaterial({color:i===0?0xffd34e:0xfff2a6,transparent:true,opacity:.95,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(i===0?.72:1.08,.055,7,36),material);
  ring.position.set(0,2.8+i*.08,0);group.add(ring);rings.push(ring);
 }
 const count=24,positions=new Float32Array(count*3),velocities=[];
 for(let i=0;i<count;i++){
  positions[i*3]=(Math.random()-.5)*.35;positions[i*3+1]=2.8+(Math.random()-.5)*.35;positions[i*3+2]=0;
  const angle=i/count*Math.PI*2,speed=2.2+Math.random()*2.5;
  velocities.push(new THREE.Vector3(Math.cos(angle)*speed,.7+Math.random()*2.4,Math.sin(angle)*speed*.22));
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
 const material=new THREE.PointsMaterial({color:0xffdf63,size:.19,transparent:true,opacity:1,depthWrite:false});
 const sparks=new THREE.Points(geometry,material);group.add(sparks);
 const flash=new THREE.PointLight(0xffd34e,3.2,13);flash.position.set(0,2.8,.4);group.add(flash);
 group.position.z=z;
 gateCelebrations.push({group,rings,geometry,positions,velocities,material,flash,started:performance.now()});
}
function finishGateUnlock(anim){
 if(!anim||anim.finished)return;anim.finished=true;clearTimeout(anim.fallbackTimer);
 anim.keys.forEach(k=>scene.remove(k.mesh));anim.lock.visible=false;celebrateGate(anim.chapter);
 const index=gateUnlockAnimations.indexOf(anim);if(index>=0)gateUnlockAnimations.splice(index,1);
 state.open=false;state.gatePanelChapter=-1;
 advance();
 const gate=gates[anim.chapter];if(gate){gate.userData.openProgress=1;gate.children.forEach((hinge,j)=>{hinge.rotation.y=(j===0?-1:1)*1.28;});}
 hud();
}
function beginGateUnlock(chapter){
 const lock=gateLocks[chapter];if(!lock||gateUnlockAnimations.some(a=>a.chapter===chapter))return;const keys=[];
 const side=1,target=lock.localToWorld(new THREE.Vector3(0,-.08,.34));
 const start=target.clone().add(new THREE.Vector3(1.8,.95,1.35));
 const mesh=makeRoyalKey();mesh.position.copy(start);mesh.rotation.set(0,0,-.18);scene.add(mesh);keys.push({mesh,start,target,side});
 const anim={chapter,lock,keys,started:performance.now(),duration:1550,finished:false};
 gateUnlockAnimations.push(anim);
 // Safety completion: the gate still unlocks if a slow device drops animation frames.
 anim.fallbackTimer=setTimeout(()=>finishGateUnlock(anim),2350);
 state.open=true;$("gatePanel").hidden=true;banner('A golden key awakens','Your key is finding its place in the royal lock…');beep([523,659,784,988]);
}
function submitGateOffer(){
 if($("gatePanel").hidden||$("gateSubmit").disabled)return;const chapter=state.solved;
 if(chapter>=N||state.gatePanelChapter!==chapter||!state.keys.has(chapter)){return; }
 beginGateUnlock(chapter);
}
$("gateSubmit").addEventListener('click',submitGateOffer);
function move(dt) {
  if (!state.playing || state.open) return;
  const f = (keys.KeyW||keys.ArrowUp?1:0) - (keys.KeyS||keys.ArrowDown?1:0);
  const r = (keys.KeyD||keys.ArrowRight?1:0) - (keys.KeyA||keys.ArrowLeft?1:0);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), v = (keys.ShiftLeft ? 12 : 8)*dt/Math.max(1, Math.hypot(f, r));
  let x = cam.x + (s*f + c*r)*v, z = cam.z + (-c*f + s*r)*v;
  for (const [ox, oz, or] of solids) {                             // push out of nearby props only
    const dx = x-ox, dz = z-oz;
    if (Math.abs(dx) >= or || Math.abs(dz) >= or) continue;
    const d = Math.hypot(dx, dz);
    if (d < or && d > 0) { x = ox + dx/d*or; z = oz + dz/d*or; }
  }
  const limit = state.solved < N ? gateZ(state.solved)+3.0 : END-52;
  const wide = state.language==="go" ? 13.2 : (z < END+14 ? 9.2 : 10.6);
  cam.x = Math.max(-wide, Math.min(wide, x));
  cam.z = Math.max(limit, Math.min(11, z));
  const now=performance.now();
  for(const h of hazardWheels){
    if(!h.cleared&&h.rig.visible!==false&&Math.abs(cam.z-h.z)<1.65&&Math.abs(cam.x-h.rig.position.x)<1.75&&now>h.lastHit){
      h.lastHit=now+1900;h.warningActive=true;updateWheelWarning();showTrial("wheel",h.chapter);break;
    }
  }
  if (state.solved < N && cam.z - gateZ(state.solved) < 2.5) cam.x = Math.max(-3, Math.min(3, cam.x));
}

const near = (x, z, d) => Math.hypot(cam.x-x, cam.z-z) < d;
const nearGate = () => state.solved < N && cam.z - gateZ(state.solved) < 4.2;
const hasKey = (i = state.solved) => state.keys.has(i);

let pendingTrial=null;
const trialBank={
python:[
{key:["Variables store values.","Which line assigns 12 to coins?","coins = 12","coins == 12","12 = coins"],box:["Follow the assignment steps.","What is total after total = 4 + 3?","7","4","3"],gate:["I hold a whole number without a decimal. What Python type am I?","Choose my type.","int","str","bool"]},
{key:["Strings represent text.","Which value is a string?","\"river\"","42","False"],box:["Lists use zero-based indexes.","What is tools[0] for ['map','key']?","map","key","0"],gate:["I am the answer when a statement is correct; my opposite is False. Who am I?","Choose my Python value.","True","False","5"]},
{key:["A list keeps items in order.","Which expression reads the first item of items = ['map', 'key']?","items[0]","items[1]","items[2]"],box:["A list can contain several values.","What is len([4, 8, 12])?","3","2","4"],gate:["I keep treasures in order, and my first place is numbered zero. What am I?","Choose the structure.","list","tuple","set"]},
{key:["A conditional begins a decision.","Which keyword starts a conditional?","if","for","def"],box:["Evaluate the comparison.","What is 8 >= 8?","True","False","8"],gate:["When every earlier path fails, I provide the final road. Which keyword am I?","Choose the fallback keyword.","else","elif","return"]},
{key:["Loops repeat instructions.","Which loop iterates over a sequence?","for","class","import"],box:["range stops before its end value.","How many values are in range(4)?","4","3","5"],gate:["I am the escape word that stops a loop right away. Which keyword am I?","Choose the escape word.","break","continue","pass"]},
{key:["Functions package reusable instructions.","Which keyword defines a function?","def","func","class"],box:["Functions can send a result back.","Which keyword sends a result to the caller?","return","print","yield"],gate:["A function receives me through its brackets before it begins its work. What am I called?","Choose the correct term.","parameter","module","loop"]},
{key:["Modules can be brought into a program.","Which keyword imports a module?","import","open","class"],box:["Objects are initialized when created.","What does __init__ initialize?","an object","a loop","a module"],gate:["When trouble happens inside a try block, I catch the matching error. Who am I?","Choose the keyword.","except","raise","finally"]},
{key:["Files are opened before reading or writing.","Which function opens a file?","open()","read()","input()"],box:["JSON has its own standard module.","Which module handles JSON data?","json","math","random"],gate:["I stand guard around risky code and catch errors before they crash the journey. What pair am I?","Choose the structure.","try / except","if / else","for / while"]}
],
go:[
{key:["A Go command program starts in a special function.","Which function is the entry point?","main","start","init"],box:["Print a line to standard output.","Which call adds a newline?","fmt.Println","fmt.Print","print"],gate:["Every Go file announces its family before anything else. Which keyword begins that declaration?","Choose the keyword.","package","import","module"]},
{key:["Short declaration infers a local variable type.","Which operator does this? ",":=","==","="],box:["A constant cannot be reassigned.","Which keyword declares a constant?","const","var","let"],gate:["I can hold only true or false, never a name or a number. What Go type am I?","Choose my type.","bool","string","int"]},
{key:["The remainder operator helps with integer division.","Which operator gives the remainder?","%","/","*"],box:["Formatted input and output commonly use a package.","Which package is it?","fmt","math","os"],gate:["A comparison speaks in only two answers: true or false. Which Go type carries them?","Choose the type.","bool","int","string"]},
{key:["A condition chooses which block runs.","Which keyword begins a conditional?","if","case","switch"],box:["A multi-way decision uses a statement.","Which statement selects among cases?","switch","range","defer"],gate:["I wrap the body of an if statement in Go; without me, the gate will not compile. What am I?","Choose the answer.","Curly braces {}","Parentheses ()","Square brackets []"]},
{key:["Go uses one keyword for repetition.","Which keyword is used for loops?","for","while","loop"],box:["A range loop can provide an index and value.","What does range provide first?","index","value only","length"],gate:["I end a loop before its journey is complete. Which Go keyword am I?","Choose the keyword.","break","continue","fallthrough"]},
{key:["Reusable code is declared with a function.","Which keyword declares it?","func","fn","def"],box:["A function can send a result back.","Which keyword returns a value?","return","yield","break"],gate:["In a function signature, I stand after the closing bracket and tell what comes back. What am I?","Choose the term.","return type","parameter","package"]},
{key:["Key-value data uses a map.","Which Go type stores key-value pairs?","map","slice","array"],box:["A custom grouped record uses named fields.","Which type groups fields?","struct","interface","map"],gate:["I hold an ordered collection that can grow and shrink, unlike a fixed-size array. What am I?","Choose the Go type.","slice","array","map"]},
{key:["A pointer stores an address.","Which symbol dereferences a pointer?","*","&","%"],box:["Go represents no error with a special value.","Which value means no error?","nil","false","zero"],gate:["When no error exists, I am nil. To detect danger, which check should you write?","Choose the condition.","err != nil","err == true","err > 0"]}
]};
const wheelTrials={
python:[
["Rotation maths.","A wheel turns 3 times each second for 4 seconds. Total turns?","12","7","34"],
["Loop tracing.","A loop runs range(3). How many iterations?","3","2","4"],
["Boolean logic.","Which condition checks that x is at least 5?","x >= 5","x == 5","x <= 5"],
["Functions.","Which keyword sends a function result back?","return","print","def"],
["Strings.","What does len('code') return?","4","3","5"],
["Boolean values.","Which value represents false in Python?","False","True","None"],
["List indexing.","What does [4,8][1] return?","8","4","1"],
["Exception handling.","Which block catches an exception?","except","try","raise"]
],
go:[
["Rotation maths.","A wheel turns 3 times each second for 4 seconds. Total turns?","12","7","34"],
["Loop tracing.","A loop runs 3 times. How many iterations?","3","2","4"],
["Boolean logic.","Which condition checks that x is at least 5?","x >= 5","x == 5","x <= 5"],
["Functions.","Which keyword sends a function result back?","return","fmt.Println","func"],
["Strings.","What is len('code') in Go?","4","3","5"],
["Boolean values.","What is the zero value of bool?","false","true","nil"],
["Slice indexing.","What does []int{4,8}[1] return?","8","4","1"],
["Error handling.","How do you check a Go error?","err != nil","err == true","err > 0"]
]};
const skyTrials={
python:["SKY CITADEL · ADVANCED PYTHON","A function adds every even number in [2,3,4,5]. What does it return?","6","9","14"],
go:["SKY CITADEL · ADVANCED GO","A loop adds every even number in []int{2,3,4,5}. What is the total?","6","9","14"]
};
function showTrial(stage,index,batRef=null){
  const data=stage==="wall"?["Royal logic check.","Which keyword begins a conditional?","if","for","def"]:stage==="sky"?skyTrials[state.language==="go"?"go":"python"]:stage==="wheel"?wheelTrials[state.language==="go"?"go":"python"][index]:trialBank[state.language==="go"?"go":"python"][index][stage==="bat"?"gate":stage];
 pendingTrial={stage,index,batRef};state.open=true;
  $("relicTitle").textContent=stage==="key"?"A coded key inscription":stage==="box"?"Bonus treasure chest":stage==="gate"?"The ancient gate's final seal":stage==="wheel"?"Iron wheel · Emergency code":stage==="wall"?"The royal hall · Hidden wall seal":"Bat attack · Emergency code";
 $("relicQuestion").textContent=data[0]+" "+data[1];
 const answers=$("relicAnswers");answers.replaceChildren();
 data.slice(2).forEach((label,n)=>{const b=document.createElement("button");b.className="primary";b.textContent=label;b.onclick=()=>answerTrial(n);answers.appendChild(b);});
 $("relicFeedback").textContent="Choose carefully. Every seal tests a different skill.";
 $("relicRiddle").hidden=false;
}
function answerTrial(choice){
 if(!pendingTrial)return;
 const {stage,index,batRef}=pendingTrial;
 if(choice!==0){$("relicFeedback").textContent="Uh-oh! Not quite — try again.";wrongSound();return;}
  if(stage==="key"){state.keys.add(index);keyCollecting.set(index,performance.now());banner("Golden key collected!","Your key is ready. The nearby treasure chest holds bonus coins.");beep([659,784,988,1318,1568]);}
  else if(stage==="box"){state.boxKeys.add(index);state.coins+=10;$("coins").textContent=state.coins;saveLocalProgress();const b=keyBoxes[index];b.opened=true;b.lid.rotation.x=-.9;b.lid.position.y=1.25;b.rewardCoins.visible=true;b.group.traverse(o=>{if(o.isMesh&&o!==b.rewardCoins&&o.parent!==b.rewardCoins)o.material=new THREE.MeshStandardMaterial({color:0xffc928,metalness:.86,roughness:.2,emissive:0x6b3c00,emissiveIntensity:.28});});b.light.visible=false;b.halo.visible=false;b.spark.visible=false;banner("Treasure chest opened!","Three little gold coins inside — +10 bonus coins! 🪙");beep([659,784,988,1318,1568]);}
 else if(stage==="gate"){state.submitted.add("gateCode");$("gateFeedback").textContent="Code accepted. The royal gates are swinging open…";beep([659,784,988,1318,1568]);const lock=gateLocks[index];if(lock)lock.visible=false;/* Keep the gate at ground level: the frame loop swings both leaves outward. */$("relicRiddle").hidden=true;$("gatePanel").hidden=true;state.open=false;pendingTrial=null;state.submitted.clear();advance();return;}
 else if(stage==="bat"&&batRef){batRef.active=false;batRef.group.visible=false;state.batsCleared=(state.batsCleared||0)+1;banner("One bat driven away!","Keep moving — the remaining bats are still guarding the path.");beep([740,520,360]);}
  else if(stage==="wheel"){const wheel=hazardWheels.find(h=>h.chapter===index);if(wheel){wheel.cleared=true;wheel.warningActive=false;wheel.rig.visible=false;}updateWheelWarning();banner("Iron wheel disabled!","You are exactly where you were. Keep walking towards the key.");beep([784,988,1318,1760]);}
  else if(stage==="wall"){state.wallTrialDone=true;palaceDoorTarget=1;banner("The royal seal is broken!","The wall is opening. Walk straight ahead into the treasure hall.");beep([523,659,784,1047,1318]);}
 else if(stage==="sky"){state.won=true;state.coins+=250;$("win").querySelector("h2").textContent="ASCENSION COMPLETE";$("win").querySelectorAll("p")[0].textContent="YOU CONQUERED THE SKY CITADEL";$("win").querySelectorAll("p")[1].textContent="You mastered the final advanced challenge. The World Beyond is yours!";$("winGoldLine").hidden=false;$("score").textContent=state.coins;$("skyJourney").hidden=true;$("win").hidden=false;state.open=true;beep([523,659,784,1047,1319,1568,2093]);}
 pendingTrial=null;$("relicRiddle").hidden=true;state.open=false;
}

function showRelicRiddle(kind,index){showTrial(kind,index);}
function answerRelic(choice){answerTrial(choice);}
$("relicClose").onclick=()=>{pendingTrial=null;$("relicRiddle").hidden=true;state.open=false;};

function collect() {
  if(state.open)return;
  learningScrolls.forEach(s=>{if(state.learning && !s.found && near(s.x,s.z,2.4)){s.found=true;s.group.visible=false;state.learned.add(s.index);beep([523,659,784,1047]);banner("A new lesson awaits",LEARNING_PATH[state.language || "python"][s.index].label+" · Your lesson is ready.");openPuzzle();}});
  if (!state.learning && state.solved<N) {
    const i=state.solved,k=keyItems[i],b=keyBoxes[i];
    if(!state.keys.has(i)&&k&&near(k.x,k.z,2.3))showRelicRiddle("key",i);
     else if(state.keys.has(i)&&!state.boxKeys.has(i)&&b&&near(b.x,b.z,2.0))showRelicRiddle("box",i);
     if(state.keys.has(i)&&nearGate()&&state.gatePanelChapter!==i)showGatePanel();
     if(!nearGate()&&state.gatePanelChapter===i&&$("gatePanel").hidden)state.gatePanelChapter=-1;
  }
  if (!state.learning) coins.forEach(c => {
    if (c.m.visible && near(c.x, c.z, 3.6)) { c.m.visible = false; state.coins++; $("coins").textContent=state.coins; beep([988,1318], "triangle"); }
  });
  const island = Math.floor(-(cam.z-0)/GAP);
  if (island >= 0 && island < N && !state.seen.has(island)) {
    state.seen.add(island);
    banner(`Chapter ${island+1}: ${CHAMBERS[island].name}`, state.learning ? "Find the glowing lesson scroll." : "Explore carefully. Press H if you need a clue to the hidden key.");
  }
   // The final gate riddle is the last seal: no extra wall riddle or hidden doorway follows it.
  if (!state.won && state.solved === N && near(0, END-38, 3)) {
    state.won = true; if(!state.learning) state.coins += 100; beep([523,659,784,1047,1319]);
    if(state.learning){$("win").querySelector("h2").textContent="Learning path complete";$("win").querySelectorAll("p")[0].textContent="YOU MASTERED THE WORLD BEYOND";$("win").querySelectorAll("p")[1].textContent="You explored the ${state.language.toUpperCase()} learning path and completed its programming challenges.";$("winGoldLine").hidden=true;$("skyJourney").hidden=true;}else{$("win").querySelector("h2").textContent="The World Beyond is yours";$("winGoldLine").hidden=false;$("skyJourney").hidden=true;}
    $("score").textContent = state.coins; $("win").hidden = false; state.open = true;
    if (treasureGlow) treasureGlow.intensity = 5.5;
    banner(state.learning ? "Learning path complete" : "The final treasure is yours", state.learning ? `You completed the ${state.language.toUpperCase()} programming path.` : "You completed all eight challenge realms.");
  }
}

function hud() {
  $("hud").hidden = !state.playing;
  $("count").textContent = `${state.solved}/${N}` + (state.save ? "" : " · practice");
  $("coins").textContent = state.coins;
  const goldLabel = $("goldLabel"); if (goldLabel) goldLabel.hidden = state.learning;
  $("key").textContent = state.solved >= N ? "" : `${state.keys.has(state.solved)?"🔑":"🔒"} ${state.keys.has(state.solved)?1:0}`;
  [...$("dots").children].forEach((d, i) => d.style.background =
    i < state.solved ? "#"+color(CHAMBERS[i].color).getHexString() : "#ffffff30");
  $("tip").textContent = !state.playing || state.open ? ""
    : state.won ? "You claimed the treasure. Well done!" : state.learning && state.solved < N && !state.learned.has(state.solved) ? "Find the glowing parchment on this island and study its lesson." : state.solved === N ? (state.learning ? `You completed the ${state.language.toUpperCase()} path. Open the final hall.` : "Follow the flower-lined path to the royal treasure.")
    : nearGate() ? (state.learning ? (state.learned.has(state.solved) ? "Find the lesson and study "+CHAMBERS[state.solved].name : "Find this island’s glowing lesson scroll.") : (state.keys.has(state.solved) ? "Your golden key is ready. Submit it to open the gate." : "Find the golden key in this realm."))
    : state.keys.has(state.solved) ? "Return to the gate with your golden key. Open the nearby chest for bonus coins." : "Find the golden key in this realm.";
}


function getChallengeCode(i,a,b){
 const py=[
  `x = ${a}\nx = x + ${b} * 2\nprint(x)`,
  `power = ${a*10}\nparts = ${b}\nprint(power // parts)`,
  `a, b = ${a}, ${b}\nif a > b:\n    print(a - b)\nelse:\n    print(a + b)`,
  `total = 0\nfor i in range(1, ${a+6}):\n    if i == ${b}:\n        continue\n    total += i\nprint(total)`,
  `def mix(x, y):\n    return x * y, x + y\np, s = mix(${a}, ${b})\nprint(p - s)`,
  `items = [${a}, ${b}, ${a+b}]\nitems.append(len(items))\nprint(items[3] * items[0] + items[2])`,
  `class Box:\n    def __init__(self, n): self.n = n\n    def add(self, amount): self.n += amount\nbox = Box(${a})\nbox.add(${b})\nprint(box.n)`,
  `value = int("42")\nprint(value + ${a} + ${b})`
 ];
 const go=CHAMBERS[i].code(a,b);
 if(state.challengeLevel==="adventurous"){
   if(state.language==="python") return "# ADVENTUROUS TRIAL\n"+py[i]+"\n# Trace every step before answering.";
   return "// ADVENTUROUS TRIAL\n"+go+"\n// Trace every step before answering.";
 }
 return state.language==="python"?py[i]:go;
}

// Deterministic local puzzle numbers for offline practice.
function params(chamber, address) {
  let h = 0;
  for (let i = 0; i < address.length; i++) h = (h*31 + address.charCodeAt(i)) % 100003;
  h += chamber*17;
  if(state.challenge && state.challengeLevel==="adventurous")
    return [7 + h%13, 5 + Math.floor(h/7)%11];
  return [2 + h%7, 2 + Math.floor(h/7)%5];
}

// All progress is local practice progress; no wallet or network calls are made.
function openPuzzle() {
  const i = state.solved, ch = CHAMBERS[i], [a, b] = params(i+1, state.address);
  state.open = true;
  const course = state.learning ? LEARNING_PATH[state.language || "python"][i] : null;
  const challengeCode = state.challenge ? getChallengeCode(i,a,b) : null;
  $("title").textContent = `${i+1}. ${course ? course.label : ch.name}`+(state.challenge?" · "+state.challengeLevel.toUpperCase():"");
  $("lesson").textContent = course ? course.lesson : ch.lesson;
  $("lessonTakeaway").textContent = course ? "Remember this idea. You will use it in the challenge ahead." : ch.hint;
  $("code").textContent = course ? course.code : challengeCode || ch.code(a, b);
  $("answer").value = ""; $("msg").textContent = ""; $("chain").textContent = "";
  $("learnStage").hidden = !state.learning; $("challengeStage").hidden = state.learning;
  $("learningQuizStage").hidden = true;
  $("stageLabel").textContent = state.learning ? "PRACTICE QUIZ" : "LEARN";
  if(state.learning){
    $("learnStage").hidden=false;$("challengeStage").hidden=true;$("learningQuizStage").hidden=true;
    const q=LEARNING_PATH[state.language || "python"][i];$("learningQuizQuestion").textContent=q.q;
    $("learningQuizAnswers").replaceChildren(...q.opts.map((label,n)=>{
      const b=button(label,()=>{
        [...$("learningQuizAnswers").children].forEach(x=>x.disabled=true);
        if(n===q.correct){$("learningQuizFeedback").textContent="Correct! Lesson understood. Gate unlocked.";beep([659,784,988]);$("learningQuizContinue").hidden=false;}
        else{$("learningQuizFeedback").textContent="Not quite. Revisit the parchment lesson, then try again.";[...$("learningQuizAnswers").children].forEach(x=>x.disabled=false);}
      });return b;
    }));
    $("learningQuizFeedback").textContent="Choose the best answer from the lesson.";
    $("learningQuizContinue").hidden=true;$("learningQuizContinue").onclick=advance;
  }
  $("puzzle").hidden = false;
}
function closePuzzle() { state.open = false; $("puzzle").hidden = true; }
function advance() { state.offering=false;$("slotOne").classList.remove("offering");$("slotTwo").classList.remove("offering");state.gatePanelChapter=-1; state.solved++; if(!state.learning) state.coins += 10;saveLocalProgress();closePuzzle(); openGate(state.solved-1); }

function button(label, action) {
  const b = document.createElement("button");
  b.textContent = label; b.onclick = action;
  return b;
}


function check() {
  const i = state.solved, ch = CHAMBERS[i], [a, b] = params(i+1, state.address);
  const answer = $("answer").value.trim();
  if (!/^-?\d+$/.test(answer) || Number(answer) !== ch.solve(a, b)) {
    $("msg").textContent = "Not yet. Trace the code line by line, or use the hint.";
    wrongSound();return;
  }
  $("msg").textContent = "Correct! The output is " + Number(answer) + ".";
  if(state.learning){$("chain").replaceChildren(button("Continue", advance));}else{state.codeKeys.add(i);beep([659,784,988,1318]);$("msg").textContent="Code accepted! Return to the gate and submit your golden key."; $("chain").replaceChildren(button("Return to the gate", closePuzzle));}
}

function showInteraction(kind){
 pendingInteraction=kind;state.open=true;
 $("interactionTitle").textContent=kind==="first"?"Golden Key":"Treasure Box";
 $("interactionText").textContent=kind==="first"?"You found the golden key! Press A to accept it.":"A little bonus treasure is inside. Press A to collect 10 coins.";
 $("interactionPanel").hidden=false;
}
const PROGRESS_KEY="odyssey-progress-v1";
function saveLocalProgress(){try{localStorage.setItem(PROGRESS_KEY,JSON.stringify({language:state.language,mode:state.challenge?"challenge":"learning",level:state.challengeLevel,solved:state.solved,coins:state.coins}));}catch(err){console.warn("Progress could not be saved:",err);}}
function restoreLocalProgress(language,mode,level){try{const saved=JSON.parse(localStorage.getItem(PROGRESS_KEY)||"null");if(saved&&saved.language===language&&saved.mode===mode&&(mode!=="challenge"||saved.level===level)){state.solved=Math.max(0,Math.min(N,Number(saved.solved)||0));state.coins=Math.max(0,Number(saved.coins)||0);return state.solved;}}catch(err){console.warn("Saved progress could not be read:",err);}return 0;}
function start() {
  cam.y=2.3;cam.yaw = 0; state.health=3;state.batsCleared=0;state.invulnerableUntil=0;ensureDamageUI();healthHud.textContent="♥ ♥ ♥";state.playing = true; $("start").hidden = true; document.activeElement.blur();
  keyBoxes.forEach((b,i)=>{b.group.visible=!state.learning&&i===state.solved&&state.keys.has(i)&&!state.boxKeys.has(i);b.lid.rotation.x=0;b.lid.position.y=1.08;b.opened=false;b.rewardCoins.visible=false;b.light.visible=false;});
  learningScrolls.forEach(s=>s.group.visible=state.learning&&!s.found);
   if(state.learning||state.challenge){coins.forEach(c=>c.m.visible=false);keyItems.forEach(k=>{k.key.visible=false;k.light.visible=false;k.halo.visible=false;k.spark.visible=false;});keyBoxes.forEach(b=>{b.light.visible=false;b.halo.visible=false;b.spark.visible=false;});}
  setWheelWarning(false);
  hazardWheels.forEach(h=>h.warningActive=false);
  if(!audio||audio.state==="closed")audio=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==="suspended")audio.resume().catch(err=>console.warn("Audio could not resume:",err));
  for (let i = 0; i < state.solved; i++) { state.keys.add(i); state.seen.add(i); }
  if (state.solved > 0) cam.z = gateZ(state.solved-1) - 3;
  const touch=$("touchControls");if(touch)touch.hidden=false;
}
function setRealm(language){
 state.language=language;
 pythonRealmDecor.forEach(g=>g.visible=language==="python");
 pythonCommonDecor.forEach(g=>g.visible=language==="python");
 goRealmDecor.forEach(g=>g.visible=language==="go");
 realmPaletteMeshes.forEach(({mesh,original})=>mesh.material.color.set(original));
 terrainMeshes.forEach(m=>m.visible=language==="python");
 pathMeshes.forEach(m=>m.visible=language==="python");
 goCourtyard.forEach(m=>m.visible=language==="go");
 goHideObjects.forEach(o=>o.visible=language==="python");
 scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.color){
   if(!o.userData.realmBaseColor)o.userData.realmBaseColor=o.material.color.clone();
   const hsl={h:0,s:0,l:0};o.userData.realmBaseColor.getHSL(hsl);
   o.material.color.copy(o.userData.realmBaseColor);
 }});
 sea.visible=language==="python";

 scene.fog.color.set(language==="go"?0xc9c1a8:0xd98f9a);
 sun.color.set(language==="go"?0xffe2b3:0xffd2a8);
 const hemi=scene.children.find(o=>o.isHemisphereLight);
 if(hemi){hemi.color.set(language==="go"?0xfff0d2:0xb9c4ff);hemi.groundColor.set(language==="go"?0x52634a:0x4a5a3a);}
}
function startLearning(language){
  flyingBats.forEach(b=>{b.group.visible=false;b.active=false;});

  setRealm(language);state.challenge=false;state.learning=true; state.solved=0; state.learned.clear();
  state.keys.clear(); state.boxKeys.clear(); state.codeKeys.clear(); state.submitted.clear(); state.seen.clear(); state.won=false;state.coins=0;restoreLocalProgress(language,"learning",""); cam.x=0; cam.z=6;
  learningScrolls.forEach(s=>{s.found=false;s.group.visible=true;});
  start(); banner(language==="python"?"Welcome to the Emerald Grove":"Welcome to the Pink Palace",`Your ${language.toUpperCase()} journey begins. Find the glowing scrolls.`);
}
// Learning buttons are handled by the immersive Learning Atelier in index.html.
let pendingChallengeLanguage="python";
function chooseChallenge(language){pendingChallengeLanguage=language;$("difficulty").hidden=false;}
$("pythonChallenge").onclick=()=>chooseChallenge("python");
$("goChallenge").onclick=()=>chooseChallenge("go");
$("difficultyClose").onclick=()=>$("difficulty").hidden=true;
$("beginnerChallenge").onclick=()=>startChallenge(pendingChallengeLanguage,"beginner");
$("advancedChallenge").onclick=()=>startChallenge(pendingChallengeLanguage,"adventurous");
function startChallenge(language,level){
  flyingBats.forEach((bat,i)=>{bat.active=level==="adventurous";bat.group.visible=level==="adventurous";});

  setRealm(language);state.learning=false;state.challenge=true;state.challengeLevel=level;state.health=3;
  state.solved=0;state.coins=0;state.keys.clear();state.boxKeys.clear();state.codeKeys.clear();state.submitted.clear();state.seen.clear();state.won=false;state.wallTrialDone=false;restoreLocalProgress(language,"challenge",level);
  state.address="challenge-"+language+"-"+level;state.save=false;cam.x=0;cam.z=6;
  $("difficulty").hidden=true;start();
  banner(level==="beginner"?"Beginner challenge":"Adventurous challenge",
    language.toUpperCase()+" · "+(level==="beginner"?"Build confidence with core logic.":"Solve tougher multi-step code trials."));
}

$("check").onclick = check;
$("toChallenge").onclick = () => {
  $("learnStage").hidden = true;
  if(state.learning){$("learningQuizStage").hidden=false;$("stageLabel").textContent="PRACTICE QUIZ";}
  else{$("challengeStage").hidden=false;$("stageLabel").textContent="KNOWLEDGE CHECK";$("answer").focus();}
};
$("close").onclick = closePuzzle;
$("hintBtn").onclick = () => $("msg").textContent = CHAMBERS[state.solved].hint;

$("skyJourney").onclick=()=>{ $("win").hidden=true;state.won=false;state.open=false;cam.x=28;cam.y=9.35;cam.z=END-38;showTrial("sky",0); };
$("again").onclick = () => {try{localStorage.removeItem(PROGRESS_KEY);}catch(e){}location.reload();};
$("gateClose").onclick=()=>{$("gatePanel").hidden=true;state.gatePanelChapter=state.solved;state.open=false;};
function returnToWorlds(){state.playing=false;state.open=false;$("puzzle").hidden=true;$("gatePanel").hidden=true;$("win").hidden=true;$("hud").hidden=true;$("start").hidden=false;const touch=$("touchControls");if(touch)touch.hidden=true;for(const k in keys)keys[k]=false;}
$("exitGame").onclick=returnToWorlds; $("exitWin").onclick=returnToWorlds;

addEventListener("keydown", e => {
  if (e.code === "Escape") { if (!$("puzzle").hidden) closePuzzle(); else if (!$("gatePanel").hidden) { $("gatePanel").hidden=true; state.open=false; } else if(state.playing){returnToWorlds();} return; }
  if (state.open) {
    if (e.code === "Enter" && !$("puzzle").hidden) check();
    return;
  }
  keys[e.code] = true;
  if (!state.playing) return;
  if (e.code === "KeyH" && !state.learning && !state.challenge) { state.hintActive=true; banner("A little clue","Look for a soft golden shimmer in this royal garden."); setTimeout(()=>state.hintActive=false,5000); }
  if (e.code === "KeyE" && state.learning && nearGate()) {
    e.preventDefault();if(state.learned.has(state.solved))openPuzzle();
  }
});
addEventListener("keyup", e => keys[e.code] = false);
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
let drag = null;
const view=$("view"),touchControls=$("touchControls");
if(touchControls)touchControls.querySelectorAll("[data-key]").forEach(button=>{
  const code=button.dataset.key,down=e=>{e.preventDefault();keys[code]=true;button.setPointerCapture?.(e.pointerId);},up=e=>{e.preventDefault();keys[code]=false;};
  button.addEventListener("pointerdown",down);button.addEventListener("pointerup",up);button.addEventListener("pointercancel",up);button.addEventListener("lostpointercapture",up);
});
view.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); });
view.addEventListener("pointerup", () => drag = null);
view.addEventListener("pointermove", e => {
  if (!drag) return;
  cam.yaw += (e.clientX - drag[0])*0.004;
  cam.pitch = Math.max(-0.9, Math.min(0.9, cam.pitch - (e.clientY - drag[1])*0.004));
  drag = [e.clientX, e.clientY];
});

CHAMBERS.forEach(() => $("dots").appendChild(document.createElement("i")));

let last = 0, lastHud = 0, lastFrameDraw = 0;
function frame(t) {
  if (t-lastFrameDraw < 32) { requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (t-last)/1000); last = t; lastFrameDraw = t;
  move(dt);
  updateWheelWarning();
  if (state.playing) collect(); else cam.yaw = Math.sin(t/5000)*0.2;
  const w = innerWidth, h = innerHeight, size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 0.72)); renderer.setSize(w, h, false);
    camera.aspect = w/h; camera.updateProjectionMatrix();
  }
  camera.position.set(cam.x, cam.y||2.3, cam.z);
  camera.rotation.set(cam.pitch, -cam.yaw, 0);
  sky.position.copy(camera.position); stars.position.set(cam.x, 0, cam.z);
  moon.position.set(cam.x-110, 110, cam.z-300);
  sun.position.set(cam.x-18, 30, cam.z+6); sun.target.position.set(cam.x, 0, cam.z-10);
  for(let ai=gateUnlockAnimations.length-1;ai>=0;ai--){
    const anim=gateUnlockAnimations[ai],elapsed=t-anim.started,p=Math.min(1,elapsed/anim.duration),eased=1-Math.pow(1-p,3);
    anim.keys.forEach(({mesh,start,target,side})=>{mesh.position.lerpVectors(start,target,eased);mesh.rotation.z=side*.22*(1-eased)+(p>.76?side*((p-.76)/.24)*.06:0);mesh.rotation.y=Math.sin(p*Math.PI)*.12;});
    if(p>=1){const lift=Math.min(1,(elapsed-anim.duration)/430),shackle=anim.lock.children[0],inner=anim.lock.children[1];shackle.position.y=.53+lift*.48;shackle.rotation.z=lift*.18;inner.position.y=.53+lift*.48;inner.rotation.z=lift*.18;}
    if(elapsed>anim.duration+650)finishGateUnlock(anim);
  }
  for(let ci=gateCelebrations.length-1;ci>=0;ci--){
    const fx=gateCelebrations[ci],elapsed=(t-fx.started)/1000,p=Math.min(1,elapsed/1.15);
    fx.rings.forEach((ring,i)=>{ring.scale.setScalar(1+p*(3.2+i*.65));ring.material.opacity=(1-p)*.92;});
    for(let i=0;i<fx.velocities.length;i++){
      const v=fx.velocities[i],k=i*3;
      fx.positions[k]=v.x*elapsed;
      fx.positions[k+1]=2.8+v.y*elapsed-2.2*elapsed*elapsed;
      fx.positions[k+2]=v.z*elapsed;
    }
    fx.geometry.attributes.position.needsUpdate=true;fx.material.opacity=1-p;fx.flash.intensity=3.2*(1-p);
    if(p>=1){scene.remove(fx.group);fx.geometry.dispose();fx.material.dispose();fx.rings.forEach(r=>r.material.dispose());gateCelebrations.splice(ci,1);}
  }
  gates.forEach((g,i)=>{
    const target=i<state.solved?1:0;
    g.userData.openProgress=Math.min(target,g.userData.openProgress+dt*1.35);
    g.children.forEach((hinge,j)=>{hinge.rotation.y=(j===0?-1:1)*g.userData.openProgress*1.28;});
  });
  if(palaceDoorTarget)palaceDoorProgress=Math.min(1,palaceDoorProgress+dt*1.8);
  palaceDoors.forEach(({hinge,side})=>{hinge.rotation.y=side*palaceDoorProgress*1.48;});
  if(palaceBlocker>=0) solids[palaceBlocker][0]=palaceDoorProgress>.86?1000:0;
  keyBoxes.forEach((b,i)=>{b.group.visible=!state.learning&&i===state.solved&&state.keys.has(i)&&(!state.boxKeys.has(i)||b.opened);});
   keyItems.forEach((k, i) => {
     const started=keyCollecting.get(i),fading=started!==undefined;
     const active=!state.learning && i===state.solved && (!state.keys.has(i)||fading);
     k.key.visible=active;k.light.visible=active;k.halo.visible=active;k.spark.visible=active;
     k.key.rotation.y=t/500;
     if(fading){
       const p=Math.min(1,(performance.now()-started)/850),remain=1-p;
       k.key.scale.copy(k.baseScale).multiplyScalar(Math.max(.001,remain));
       k.key.position.y=k.baseY+Math.sin(t/360+i)*.18+p*1.25;
       k.halo.material.opacity=.72*remain;k.spark.intensity=2.6*remain;
       if(p>=1){keyCollecting.delete(i);k.key.visible=false;k.light.visible=false;k.halo.visible=false;k.spark.visible=false;k.key.scale.copy(k.baseScale);}
     }else{
       k.key.scale.copy(k.baseScale);k.key.position.y=k.baseY+Math.sin(t/360+i)*.28;
       k.halo.rotation.z=t/1500;k.halo.material.opacity=.48+.34*(.5+.5*Math.sin(t/260));
       k.spark.intensity=1.4+1.2*(.5+.5*Math.sin(t/300));
     }
   });
   keyBoxes.forEach((b,i)=>{const active=!state.learning&&i===state.solved&&!state.boxKeys.has(i);b.light.visible=active;b.halo.visible=active;b.spark.visible=active;b.halo.rotation.z=-t/1700;b.halo.material.opacity=.42+.3*(.5+.5*Math.sin(t/330));b.spark.intensity=1.2+1.1*(.5+.5*Math.sin(t/380));});
  spin.forEach(m => m.rotation.y = t/600);
  hazardWheels.forEach((h,i)=>{h.rig.position.x=Math.sin(t/680+h.phase)*4.4;h.wheel.rotation.z=t/260*(i%2?-1:1);});
  flyingBats.forEach((b,i)=>{
    const elapsed=t/1000+b.phase, swoop=(state.challenge&&state.challengeLevel==="adventurous"&&Math.sin(elapsed*1.35)>0.72);
    const guardingChest=state.challenge&&state.challengeLevel==="adventurous"&&state.keys.has(i)&&!state.boxKeys.has(i);
    const targetX=swoop?cam.x:(guardingChest?(keyBoxes[i]?.x??b.homeX):b.homeX+Math.sin(elapsed*.8)*2.4);
    const targetZ=swoop?cam.z-.65:(guardingChest?(keyBoxes[i]?.z??b.homeZ):b.homeZ+Math.cos(elapsed*.65)*1.7);
    b.group.position.x+=(targetX-b.group.position.x)*Math.min(1,dt*(swoop?2.8:1.15));
    b.group.position.z+=(targetZ-b.group.position.z)*Math.min(1,dt*(swoop?2.8:1.15));
    b.group.position.y=4.2+Math.sin(elapsed*3.2)*.55+(swoop?-.8:0);
    b.group.rotation.y=Math.atan2(cam.x-b.group.position.x,cam.z-b.group.position.z);
    b.mixer.update(dt);
    if(state.playing&&state.challenge&&state.challengeLevel==="adventurous"&&b.active&&Math.hypot(cam.x-b.group.position.x,cam.z-b.group.position.z)<2.05&&performance.now()>b.lastHit){
      b.lastHit=performance.now()+2600;hurt("A swooping castle bat");
      if(state.challenge&&state.challengeLevel==="adventurous"&&!state.open){showTrial("bat",state.solved,b);}
    }
    if(state.playing&&state.challenge&&state.challengeLevel==="adventurous"&&swoop&&!b.shrieked&&audio&&audio.state==="running"){
      b.shrieked=true;const o=audio.createOscillator(),g=audio.createGain();o.type="sawtooth";o.frequency.setValueAtTime(760,audio.currentTime);o.frequency.exponentialRampToValueAtTime(260,audio.currentTime+.34);g.gain.setValueAtTime(.0001,audio.currentTime);g.gain.exponentialRampToValueAtTime(.055,audio.currentTime+.04);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.38);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.4);
    }else if(!swoop)b.shrieked=false;
  });
  learningScrolls.forEach((s,i)=>{if(state.learning&&!s.found){s.group.position.y=s.baseY+Math.sin(t/520+i)*.18;s.group.rotation.y=Math.sin(t/1300+i)*.16;s.group.rotation.z=Math.sin(t/700+i)*.045;}});
  flames.forEach((f, i) => f.scale.setScalar(1 + 0.25*Math.sin(t/90 + i*3)));
  if(seaMaterial.userData.shader)seaMaterial.userData.shader.uniforms.uSeaTime.value=t/1000;
  if(healthHud)healthHud.hidden=!state.playing||state.learning;
  if (t-lastHud > 120) { hud(); lastHud = t; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

try {
  await loadModels();
  buildWorld();
  $("loading").textContent = ""; $("pythonStart").disabled = $("goStart").disabled = $("pythonChallenge").disabled = $("goChallenge").disabled = false;
  requestAnimationFrame(frame);
} catch (err) {
  $("loading").textContent = "Could not load the world. Refresh the page.";
  console.error(err);
}
window.game = { state, cam, params, keyItems, keyBoxes, hazardWheels, flyingBats, END, gateZ };   // used by tests
