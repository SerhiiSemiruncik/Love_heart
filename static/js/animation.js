const canvas = document.getElementById("heartCanvas");
const ctx = canvas.getContext("2d");

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

const particles = [];
const words = ["I", "Love", "You", "♥"];
const totalParticles = 340;

function getHeartPoint(t) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t);
    return { x, y };
}

// Будуємо таблицю точок, рівномірних за довжиною контуру серця
function buildArcLengthHeartTable(samples = 2000) {
    const raw = [];
    let totalLength = 0;
    let prev = null;

    for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        const pt = getHeartPoint(t);
        const y = -pt.y;
        if (prev) {
            totalLength += Math.hypot(pt.x - prev.x, y - prev.y);
        }
        raw.push({ x: pt.x, y, dist: totalLength, progress: i / samples });
        prev = { x: pt.x, y };
    }

    return { raw, totalLength };
}

function sampleHeartByArcLength(table, fraction) {
    const targetDist = ((fraction % 1) + 1) % 1 * table.totalLength;
    const arr = table.raw;

    let low = 0;
    let high = arr.length - 1;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (arr[mid].dist < targetDist) low = mid + 1;
        else high = mid;
    }

    return arr[low];
}

const heartTable = buildArcLengthHeartTable(2400);

for (let i = 0; i < totalParticles; i++) {
    const isOutline = i < totalParticles * 0.75;
    const outlineIndex = i;
    const outlineCount = Math.floor(totalParticles * 0.75);

    const fraction = isOutline
        ? outlineIndex / outlineCount
        : Math.random();

    const sample = sampleHeartByArcLength(heartTable, fraction);

    // Для контуру тримаємо малий розкид, щоб серце було рівним
    const r = isOutline
        ? 0.99 + (Math.random() - 0.5) * 0.015
        : Math.pow(Math.random(), 0.65) * 0.82;

    const zThickness = isOutline ? 1.5 : (1 - r * 0.6) * 4;
    const z = (Math.random() - 0.5) * 2 * zThickness;

    const angle = Math.random() * Math.PI * 2;
    const distance = Math.max(canvas.width, canvas.height) * (0.5 + Math.random() * 0.4);

    particles.push({
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        z: (Math.random() - 0.5) * 600,
        tx: sample.x * r,
        ty: sample.y * r,
        tz: z,
        speed: 0.025 + Math.random() * 0.025,
        text: words[i % words.length],
        delay: isOutline ? fraction * 2600 : 900 + Math.random() * 2100,
        phase: Math.random() * Math.PI * 2,
        flickSpeed: 0.004 + Math.random() * 0.004,
        alpha: 0
    });
}

function getHeartbeat(time) {
    const cycle = (time * 0.0012) % 1;
    const beat1 = Math.exp(-Math.pow((cycle - 0.15) * 14, 2));
    const beat2 = Math.exp(-Math.pow((cycle - 0.32) * 16, 2)) * 0.65;
    return 1 + (beat1 + beat2) * 0.12;
}

let rotationY = 0;
let targetMouseX = 0;
let isDragging = false;
let lastMouseX = 0;
let startTime = null;

window.addEventListener("pointerdown", (e) => {
    isDragging = true;
    lastMouseX = e.clientX;
});
window.addEventListener("pointerup", () => (isDragging = false));
window.addEventListener("pointermove", (e) => {
    if (isDragging) {
        const delta = e.clientX - lastMouseX;
        rotationY += delta * 0.008;
        lastMouseX = e.clientX;
    } else {
        targetMouseX = (e.clientX / canvas.width - 0.5) * 0.5;
    }
});

function animate(timestamp) {
    if (!startTime) startTime = timestamp;
    const elapsed = timestamp - startTime;

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const baseScale = Math.min(canvas.width, canvas.height) / 36;
    const pulse = getHeartbeat(timestamp);

    if (!isDragging) {
        rotationY += 0.004;
    }

    const angleY = rotationY + targetMouseX;
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);

    const projected = [];

    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (elapsed < p.delay) continue;

        p.alpha = Math.min(1, p.alpha + 0.03);

        p.x += (p.tx * baseScale - p.x) * p.speed;
        p.y += (p.ty * baseScale - p.y) * p.speed;
        p.z += (p.tz * baseScale - p.z) * p.speed;

        const px = p.x * pulse;
        const py = p.y * pulse;
        const pz = p.z * pulse;

        const rotX = px * cosY - pz * sinY;
        const rotZ = pz * cosY + px * sinY;

        const fov = 650;
        const scale = fov / (fov + rotZ);

        const flicker = 0.75 + 0.25 * Math.sin(timestamp * p.flickSpeed + p.phase);

        projected.push({
            screenX: centerX + rotX * scale,
            screenY: centerY + py * scale,
            scale: scale,
            z: rotZ,
            text: p.text,
            alpha: p.alpha * flicker
        });
    }

    projected.sort((a, b) => b.z - a.z);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 0;

    for (let i = 0; i < projected.length; i++) {
        const item = projected[i];
        if (item.scale <= 0) continue;

        const depthAlpha = Math.max(0.25, Math.min(1, (item.scale - 0.55) * 1.5)) * item.alpha;
        const fontSize = Math.max(10, Math.round(12 * item.scale));

        ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
        ctx.fillStyle =
            item.scale > 1.02
                ? `rgba(155, 228, 255, ${depthAlpha})`
                : `rgba(0, 175, 255, ${depthAlpha})`;

        ctx.fillText(item.text, item.screenX, item.screenY);
    }

    // Центральний напис у 3D-просторі разом із серцем
    const centerDelay = 2800;
    const centerText = "Я кохаю тебе, Дана";

    if (elapsed > centerDelay) {
        const centerAlpha = Math.min(1, (elapsed - centerDelay) / 1200);
        const centerFlick = 0.88 + 0.12 * Math.sin(timestamp * 0.004);

        const localX = 0;
        const localY = 3.2 * baseScale;
        const localZ = 1.5 * baseScale;

        const cpx = localX * pulse;
        const cpy = localY * pulse;
        const cpz = localZ * pulse;

        const cRotX = cpx * cosY - cpz * sinY;
        const cRotZ = cpz * cosY + cpx * sinY;

        const fov = 650;
        const cScale = fov / (fov + cRotZ);

        if (cScale > 0) {
            const screenX = centerX + cRotX * cScale;
            const screenY = centerY + cpy * cScale;
            const lengthFactor = centerText.length > 14 ? 0.78 : 1;
            const baseCenterFont = Math.min(canvas.width, canvas.height) * 0.052 * lengthFactor;
            const centerFontSize = Math.max(16, Math.round(baseCenterFont * cScale));
            const depthFade = Math.max(0.45, Math.min(1, (cScale - 0.55) * 1.4));

            ctx.save();
            ctx.font = `bold ${centerFontSize}px "Segoe UI", sans-serif`;
            ctx.fillStyle = `rgba(215, 248, 255, ${centerAlpha * centerFlick * depthFade})`;
            ctx.shadowColor = "#00bfff";
            ctx.shadowBlur = Math.max(6, Math.round(18 * cScale));
            ctx.fillText(centerText, screenX, screenY);
            ctx.restore();
        }
    }

    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);