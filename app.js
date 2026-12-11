let scene, camera, renderer, controls, mallGroup;
let mallState = null;
let activeFloorIndex = 0;
let selectedShopRef = null;
let interactiveGlassMeshes = [];

// Corridor Navigation State (WASD / Arrow Keys)
let walkMode = false;
const keysPressed = {};
let yaw = 0;
let pitch = 0;
let isMouseDragging = false;

const FLOOR_HEIGHT = 7;

window.onload = async function () {
  if (!window.THREE || !THREE.OrbitControls) return showToast("Three.js did not load. Check your internet.");
  initThreeJS();
  await loadMallData();
  setupNavigationControls();
  animate();
};

function showToast(msg) {
  const old = document.querySelector(".toast");
  if (old) old.remove();
  const t = document.createElement("div");
  t.className = "toast";
  t.innerText = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function initThreeJS() {
  const container = document.getElementById("mallCanvas");
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe3e6);
  scene.fog = new THREE.FogExp2(0xdfe3e6, 0.008);

  camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 300);
  camera.position.set(0, 3, 18);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2.5, 0);
  controls.enableDamping = true;

  // Mall Lighting
  scene.add(new THREE.AmbientLight(0xffffff, 0.65));
  const skylight = new THREE.DirectionalLight(0xffffff, 0.35);
  skylight.position.set(10, 40, 15);
  scene.add(skylight);

  mallGroup = new THREE.Group();
  scene.add(mallGroup);

  window.addEventListener("resize", () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
}

// Used only if the server cannot be reached
const DEFAULT_MALL = {
  floors: [
    {
      level: 0,
      name: "Ground Floor — Tech & Lifestyle",
      floorColor: "#1e293b",
      shops: [
        { id: "G-1", title: "APPLE STUDIO", color: "#38bdf8", items: ["iPhone 17 Pro", "MacBook Air M4", "Vision Headset"] },
        { id: "G-2", title: "NIKE FLAGSHIP", color: "#f97316", items: ["Air Jordan High", "Running Gear", "Sport Bags"] },
        { id: "G-3", title: "ROLEX & CO.", color: "#eab308", items: ["Submariner Gold", "Chronograph", "Luxury Straps"] },
        { id: "G-4", title: "SONY HUB", color: "#6366f1", items: ["PS5 Pro Console", "WH-1000XM6", "Alpha Camera"] }
      ]
    },
    {
      level: 1,
      name: "First Floor — Fashion & Apparel",
      floorColor: "#27272a",
      shops: [
        { id: "F1-1", title: "ZARA STUDIO", color: "#ec4899", items: ["Winter Blazers", "Denim Jacket", "Evening Wear"] },
        { id: "F1-2", title: "H&M URBAN", color: "#ef4444", items: ["Street Hoodies", "Cotton Tees", "Sneakers"] },
        { id: "F1-3", title: "LENSKART", color: "#14b8a6", items: ["Aviator Shades", "Blue-Cut Frames", "Smart Glasses"] },
        { id: "F1-4", title: "SEPHORA", color: "#d946ef", items: ["Perfume Set", "Matte Lipsticks", "Skincare Kit"] }
      ]
    },
    {
      level: 2,
      name: "Second Floor — Food Court & Gaming",
      floorColor: "#1e1b4b",
      shops: [
        { id: "F2-1", title: "STARBUCKS", color: "#22c55e", items: ["Caramel Latte", "Cold Brew", "Choco Croissant"] },
        { id: "F2-2", title: "DOMINO'S PIZZA", color: "#3b82f6", items: ["Farmhouse Pizza", "Garlic Bread", "Choco Lava"] },
        { id: "F2-3", title: "ARCADE ZONE", color: "#a855f7", items: ["VR Racing", "Bowling Lanes", "Claw Machines"] },
        { id: "F2-4", title: "BURGER KING", color: "#f59e0b", items: ["Whopper Meal", "Crispy Fries", "Oreo Shake"] }
      ]
    }
  ]
};
const API = "";

async function loadMallData() {
  try {
    const res = await fetch(API + "/api/mall");
    if (!res.ok) throw new Error();
    mallState = await res.json();
  } catch {
    mallState = DEFAULT_MALL;
    showToast("Server not reached. Showing the default mall.");
  }
  // Switch the old dark tile colours to light ones
  mallState.floors.forEach((f) => {
    if (["#1e293b", "#27272a", "#1e1b4b"].includes(f.floorColor)) f.floorColor = "#ece8e1";
  });
  syncFloorPanelUI();
  build3DMall();
}

