// The World Beyond: a Three.js fantasy learning adventure with Go practice challenges.
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const $ = id => document.getElementById(id);
const GAP = 26, N = CHAMBERS.length;
const gateZ = i => -GAP*(i+1);
const END = gateZ(N-1) - 30;   // great hall
const state = { language: "go", address: "", solved: 0, open: false, playing: false, save: false, coins: 0,
  keys: new Set(), boxKeys: new Set(), codeKeys: new Set(), submitted: new Set(), seen: new Set(), learned: new Set(), stay: false, won: false, learning:false, challenge:false, challengeLevel:"beginner", hintActive:false };
const cam = { x: 0, z: 6, yaw: 0, pitch: -0.04 };
const keys = {};

const renderer = new THREE.WebGLRenderer({ canvas: $("view"), antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 600);
camera.rotation.order = "YXZ";
scene.fog = new THREE.Fog(0xd98f9a, 45, 170);
scene.add(new THREE.HemisphereLight(0xb9c4ff, 0x4a5a3a, 1.5));
const sun = new THREE.DirectionalLight(0xffd2a8, 2.4);
sun.castShadow = true;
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

const seaGeo = new THREE.PlaneGeometry(900, 900, 90, 90).rotateX(-Math.PI/2);
const sea = add(seaGeo, new THREE.MeshStandardMaterial({ color: 0x2b5c9c, roughness: 0.35, metalness: 0.25, flatShading: true }), 0, -11, 0);

// ---- models ----
const HEX = ["building_castle_blue","building_castle_red","building_tower_A_blue","building_tower_A_red","building_tower_B_blue",
  "building_windmill_blue","building_well_blue","building_home_A_blue","building_church_blue","tree_single_A","tree_single_B",
  "trees_A_medium","trees_B_small","rock_single_A","rock_single_C","mountain_A_grass_trees","mountain_B_grass_trees","cloud_big"];
const DUN = ["chest","chest_gold","key","torch_lit","banner_blue","banner_red","pillar_decorated","wall","wall_doorway",
  "wall_archedwindow_open","shelf_large","coin","coin_stack_large","barrel_large","crates_stacked","candle_triple","table_long_decorated_A"];
const models = {};
async function loadModels() {
  const loader = new GLTFLoader();
  const all = [...HEX.map(n => [n, n+".gltf"]), ...DUN.map(n => [n, n+".glb"])];
  let done = 0;
  await Promise.all(all.map(async ([name, file]) => {
    const g = (await loader.loadAsync("assets/"+file)).scene;
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    models[name] = g;
    $("loading").textContent = `Building the world... ${Math.round(++done/all.length*100)}%`;
  }));
}
// Place a model so that it is `height` units tall and stands on y.
function place(name, x, y, z, height, rot = 0, parent = scene) {
  if(name==="pillar_decorated"){const empty=new THREE.Group();parent.add(empty);return empty;}
  const g = models[name].clone(true);
  const box = new THREE.Box3().setFromObject(models[name]);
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
const gates = [], keyItems = [], keyBoxes = [], coins = [], spin = [], flames = [], learningScrolls = [];
const pythonRealmDecor = [], goRealmDecor = [], pythonCommonDecor = [];
let treasureGlow;
const GROUND = [0x4f8f6a, 0x5ea35c, 0x8a8f74, 0x3f7d5c, 0x9a8570, 0x6d78a8, 0x8a6f96, 0x7b7fa8];

function buildIsland(i) {
  const z = gateZ(i), mid = z + GAP/2, c = color(CHAMBERS[i].color);
  const beforeGo = new Set(scene.children);
  island(0, 0, mid, 12.6, 13, GROUND[i]);
  for (let k = 0; k < 13; k++) {                                   // stone path
    const t = add(new THREE.BoxGeometry(3.6, 0.12, 1.6), matte(k%2 ? 0xb9aeb8 : 0xa79cae), 0, 0.03, z + 1 + k*2);
    t.receiveShadow = true; pathMeshes.push(t);
  }
  for (const x of [-4.4, 4.4]) {                                   // gate towers and barrier
    prop(i%2 ? "building_tower_A_red" : "building_tower_A_blue", x*1.12, z, 8, 0, 1.6);
    place("torch_lit", x*0.62, 1.2, z+0.9, 1.3);
    flames.push(add(new THREE.SphereGeometry(0.14, 8, 6), glow(0xffb45a), x*0.62, 2.6, z+0.9));
  }
  const barrier = new THREE.Group(); scene.add(barrier);
  add(new THREE.PlaneGeometry(6.4, 5.6), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.28,
    side: THREE.DoubleSide, depthWrite: false }), 0, 2.8, z, barrier);
  for (let x = -2.8; x <= 2.8; x += 0.8) add(new THREE.BoxGeometry(0.07, 5.6, 0.07), glow(c), x, 2.8, z, barrier);
  gates.push(barrier);
  for (const s of [-1, 1]) for (let x = 6.6; x <= 11; x += 2.2)    // tree line closing the sides of the gate
    place("trees_A_medium", s*x, 0, z, 3.4, x*3);

  const side = i%2 ? 1 : -1;                                       // the hidden key
  const kx = side*6.4, kz = z + 13;
  const key = place("key", kx, 1.2, kz, 1.3); key.rotation.z = 0.3;
  const light = beam(kx, kz, 0xffd45c, 7);
  keyItems.push({ x: kx, z: kz, key, light });
  // A second key is waiting inside a nearby treasure box.
  const bx=-side*6.4, bz=z+13;
  const box=new THREE.Group();
  const base=add(new THREE.BoxGeometry(1.5,.82,1.1),matte(0x8a5429),0,.48,0,box);
  const lid=add(new THREE.BoxGeometry(1.58,.42,1.16),matte(0xe2b34f),0,1.08,0,box);
  const band=add(new THREE.BoxGeometry(.18,1.25,1.2),matte(0xffd66e),0,.72,0,box);
  box.position.set(bx,0,bz); scene.add(box);
  const boxGlow=beam(bx,bz,0xffd45c,0.8); boxGlow.material.opacity=0.025;
  keyBoxes.push({x:bx,z:bz,group:box,lid,light:boxGlow,opened:false});

  for (let k = 0; k < 5; k++) {                                    // coins
    const x = Math.sin(k*1.7+i)*3.2, cz = z + 4 + k*4.2;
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

  // Two genuinely different realm sets are built once, then toggled by the selected path.
  const grove = new THREE.Group(); grove.visible = false; scene.add(grove); pythonRealmDecor.push(grove);
  const palace = new THREE.Group(); palace.visible = false; scene.add(palace); goRealmDecor.push(palace);
  // Go realm: imported GLTF environment models only; no decorative primitive shapes.
  const estate=new THREE.Group();estate.visible=false;scene.add(estate);goRealmDecor.push(estate);
  const grandPalace=place("building_castle_red",0,0,mid+13,20,0,estate);
  grandPalace.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  place("building_tower_A_red",-10,0,mid+5,10,0,estate);
  place("building_tower_A_red",10,0,mid+5,10,0,estate);
  place("building_castle_red",0,0,mid-7,8,Math.PI,estate);
  for(let n=0;n<8;n++){
    const side=n%2===0?-1:1, px=side*(9.5+(n%3)*1.5), pz=mid-10+n*3.5;
    place(n%3===0?"trees_A_medium":"tree_single_A",px,0,pz,4.5+(n%2),n*.37,estate);
  }
  for(let n=0;n<5;n++){
    const side=n%2===0?-1:1;
    place(n%2===0?"rock_single_A":"rock_single_C",side*(12.5+(n%2)),0,mid-8+n*5,1.8,0,estate);
  }
  for(let n=0;n<4;n++){
    const zoff=mid-11+n*7;
    place("wall",-13,0,zoff,3,Math.PI/2,estate);
    place("wall",13,0,zoff,3,Math.PI/2,estate);
  }
  const estateGround=add(new THREE.PlaneGeometry(30,34),matte(0x777b68),0,-.12,mid,estate);
  estateGround.rotation.x=-Math.PI/2;estateGround.receiveShadow=true;goCourtyard.push(estateGround);
  // A walk-in royal hall with side galleries and a sealed rear vault.
  const interior=new THREE.Group();estate.add(interior);
  const floor=add(new THREE.PlaneGeometry(17,42),matte(0xc8bda5),0,.035,mid-4,interior);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  const wallAt=(name,x,z,height=5,rot=0)=>place(name,x,0,z,height,rot,interior);
  for(const side of [-1,1])for(const dz of [mid+6,mid-4,mid-14,mid-24])wallAt("wall",side*8.3,dz,5,Math.PI/2);
  // Grand entrance and arched rear doorway frame the central gallery.
  wallAt("wall_archedwindow_open",-4.2,mid+16,5);wallAt("wall_archedwindow_open",4.2,mid+16,5);wallAt("wall_doorway",0,mid+16,5);
  wallAt("wall_archedwindow_open",-4.2,mid-25,5);wallAt("wall_archedwindow_open",4.2,mid-25,5);wallAt("wall_doorway",0,mid-25,5);
  for(const side of [-1,1]){
    wallAt("wall_archedwindow_open",side*8.1,mid-9,4.6,Math.PI/2);
    wallAt("shelf_large",side*6.6,mid-8,2.5,side*Math.PI/2);
    place("banner_red",side*7.7,2,mid+8,3.2,side*Math.PI/2,interior);
    place("torch_lit",side*7.4,1.2,mid+3,1.8,0,interior);
    place("candle_triple",side*5.6,0,mid-3,1.5,0,interior);
    flames.push(add(new THREE.SphereGeometry(.13,10,8),glow(0xffb45a),side*7.4,2.9,mid+3,interior));
  }
  // A ceremonial reading table leads into the concealed treasure chamber.
  place("table_long_decorated_A",0,0,mid-7,1.1,0,interior);
  place("coin_stack_large",-2.2,0,mid-7,1,0,interior);place("coin_stack_large",2.2,0,mid-7,1,0,interior);
  wallAt("wall_doorway",0,mid-18,5);
  place("chest_gold",0,0,mid-21,2.4,0,interior);
  const vaultGlow=new THREE.PointLight(0xffcf75,2.8,22);vaultGlow.position.set(0,3,mid-20);interior.add(vaultGlow);
}

function buildHall() {                     // the great hall behind the last gate
  island(0, 0, END+8, 24, 20, 0x8a7ea6);
  const W = 4, sizeBox = new THREE.Box3().setFromObject(models.wall);
  const wh = W * (sizeBox.max.y - sizeBox.min.y) / (sizeBox.max.x - sizeBox.min.x);
  const wallAt = (name, x, z, rot) => place(name, x, 0, z, wh, rot);
  for (let k = -2; k <= 2; k++) {
    wallAt(k ? "wall_archedwindow_open" : "wall", k*W, END-8, 0);
    if (k) wallAt(Math.abs(k) === 1 ? "wall_archedwindow_open" : "wall", k*W, END+14, 0);
  }
  for (let k = 0; k < 5; k++) for (const s of [-1,1]) wallAt(k%2 ? "wall_archedwindow_open" : "wall", s*10, END-6+k*W+0.5, Math.PI/2);
  for (let x = -10; x <= 10; x += 2.5) solids.push([x, END-8, 1.6]);
  for (let k = 0; k <= 9; k++) for (const s of [-1,1]) solids.push([s*10, END-8+k*2.4, 1.3]);
  for (let k = 0; k < 4; k++) for (const s of [-1,1]) {
    prop("pillar_decorated", s*5.5, END-3+k*4.6, wh, 0, 1);
    place("torch_lit", s*8.8, 1.4, END-3+k*4.6, 1.3);
    flames.push(add(new THREE.SphereGeometry(0.14, 8, 6), glow(0xffb45a), s*8.8, 2.8, END-3+k*4.6));
    if (k < 3) place(k%2 ? "banner_blue" : "banner_red", s*9.5, 1.8, END-.5+k*4.6, 2.4, -s*Math.PI/2);
  }
  for (const s of [-1,1]) { prop("table_long_decorated_A", s*7.6, END+4, 1.2, Math.PI/2, 1.8); prop("coin_stack_large", s*2.8, END-6, 1, s, 0.8); }
  prop("chest_gold", 0, END-5.5, 2.2, 0, 1.4);
  treasureGlow = new THREE.PointLight(0xffd76a, 0, 30);
  treasureGlow.position.set(0, 4, END-5.5);
  scene.add(treasureGlow);
  beam(0, END-5.5, 0xffd76a, 14);
  place("building_castle_blue", 0, -2, END-26, 24);
  for (const s of [-1,1]) place("building_tower_B_blue", s*17, -1, END-12, 17);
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
function beep(notes, type = "sine") {
  if (!audio) return;
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i*0.09;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t+0.3);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t+0.3);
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
function openGate(i) { beep([392,523,659,784,988]); banner(state.learning ? "Learning gate opened" : "The ancient gate awakens", i+1 < N ? "The passage is open. Jump across to the next realm." : "The great palace awaits."); }
function showGatePanel(){
 state.open=true; $("gateFeedback").textContent="Submit both keys to awaken the gate.";
 $("slotOne").disabled=!state.keys.has(state.solved); $("slotTwo").disabled=!state.boxKeys.has(state.solved);
 $("slotOne").textContent=state.submitted.has("hidden")?"✓ Golden key submitted":"✧ Submit golden key";
 $("slotTwo").textContent=state.submitted.has("box")?"✓ Box key submitted":"✧ Submit box key";
 $("gatePanel").hidden=false;
}
function submitGateKey(which){
 if(which==="hidden"&&!state.keys.has(state.solved))return;
 if(which==="box"&&!state.boxKeys.has(state.solved))return;
 state.submitted.add(which); beep(which==="hidden"?[523,659]:[784,988,1174]);
 $(which==="hidden"?"slotOne":"slotTwo").textContent="✓ "+(which==="hidden"?"Golden":"Box")+" key submitted";
 $(which==="hidden"?"slotOne":"slotTwo").disabled=true;
 if(state.submitted.has("hidden")&&state.submitted.has("box")){
   $("gateFeedback").textContent="Both seals resonate… the gate is opening!";
   beep([392,494,587,784,988,1174]);
   const gate=gates[state.solved]; if(gate){gate.traverse(o=>{if(o.material&&o.material.transparent)o.material.opacity=0.04;});gate.position.y=-7;}
   setTimeout(()=>{ $("gatePanel").hidden=true; state.open=false; state.submitted.clear(); advance(); },1100);
 }
}

function move(dt) {
  if (!state.playing || state.open) return;
  const f = (keys.KeyW||keys.ArrowUp?1:0) - (keys.KeyS||keys.ArrowDown?1:0);
  const r = (keys.KeyD||keys.ArrowRight?1:0) - (keys.KeyA||keys.ArrowLeft?1:0);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), v = (keys.ShiftLeft ? 12 : 8)*dt/Math.max(1, Math.hypot(f, r));
  let x = cam.x + (s*f + c*r)*v, z = cam.z + (-c*f + s*r)*v;
  for (const [ox, oz, or] of solids) {                             // push out of props
    const dx = x-ox, dz = z-oz, d = Math.hypot(dx, dz);
    if (d < or && d > 0) { x = ox + dx/d*or; z = oz + dz/d*or; }
  }
  const limit = state.solved < N ? gateZ(state.solved)+1.6 : END-7;
  const wide = state.language==="go" ? 13.2 : (z < END+14 ? 9.2 : 10.6);
  cam.x = Math.max(-wide, Math.min(wide, x));
  cam.z = Math.max(limit, Math.min(11, z));
  if (state.solved < N && cam.z - gateZ(state.solved) < 2.5) cam.x = Math.max(-3, Math.min(3, cam.x));
}

