// 1. Subtle parallax snowfall canvas (matches Kanso desktop app)
const snowCanvas = document.getElementById("snow-canvas");
const snowToggle = document.getElementById("snow-toggle");
const ctx = snowCanvas.getContext("2d");

let snowEnabled = true;
let flakes = [];

function resizeSnow() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;
  const count = Math.min(85, Math.floor(window.innerWidth / 18));
  flakes = Array.from({ length: count }, () => ({
    x: Math.random() * snowCanvas.width,
    y: Math.random() * snowCanvas.height,
    r: 0.9 + Math.random() * 2.1,
    vy: 0.35 + Math.random() * 0.85,
    vx: (Math.random() - 0.5) * 0.35,
    alpha: 0.18 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
  }));
}

function tickSnow() {
  if (snowEnabled) {
    ctx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
    for (const f of flakes) {
      f.phase += 0.012;
      f.x += f.vx + Math.sin(f.phase) * 0.25;
      f.y += f.vy;
      if (f.y > snowCanvas.height + 6) {
        f.y = -6;
        f.x = Math.random() * snowCanvas.width;
      }
      if (f.x > snowCanvas.width + 6) f.x = -6;
      if (f.x < -6) f.x = snowCanvas.width + 6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(210, 236, 255, ${f.alpha})`;
      ctx.fill();
    }
  }
  requestAnimationFrame(tickSnow);
}

resizeSnow();
tickSnow();
window.addEventListener("resize", resizeSnow);

snowToggle.addEventListener("click", () => {
  snowEnabled = !snowEnabled;
  snowCanvas.classList.toggle("is-hidden", !snowEnabled);
  snowToggle.classList.toggle("is-active", snowEnabled);
  snowToggle.setAttribute("aria-pressed", String(snowEnabled));
});

// 2. Interactive Horizon Focus Dial preview
const dialTimeEl = document.getElementById("dial-time");
const dialRingEl = document.getElementById("dial-progress");
const dialStartBtn = document.getElementById("dial-start");
const presetBtns = document.querySelectorAll("[data-preset]");
const RING_CIRC = 2 * Math.PI * 108;
dialRingEl.style.strokeDasharray = String(RING_CIRC);

let totalSec = 25 * 60;
let remainingSec = totalSec;
let timerId = null;

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function renderDial() {
  dialTimeEl.textContent = formatClock(remainingSec);
  const frac = totalSec > 0 ? remainingSec / totalSec : 0;
  dialRingEl.style.strokeDashoffset = String(RING_CIRC * (1 - frac));
}

function stopDemoTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  dialStartBtn.textContent = "Try focus timer";
}

presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    stopDemoTimer();
    presetBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    totalSec = Number(btn.dataset.preset) * 60;
    remainingSec = totalSec;
    renderDial();
  });
});

dialStartBtn.addEventListener("click", () => {
  if (timerId) {
    stopDemoTimer();
    return;
  }
  if (remainingSec <= 0) remainingSec = totalSec;
  dialStartBtn.textContent = "Pause preview";
  timerId = setInterval(() => {
    remainingSec = Math.max(0, remainingSec - 1);
    renderDial();
    if (remainingSec === 0) stopDemoTimer();
  }, 1000);
});

renderDial();

// 3. Interactive 60-Second Tutorial Tabs
const tutTabs = Array.from(document.querySelectorAll(".tut-tab"));
const tutPanes = Array.from(document.querySelectorAll(".tut-pane"));
const tutPrev = document.getElementById("tut-prev");
const tutNext = document.getElementById("tut-next");
const tutCount = document.getElementById("tut-count");
let activeTut = 0;

function showTut(index) {
  activeTut = (index + tutTabs.length) % tutTabs.length;
  tutTabs.forEach((t, i) => t.classList.toggle("active", i === activeTut));
  tutPanes.forEach((p, i) => p.classList.toggle("active", i === activeTut));
  tutCount.textContent = `Step ${activeTut + 1} of ${tutTabs.length}`;
  tutPrev.disabled = activeTut === 0;
  tutNext.textContent = activeTut === tutTabs.length - 1 ? "Back to Step 1" : "Next step →";
}

tutTabs.forEach((tab, idx) => {
  tab.addEventListener("click", () => showTut(idx));
});

tutPrev.addEventListener("click", () => {
  if (activeTut > 0) showTut(activeTut - 1);
});

tutNext.addEventListener("click", () => {
  showTut(activeTut + 1);
});

showTut(0);