// Dynamically generates a glowing 3D Shop Signboard texture
function createSignTexture(title, accentColor) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px Segoe UI, Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title.toUpperCase(), 256, 66, 470);

  return new THREE.CanvasTexture(canvas);
}

// A small quote card that sits on part of the shop window
function createCardTexture(items, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(0, 0, 384, 256);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 384, 14);
  ctx.fillStyle = "#1f2937";
  ctx.font = "600 30px Segoe UI, Arial";
  ctx.textAlign = "center";
  items.forEach((text, i) => ctx.fillText(text || "", 192, 80 + i * 66, 350));
  return new THREE.CanvasTexture(canvas);
}

function tileTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#bbb";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 21);
  return t;
}

let doors = [];

function box(parent, color, x, y, z, w, h, d, extra = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra })
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const glass = (parent, x, y, w, h) =>
  box(parent, 0xbfe3f5, x, y, 0, w, h, 0.05, { transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false });

function build3DMall() {
  while (mallGroup.children.length > 0) {
    const old = mallGroup.children[0];
    old.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    });
    mallGroup.remove(old);
  }
  interactiveGlassMeshes = [];
  doors = [];
  const lit = (c) => ({ emissive: c, emissiveIntensity: 0.35 });

  mallState.floors.forEach((floor, fIdx) => {
    const level = new THREE.Group();
    level.position.y = fIdx * FLOOR_HEIGHT;
    mallGroup.add(level);

    // Glossy tiled floor, white ceiling, ducts and hanging lamps
    box(level, floor.floorColor, 0, 0, 0, 14, 0.4, 42, { map: tileTexture(), roughness: 0.15 });
    box(level, 0xe8e8e6, 0, 6.5, 0, 14, 0.2, 42, lit(0x777777));
    [-4.5, -1.5, 3].forEach((x) => box(level, 0xc4c7ca, x, 6.2, 0, 0.35, 0.35, 42));
    for (let z = -18; z <= 18; z += 4.5) {
      box(level, 0xbbbbbb, 0, 6.3, z, 14, 0.15, 0.2);
      [-2.6, 2.6].forEach((x) => {
        box(level, 0x777777, x, 5.8, z, 0.04, 1.2, 0.04);
        const lamp = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.6, 0.25, 20),
          new THREE.MeshBasicMaterial({ color: 0xfffdf2 })
        );
        lamp.position.set(x, 5.1, z);
        level.add(lamp);
      });
    }
    // White wall sections between and beside the shops, and the corridor ends
    [-7, 7].forEach((x) => [[-18.5, 5], [0, 4], [18.5, 5]].forEach(([z, len]) =>
      box(level, 0xf4f3f0, x, 3.3, z, 0.4, 6.2, len)));
    [-21, 21].forEach((z) => box(level, 0xe4e6e8, 0, 3.3, z, 14, 6.2, 0.2));

    // Centre display kiosk and sale stand
    box(level, 0xc8a97e, 0, 0.55, 0, 3.2, 0.7, 1.6);
    box(level, 0xffffff, 0, 1.9, 0, 3.2, 2, 0.2);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 6; c++)
        [-0.35, 0.35].forEach((z) =>
          box(level, [0x1f2937, 0x93c5fd, 0xf3f4f6][(r + c) % 3], -1.25 + c * 0.5, 1.2 + r * 0.6, z, 0.35, 0.3, 0.35));
    box(level, 0xdc2626, 4.8, 1.8, -1, 1.1, 1.7, 0.1);
    box(level, 0x999999, 4.8, 0.6, -1, 0.08, 0.8, 0.08);

    floor.shops.forEach((shop, sIdx) => {
      const isLeft = sIdx % 2 === 0;
      const g = new THREE.Group();
      g.position.set(isLeft ? -7 : 7, 0, sIdx < 2 ? -9 : 9);
      g.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
      level.add(g);

      // Bright interior with clothing rails
      box(g, 0xe8e8e6, 0, 6.35, -3.5, 14, 0.15, 7, lit(0x777777));
      box(g, 0xffffff, 0, 3.2, -7, 14, 6, 0.2, lit(0x666666));
      box(g, 0xd9cdbb, 0, 0.1, -3.5, 14, 0.2, 7);
      [-7, 7].forEach((x) => box(g, 0xf1f1ef, x, 3.2, -3.5, 0.15, 6, 7));
      [-4.5, 4.5].forEach((x) => {
        box(g, 0x888888, x, 2.7, -4.5, 3.6, 0.08, 0.08);
        for (let k = 0; k < 8; k++)
          box(g, [shop.color, "#374151", "#e5e7eb", "#a8a29e"][k % 4], x - 1.6 + k * 0.45, 1.9, -4.5, 0.25, 1.5, 0.9);
      });

      // Name board and product shelves on the back wall
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 1.5),
        new THREE.MeshBasicMaterial({ map: createSignTexture(shop.title, shop.color) })
      );
      board.position.set(0, 4.6, -6.85);
      g.add(board);
      [1.5, 2.7].forEach((y) => {
        box(g, 0x8b6f4e, 0, y, -6.7, 9, 0.12, 0.5);
        for (let k = 0; k < 9; k++)
          box(g, [shop.color, "#374151", "#a8a29e"][k % 3], -4 + k, y + 0.36, -6.7, 0.5, 0.6, 0.35);
      });

      // Sign band, window frames, glass, quote card and sliding doors
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(14, 1.5, 0.3),
        new THREE.MeshBasicMaterial({ map: createSignTexture(shop.title, shop.color) })
      );
      sign.position.set(0, 5.15, 0);
      g.add(sign);
      box(g, 0xf4f3f0, 0, 6.15, 0, 14, 0.5, 0.35);
      [-6.9, -1.7, 1.7, 6.9].forEach((x) => box(g, 0x9ca3af, x, 2.3, 0, 0.18, 4.2, 0.2));

      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.1),
        new THREE.MeshBasicMaterial({ map: createCardTexture(shop.items, shop.color), transparent: true })
      );
      card.position.set(4.3, 2.3, 0.06);
      g.add(card);

      const clickable = [sign, card, glass(g, -4.3, 2.3, 5.1, 4.2), glass(g, 4.3, 2.3, 5.1, 4.2)];
      [-1, 1].forEach((side) => {
        const leaf = glass(g, side * 0.82, 2.2, 1.6, 4);
        box(leaf, 0x374151, -side * 0.6, 0, 0.08, 0.08, 1, 0.08);
        [-0.78, 0.78].forEach((x) => box(leaf, 0x6b7280, x, 0, 0, 0.07, 4, 0.1));
        [-1.98, 1.98].forEach((y) => box(leaf, 0x6b7280, 0, y, 0, 1.6, 0.07, 0.1));
        doors.push({ leaf, side, floor: fIdx, x: g.position.x, z: g.position.z });
        clickable.push(leaf);
      });
      clickable.forEach((m) => {
        m.userData = { floorIndex: fIdx, shopIndex: sIdx };
        interactiveGlassMeshes.push(m);
      });
    });
  });
}