const near = (x, z, d) => Math.hypot(cam.x-x, cam.z-z) < d;
const nearGate = () => state.solved < N && cam.z - gateZ(state.solved) < 4.2;
const hasKey = (i = state.solved) => state.keys.has(i);

let pendingRelic=null;
function showRelicRiddle(kind,index){
  const go=state.language==="go";pendingRelic={kind,index};state.open=true;
  $("relicTitle").textContent=kind==="key"?"The key bears a strange inscription":"The treasure chest is sealed";
  $("relicQuestion").textContent=kind==="key"?(go?"In Go, which operator declares a new local variable?":"In Python, which operator assigns a value to a variable?"):"Which keyword starts a conditional branch in both Python and Go?";
  const options=kind==="key"?(go?[":=","==","=>"]:["=","==",":="]):["for","if","func"];
  const answers=$("relicAnswers");answers.replaceChildren();
  $("relicFeedback").textContent=kind==="key"?"A whisper says: Knowledge is the first key.":"The lock clicks softly. One final thought will reveal what is inside.";
  options.forEach((label,n)=>{const b=document.createElement("button");b.className="primary";b.textContent=label;b.onclick=()=>answerRelic(n);answers.appendChild(b);});
  $("relicRiddle").hidden=false;
}
function answerRelic(choice){
  if(!pendingRelic)return;
  const {kind,index}=pendingRelic,go=state.language==="go";
  const correct=kind==="key"?choice===0:choice===1;
  if(!correct){$("relicFeedback").textContent="Not quite. Read the language clue and try again.";beep([220,196]);return;}
  if(kind==="key"){state.keys.add(index);keyItems[index].key.visible=false;keyItems[index].light.visible=false;banner("The first seal is yours","A second golden glimmer is waiting nearby.");beep([660,880,1320]);}
  else{state.boxKeys.add(index);const b=keyBoxes[index];b.opened=true;b.lid.rotation.x=-0.9;b.lid.position.y=1.25;b.light.visible=false;banner("The chest has opened","You found the second seal. Return to the gate and solve its code riddle.");beep([784,988,1174]);}
  pendingRelic=null;$("relicRiddle").hidden=true;state.open=false;
}
$("relicClose").onclick=()=>{pendingRelic=null;$("relicRiddle").hidden=true;state.open=false;};

