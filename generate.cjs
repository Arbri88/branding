// Rebuild with Node.js, @napi-rs/canvas 0.1.100 and jszip 3.10.1.
// Run "node generate.cjs" in branding. No Android SDK is needed.
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const JSZip = require('jszip');
const fs = require('node:fs/promises');
const path = require('node:path');

const widths = [1080, 1280, 1344, 1440, 1600];
const fps = 30;
const intro = 27;
const loop = 72;
const fileOptions = { date: new Date('2000-01-01T00:00:00Z'), createFolders: false };

// Matches the 48-unit vector in SetupWizard2's res/drawable/grapheneos_icon.xml.
const mark = new Path2D('M24,2 L43,10 V22 C43,33 35,41 24,46 C13,41 5,33 5,22 V10 Z M24,10 C17.92,10 13,14.92 13,21 V27 H19 V21 C19,18.24 21.24,16 24,16 C26.76,16 29,18.24 29,21 C29,23.76 26.76,26 24,26 H22 V32 H24 C30.08,32 35,27.08 35,21 C35,14.92 30.08,10 24,10 Z');

function frame(size, progress, phase) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);
    ctx.scale(size / 100, size / 100);

    // Bring in the mark once, then leave it steady while the dots move.
    ctx.save();
    ctx.translate(50, 45);
    const scale = 1.15 + 0.15 * progress;
    ctx.scale(scale, scale);
    ctx.translate(-24, -24);
    ctx.globalAlpha = progress;
    const fill = ctx.createLinearGradient(4, 2, 40, 46);
    fill.addColorStop(0, '#E8FFA9');
    fill.addColorStop(1, '#8BEFAD');
    ctx.fillStyle = fill;
    ctx.fill(mark, 'evenodd');
    ctx.restore();

    ctx.fillStyle = '#BCFABC';
    for (let index = 0; index < 3; index++) {
        const angle = 2 * Math.PI * (phase - index / 3);
        const pulse = 0.5 + 0.5 * Math.cos(angle);
        ctx.globalAlpha = progress ** 3 * (0.23 + 0.77 * pulse);
        ctx.beginPath();
        ctx.arc(41 + 9 * index, 86, 1.35 + 0.48 * pulse, 0, 2 * Math.PI);
        ctx.fill();
    }
    return canvas.toBuffer('image/png');
}

async function animation(width) {
    // Trim each frame to the center so a long boot uses little texture memory.
    const size = 2 * Math.round(width * 0.15);
    const offset = (width - size) / 2;
    const trim = size + 'x' + size + '+' + offset + '+' + offset + '\n';
    const zip = new JSZip();
    const header = [width + ' ' + width + ' ' + fps,
        'p 1 0 part0 #000000', 'p 0 0 part1 #000000', ''].join('\n');
    zip.file('desc.txt', header, fileOptions);

    function part(name, count, render) {
        for (let index = 0; index < count; index++) {
            const filename = String(index).padStart(4, '0') + '.png';
            zip.file(name + '/' + filename, render(index), fileOptions);
        }
        zip.file(name + '/trim.txt', trim.repeat(count), fileOptions);
    }
    part('part0', intro, index => frame(size, 1 - (1 - index / intro) ** 3, 0));
    part('part1', loop, index => frame(size, 1, index / loop));

    const archive = await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' });
    await fs.writeFile(path.join(__dirname, 'bootanimation', width + '.zip'), archive);
}

async function main() {
    await fs.mkdir(path.join(__dirname, 'bootanimation'), { recursive: true });
    for (const width of widths) await animation(width);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