// Doors slide open when you come close
function updateDoors() {
  doors.forEach((d) => {
    const near = d.floor === activeFloorIndex &&
      Math.hypot(camera.position.x - d.x, camera.position.z - d.z) < 8.5;
    d.leaf.position.x += (d.side * (near ? 2.4 : 0.82) - d.leaf.position.x) * 0.08;
  });
}

// --- FLOOR ELEVATOR & CUSTOMIZATION ---
function goToFloor(floorIdx) {
  activeFloorIndex = floorIdx;
  document.querySelectorAll(".floor-btn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.floor) === floorIdx);
  });

  const targetY = floorIdx * FLOOR_HEIGHT + 2.6;
  camera.position.set(0, targetY, 18);
  if (!walkMode) {
    controls.target.set(0, targetY, 0);
  }
  syncFloorPanelUI();
}

function syncFloorPanelUI() {
  const floor = mallState.floors[activeFloorIndex];
  document.getElementById("currentFloorLabel").innerText = floor.name;
  document.getElementById("floorNameInput").value = floor.name;
  document.getElementById("floorColorInput").value = floor.floorColor;
}

function updateFloorSettings() {
  const floor = mallState.floors[activeFloorIndex];
  floor.name = document.getElementById("floorNameInput").value;
  floor.floorColor = document.getElementById("floorColorInput").value;
  document.getElementById("currentFloorLabel").innerText = floor.name;
  build3DMall();
}