function collect() {
  if(state.open)return;
  learningScrolls.forEach(s=>{if(state.learning && !s.found && near(s.x,s.z,2.4)){s.found=true;s.group.visible=false;state.learned.add(s.index);beep([523,659,784,1047]);banner("A new lesson awaits",LEARNING_PATH[state.language || "python"][s.index].label+" · Your lesson is ready.");openPuzzle();}});
  if (!state.learning && state.solved<N) {
    const i=state.solved,k=keyItems[i],b=keyBoxes[i];
    if(!state.keys.has(i)&&k&&near(k.x,k.z,2.3))showRelicRiddle("key",i);
    else if(state.keys.has(i)&&!state.boxKeys.has(i)&&b&&near(b.x,b.z,2.0))showRelicRiddle("box",i);
  }
  if (!state.learning) coins.forEach(c => {
    if (c.m.visible && near(c.x, c.z, 1.1)) { c.m.visible = false; state.coins++; beep([988,1318], "triangle"); }
  });
  const island = Math.floor(-(cam.z-0)/GAP);
  if (island >= 0 && island < N && !state.seen.has(island)) {
    state.seen.add(island);
    banner(`Chapter ${island+1}: ${CHAMBERS[island].name}`, state.learning ? "Find the glowing lesson scroll." : "Explore carefully. Press H if you need a clue to the hidden key.");
  }
  if (!state.won && state.solved === N && near(0, END-5.5, 3)) {
    state.won = true; if(!state.learning) state.coins += 100; beep([523,659,784,1047,1319]);
    if(state.learning){$("win").querySelector("h2").textContent="Learning path complete";$("win").querySelectorAll("p")[0].textContent="YOU MASTERED THE WORLD BEYOND";$("win").querySelectorAll("p")[1].textContent="You explored the ${state.language.toUpperCase()} learning path and completed its programming challenges.";$("winGoldLine").hidden=true;}else{$("win").querySelector("h2").textContent="The World Beyond is yours";$("winGoldLine").hidden=false;}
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
  $("key").textContent = state.solved >= N ? "" : `Keys: ${state.keys.has(state.solved)?1:0}/2`;
  [...$("dots").children].forEach((d, i) => d.style.background =
    i < state.solved ? "#"+color(CHAMBERS[i].color).getHexString() : "#ffffff30");
  $("tip").textContent = !state.playing || state.open ? ""
    : state.won ? "You claimed the treasure. Well done!" : state.learning && state.solved < N && !state.learned.has(state.solved) ? "Find the glowing parchment on this island and study its lesson." : state.solved === N ? (state.learning ? `You completed the ${state.language.toUpperCase()} path. Open the final hall.` : "Open the golden chest in the great hall.")
    : nearGate() ? (state.learning ? (state.learned.has(state.solved) ? "Find the lesson and study "+CHAMBERS[state.solved].name : "Find this island’s glowing lesson scroll.") : (state.keys.has(state.solved) && state.boxKeys.has(state.solved) ? (state.codeKeys.has(state.solved)?"Both keys found — return to the gate and solve its code riddle.":"Return to the gate to solve its code riddle.") : state.keys.has(state.solved) ? "Find the hidden treasure box. Its golden shimmer is very faint." : "Find the first golden key in this realm."))
    : state.keys.has(state.solved) && state.boxKeys.has(state.solved) ? "Return to the gate and solve its code riddle." : state.keys.has(state.solved) ? "Find the hidden treasure box for your second key." : "Find the first golden key in this realm.";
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
function advance() { state.solved++; if(!state.learning) state.coins += 10; closePuzzle(); openGate(state.solved-1); }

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
    return;
  }
  $("msg").textContent = "Correct! The output is " + Number(answer) + ".";
  if(state.learning){$("chain").replaceChildren(button("Continue", advance));}else{state.codeKeys.add(i);beep([659,784,988,1318]);$("msg").textContent="Code accepted! Return to the gate and submit both keys."; $("chain").replaceChildren(button("Return to the gate", closePuzzle));}
}

