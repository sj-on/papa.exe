const wall = document.getElementById("wall");
const canvas = document.getElementById("canvas");
const torch = document.getElementById("torch");

// start in front of the earliest note
const first = canvas.querySelector(".note");
let x = first ? -first.dataset.x : 0;
let y = first ? -first.dataset.y : 0;
let last = null;

const draw = () => (canvas.style.transform = `translate(${x}px, ${y}px)`);
const aim = (e) => {
  torch.style.setProperty("--mx", `${e.clientX}px`);
  torch.style.setProperty("--my", `${e.clientY}px`);
};

wall.addEventListener("pointerdown", (e) => {
  last = e;
  wall.setPointerCapture(e.pointerId);
  aim(e);
});
wall.addEventListener("pointermove", (e) => {
  aim(e);
  if (!last) return;
  x += e.clientX - last.clientX;
  y += e.clientY - last.clientY;
  last = e;
  draw();
});
for (const type of ["pointerup", "pointercancel"]) wall.addEventListener(type, () => (last = null));

const held = new Set();
addEventListener("keydown", (e) => {
  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  held.add(e.key);
});
addEventListener("keyup", (e) => held.delete(e.key));
addEventListener("blur", () => held.clear());

let then = performance.now();
requestAnimationFrame(function walk(now) {
  const step = Math.min(now - then, 50) * 0.45;
  then = now;
  x += (held.has("ArrowLeft") - held.has("ArrowRight")) * step;
  y += (held.has("ArrowUp") - held.has("ArrowDown")) * step;
  draw();
  requestAnimationFrame(walk);
});

// a note is "read" after the light rests on it, and dims once the light leaves
const READ_AFTER = 2000; // ms
let lx = innerWidth / 2, ly = innerHeight / 2;
addEventListener("pointermove", (e) => { lx = e.clientX; ly = e.clientY; });
addEventListener("pointerdown", (e) => { lx = e.clientX; ly = e.clientY; });

let saved = [];
try { saved = JSON.parse(localStorage.getItem("papa:read")) || []; } catch {}
const read = new Set(saved);

const notes = [...canvas.querySelectorAll(".note")].map((el) => ({
  el, id: el.querySelector("time").textContent, lit: 0,
}));
for (const n of notes) n.el.classList.toggle("read", read.has(n.id));

setInterval(() => {
  for (const n of notes) {
    const b = n.el.getBoundingClientRect();
    const on = !document.hidden && Math.hypot(b.x + b.width / 2 - lx, b.y + b.height / 2 - ly) < 120;
    n.el.classList.toggle("lit", on);
    n.lit = on && !last && !held.size ? n.lit + 100 : 0; // only count while standing still
    if (n.lit >= READ_AFTER && !read.has(n.id)) {
      read.add(n.id);
      n.el.classList.add("read");
      try { localStorage.setItem("papa:read", JSON.stringify([...read])); } catch {}
    }
  }
}, 100);