// --- CLICK-TO-EDIT SHOP GLASS PANEL (RAYCASTING) ---
function setupNavigationControls() {
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const canvas = renderer.domElement;

  canvas.addEventListener("click", (event) => {
    if (isMouseDragging) return;
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(interactiveGlassMeshes);

    if (hits.length > 0) {
      const { floorIndex, shopIndex } = hits[0].object.userData;
      openShopEditor(floorIndex, shopIndex);
    }
  });

  // Keyboard movement listeners for Corridor Roaming
  window.addEventListener("keydown", (e) => {
    if (document.activeElement.tagName === "INPUT") return;
    keysPressed[e.key.toLowerCase()] = true;
  });

  window.addEventListener("keyup", (e) => {
    keysPressed[e.key.toLowerCase()] = false;
  });

  // Drag to look around in Walk Mode (full 360 degrees)
  let prevX = 0, prevY = 0, startX = 0, startY = 0;
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    isMouseDragging = false;
    prevX = startX = e.clientX;
    prevY = startY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!e.buttons) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) isMouseDragging = true;
    if (walkMode) {
      yaw += (e.clientX - prevX) * 0.005;
      pitch = Math.max(-1.4, Math.min(1.4, pitch + (e.clientY - prevY) * 0.005));
    }
    prevX = e.clientX;
    prevY = e.clientY;
  });
}

// --- WALK MODE ---
function toggleWalkMode() {
  walkMode = !walkMode;
  controls.enabled = !walkMode;
  const btn = document.getElementById("walkToggleBtn");
  btn.classList.toggle("active", walkMode);
  btn.innerText = walkMode ? "🛑 Exit Walk Mode" : "🚶 Walk Corridors (WASD)";
  btn.blur();
  document.getElementById("crosshair").classList.toggle("hidden", !walkMode);
  yaw = 0;
  pitch = 0;
  goToFloor(activeFloorIndex);
}

// Where the walker is allowed to be: corridor, doorways and shop interiors
function canStand(x, z) {
  const side = Math.abs(x);
  const fromDoor = Math.abs(Math.abs(z) - 9); // shops are centred at z = -9 and 9
  if (side <= 6.4) return Math.abs(z) <= 20 && !(side < 2.2 && Math.abs(z) < 1.5);
  if (side < 7.7) return fromDoor <= 1.2;
  if (side > 13.3 || fromDoor > 6.4) return false;
  return !(side > 10.7 && side < 12.3 && fromDoor > 2.3); // clothing rails
}

function moveWalker() {
  const down = (...keys) => keys.some((k) => keysPressed[k]);
  const forward = down("w", "arrowup") - down("s", "arrowdown");
  const side = down("d", "arrowright") - down("a", "arrowleft");
  const speed = 0.15;

  const dx = (-Math.sin(yaw) * forward + Math.cos(yaw) * side) * speed;
  const dz = (-Math.cos(yaw) * forward - Math.sin(yaw) * side) * speed;
  // Check each direction separately so you slide along walls
  if (canStand(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
  if (canStand(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
  camera.position.y = activeFloorIndex * FLOOR_HEIGHT + 2.8;
  camera.rotation.set(pitch, yaw, 0, "YXZ");
}

function animate() {
  requestAnimationFrame(animate);
  if (walkMode) moveWalker();
  else controls.update();
  updateDoors();
  // Draw only the current floor to reduce lag
  mallGroup.children.forEach((level, i) => (level.visible = i === activeFloorIndex));
  renderer.render(scene, camera);
}

// --- SHOP EDITOR ---
function openShopEditor(floorIndex, shopIndex) {
  selectedShopRef = { floorIndex, shopIndex };
  const shop = mallState.floors[floorIndex].shops[shopIndex];
  document.getElementById("editShopId").innerText = shop.id;
  document.getElementById("editShopTitle").value = shop.title;
  document.getElementById("editShopColor").value = shop.color;
  [1, 2, 3].forEach((n) => (document.getElementById("editItem" + n).value = shop.items[n - 1] || ""));
  document.getElementById("shopEditorDrawer").classList.remove("hidden");
}

function closeShopEditor() {
  document.getElementById("shopEditorDrawer").classList.add("hidden");
}

function applyShopChanges() {
  if (!selectedShopRef) return;
  const shop = mallState.floors[selectedShopRef.floorIndex].shops[selectedShopRef.shopIndex];
  shop.title = document.getElementById("editShopTitle").value.trim() || shop.title;
  shop.color = document.getElementById("editShopColor").value;
  shop.items = [1, 2, 3].map((n) => document.getElementById("editItem" + n).value.trim());
  build3DMall();
  showToast("Storefront updated. Click Save Mall to keep it.");
}

async function saveMallToServer() {
  try {
    const res = await fetch(API + "/api/mall/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mallState)
    });
    if (!res.ok) throw new Error();
    showToast((await res.json()).message);
  } catch {
    showToast("Could not save. Is the server running?");
  }
}