function showInteraction(kind){
 pendingInteraction=kind;state.open=true;
 $("interactionTitle").textContent=kind==="first"?"Golden Key":"Treasure Box";
 $("interactionText").textContent=kind==="first"?"You found the golden key! Press A to accept it.":"The box is open. A second golden key is inside. Press A to collect it.";
 $("interactionPanel").hidden=false;
}
function start() {
  cam.yaw = 0; state.playing = true; $("start").hidden = true; document.activeElement.blur();
  keyBoxes.forEach((b,i)=>{b.group.visible=!state.learning&&i===state.solved&&!state.boxKeys.has(i);b.lid.rotation.x=0;b.lid.position.y=1.08;b.light.visible=false;});
  learningScrolls.forEach(s=>s.group.visible=state.learning&&!s.found);
  if(state.learning||state.challenge){coins.forEach(c=>c.m.visible=false);keyItems.forEach(k=>{k.key.visible=false;k.light.visible=false;});}
  audio = new (window.AudioContext || window.webkitAudioContext)();
  for (let i = 0; i < state.solved; i++) { state.keys.add(i); state.seen.add(i); }
  if (state.solved > 0) cam.z = gateZ(state.solved-1) - 3;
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
  setRealm(language);state.challenge=false;state.learning=true; state.solved=0; state.learned.clear();
  state.keys.clear(); state.boxKeys.clear(); state.codeKeys.clear(); state.submitted.clear(); state.seen.clear(); state.won=false; cam.x=0; cam.z=6;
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
  setRealm(language);state.learning=false;state.challenge=true;state.challengeLevel=level;
  state.solved=0;state.keys.clear();state.boxKeys.clear();state.codeKeys.clear();state.submitted.clear();state.seen.clear();state.won=false;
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

$("again").onclick = () => location.reload();
$("slotOne").onclick=()=>submitGateKey("hidden"); $("slotTwo").onclick=()=>submitGateKey("box");
$("gateClose").onclick=()=>{$("gatePanel").hidden=true;state.open=false;};
function returnToWorlds(){state.playing=false;state.open=false;$("puzzle").hidden=true;$("gatePanel").hidden=true;$("win").hidden=true;$("hud").hidden=true;$("start").hidden=false;}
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
  if (e.code === "KeyE" && nearGate()) {
    e.preventDefault();
    if(state.learning){if(state.learned.has(state.solved))openPuzzle();}
    else if(state.keys.has(state.solved)&&state.boxKeys.has(state.solved)&&state.codeKeys.has(state.solved))showGatePanel();
    else if(state.keys.has(state.solved)&&state.boxKeys.has(state.solved))openPuzzle();
  }
});
addEventListener("keyup", e => keys[e.code] = false);
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
let drag = null;
const view = $("view");
view.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); });
view.addEventListener("pointerup", () => drag = null);
view.addEventListener("pointermove", e => {
  if (!drag) return;
  cam.yaw += (e.clientX - drag[0])*0.004;
  cam.pitch = Math.max(-0.9, Math.min(0.9, cam.pitch - (e.clientY - drag[1])*0.004));
  drag = [e.clientX, e.clientY];
});

CHAMBERS.forEach(() => $("dots").appendChild(document.createElement("i")));

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t-last)/1000); last = t;
  move(dt);
  if (state.playing) collect(); else cam.yaw = Math.sin(t/5000)*0.2;
  const w = innerWidth, h = innerHeight, size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(w, h, false);
    camera.aspect = w/h; camera.updateProjectionMatrix();
  }
  camera.position.set(cam.x, 2.3, cam.z);
  camera.rotation.set(cam.pitch, -cam.yaw, 0);
  sky.position.copy(camera.position); stars.position.set(cam.x, 0, cam.z);
  moon.position.set(cam.x-110, 110, cam.z-300);
  sun.position.set(cam.x-18, 30, cam.z+6); sun.target.position.set(cam.x, 0, cam.z-10);
  gates.forEach((g, i) => g.position.y = Math.max(-7, i < state.solved ? g.position.y - dt*4 : 0));
  keyBoxes.forEach((b,i)=>{b.group.visible=!state.learning&&i===state.solved&&!state.boxKeys.has(i);});
  keyItems.forEach((k, i) => {
    k.key.visible = !state.learning && i === state.solved && !state.keys.has(i);
    k.light.visible = !state.learning && i === state.solved && !state.keys.has(i);
    k.key.rotation.y = t/500;
  });
  spin.forEach(m => m.rotation.y = t/600);
  learningScrolls.forEach((s,i)=>{if(state.learning&&!s.found){s.group.position.y=s.baseY+Math.sin(t/520+i)*.18;s.group.rotation.y=Math.sin(t/1300+i)*.16;s.group.rotation.z=Math.sin(t/700+i)*.045;}});
  flames.forEach((f, i) => f.scale.setScalar(1 + 0.25*Math.sin(t/90 + i*3)));
  const p = seaGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i)*0.11 + t/900)*0.5 + Math.cos(p.getZ(i)*0.09 + t/1100)*0.5);
  p.needsUpdate = true;
  hud();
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
window.game = { state, cam, params, keyItems, keyBoxes, END, gateZ };   // used by tests
