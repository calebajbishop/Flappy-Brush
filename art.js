import { FLIGHT, clamp } from './physics.js';

function asset(name) {
  const image = new Image();
  image.src = new URL(`./assets/${name}.svg`, import.meta.url);
  return image;
}

const brush = asset('brush');
const van = asset('van');
const wrap = asset('van-wrap');
const ready = image => image.complete && image.naturalWidth > 0;
export const artworkReady = Promise.all([brush, van, wrap].map(image => image.decode().catch(() => {})));
const mix = (from, to, t) => from + (to - from) * t;
const mod = (value, period) => ((value % period) + period) % period;
const hash = index => mod(Math.sin(index * 78.23 + 7.8) * 41319.47, 1);

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fill();
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function line(ctx, color, weight, points) {
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}

function tiles(width, offset, period, draw) {
  const start = Math.floor(offset / period) - 1;
  for (let i = start; i * period - offset < width + period * .4; i++) {
    draw(i * period - offset, i);
  }
}

function hill(ctx, width, offset, color, elevation, amplitude, period) {
  ctx.beginPath();
  ctx.moveTo(-20, 660);
  for (let x = -20; x <= width + 20; x += 10) {
    const position = (x + offset) / period;
    const y = elevation + Math.sin(position) * amplitude
      + Math.cos(position * .46 + 1) * amplitude * .48;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width + 20, 660);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function pine(ctx, x, y, size, pale) {
  const color = pale ? '#679779' : '#4c8066';
  ctx.fillStyle = pale ? '#78977b' : '#6b8161';
  ctx.fillRect(x - size * .036, y - size * .23, size * .072, size * .24);
  polygon(ctx, color, [[x, y - size], [x + size * .19, y - size * .59],
    [x + size * .11, y - size * .61], [x + size * .25, y - size * .39],
    [x + size * .16, y - size * .42], [x + size * .31, y - size * .19],
    [x - size * .30, y - size * .16], [x - size * .16, y - size * .42],
    [x - size * .24, y - size * .38], [x - size * .11, y - size * .64],
    [x - size * .17, y - size * .58]]);
  polygon(ctx, pale ? '#80a989' : '#669476', [[x, y - size], [x + size * .07, y - size * .3],
    [x - size * .28, y - size * .22], [x - size * .16, y - size * .42],
    [x - size * .23, y - size * .39], [x - size * .11, y - size * .65],
    [x - size * .17, y - size * .59]]);
}

function scenery(ctx, width, distance, drift, sky) {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, FLIGHT.height);
  const sunX = width * .79;
  ellipse(ctx, sunX, 126, 53, 53, '#fbf5cd36');
  ellipse(ctx, sunX, 126, 34, 34, '#fff5cc');

  tiles(width, distance * .065 + 51 + drift, 307, (left, i) => {
    const y = 86 + hash(i) * 106;
    const x = left + hash(i + 20) * 133;
    ctx.fillStyle = '#fdfbf0bd';
    ctx.beginPath();
    ctx.moveTo(x - 57, y + 12);
    ctx.bezierCurveTo(x - 66, y + 5, x - 48, y - 6, x - 30, y);
    ctx.bezierCurveTo(x - 26, y - 20, x + 1, y - 28, x + 14, y - 12);
    ctx.bezierCurveTo(x + 27, y - 22, x + 49, y - 12, x + 46, y - 5);
    ctx.bezierCurveTo(x + 77, y - 3, x + 82, y + 9, x + 70, y + 12);
    ctx.closePath();
    ctx.fill();
    line(ctx, '#f5f9e693', 2, [[x - 86, y + 23], [x - 37, y + 23]]);
  });

  tiles(width, distance * .13 + 93, 357, (x, i) => {
    const peak = 292 - hash(i + 2) * 62;
    polygon(ctx, i % 2 ? '#82acac' : '#8fb8b5',
      [[x - 156, 444], [x - 20, 345], [x + 68, peak + 30], [x + 103, peak + 37],
        [x + 157, peak], [x + 192, peak + 35], [x + 239, peak + 39], [x + 390, 444]]);
    polygon(ctx, '#a3c5bf', [[x + 157, peak], [x + 192, peak + 35], [x + 239, peak + 39],
      [x + 390, 444], [x + 246, 432], [x + 187, peak + 70]]);
    polygon(ctx, '#dfebd8', [[x + 126, peak + 21], [x + 157, peak], [x + 181, peak + 24],
      [x + 168, peak + 20], [x + 165, peak + 29], [x + 151, peak + 16], [x + 145, peak + 24]]);
  });
  hill(ctx, width, distance * .23 + 12, '#76a38c', 402, 24, 98);
  hill(ctx, width, distance * .31 + 105, '#9fbe8a', 437, 21, 112);
  hill(ctx, width, distance * .38 + 134, '#79b0a4', 482, 14, 160);
  ctx.fillStyle = '#79b0a4';
  ctx.fillRect(0, 486, width, 105);
  tiles(width, distance * .41, 82, (x, i) => {
    const y = 496 + hash(i + 5) * 51;
    line(ctx, '#c8dcc071', 2, [[x, y], [x + 12 + hash(i) * 29, y]]);
    line(ctx, '#508e863d', 1.5, [[x + 35, y + 14], [x + 56, y + 14]]);
  });

  hill(ctx, width, distance * .52 + 344, '#8fb579', 551, 30, 130);
  const treeShift = distance * .52 + 344;
  tiles(width, treeShift, 158, (x, i) => {
    const tall = 24 + hash(i - 12) * 38;
    x += 31;
    const position = (x + treeShift) / 130;
    const y = 558 + Math.sin(position) * 30 + Math.cos(position * .46 + 1) * 14.4;
    pine(ctx, x - 16, y + 3, tall * .66, true);
    pine(ctx, x, y, tall, false);
    if (hash(i + 4) > .51) pine(ctx, x + 20, y + 8, tall * .78, true);
  });
  hill(ctx, width, distance * .74 + 39, '#aec884', 598, 17, 91);
  tiles(width, distance * .77, 66, (x, i) => {
    const y = 595 + hash(i + 26) * 20;
    line(ctx, '#6b9a6880', 1.6, [[x - 4, y - 3], [x, y], [x + 3, y - 7]]);
    if (hash(i + 20) < .4) ellipse(ctx, x + 4, y - 8, 2, 1.6, '#f4df8b');
  });
}

function ground(ctx, width, distance) {
  const y = FLIGHT.ground;
  ctx.fillStyle = '#b2ce7e';
  ctx.fillRect(0, y, width, 15);
  ctx.fillStyle = '#dcc78f';
  ctx.fillRect(0, y + 15, width, FLIGHT.height - y);
  line(ctx, '#476648', 2, [[0, y], [width, y]]);
  line(ctx, '#8a9d67', 1, [[0, y + 15], [width, y + 15]]);
  tiles(width, distance, 30, (x, i) => {
    line(ctx, '#d9e7a096', 1.5, [[x, y + 9], [x + 13, y + 4]]);
    ellipse(ctx, x + 6, y + 20 + hash(i) * 18, 2.4 + hash(i + 8) * 3, 1.35, '#b59b684d');
    if (i % 4 === 0) ellipse(ctx, x + 19, y + 31, 2, 1.25, '#f4dfac');
  });
}

function vanBody(ctx, x, edge, bottom) {
  const w = FLIGHT.vanWidth;
  const depth = 183;
  ctx.save();
  ctx.translate(x, edge);
  if (bottom) ctx.scale(1, -1);
  ctx.fillStyle = '#1782bc';
  ctx.fillRect(w * .106, -FLIGHT.height, w * .788, FLIGHT.height - depth + 7);
  ctx.fillStyle = '#00639d';
  ctx.fillRect(w * .116, -FLIGHT.height, w * .072, FLIGHT.height - depth + 7);
  ctx.fillStyle = '#0f73ad';
  ctx.fillRect(w * .814, -FLIGHT.height, w * .07, FLIGHT.height - depth + 7);
  line(ctx, '#18374d', 2.5, [[w * .106, -FLIGHT.height], [w * .106, -depth + 3]]);
  line(ctx, '#18374d', 2.5, [[w * .894, -FLIGHT.height], [w * .894, -depth + 3]]);
  line(ctx, '#62a9d2', 1.05, [[w * .188, -FLIGHT.height], [w * .188, -depth + 3]]);
  line(ctx, '#62a9d2', 1.05, [[w * .812, -FLIGHT.height], [w * .812, -depth + 3]]);
  for (let y = -depth - 23; y > -FLIGHT.height; y -= 80) {
    line(ctx, '#00639d', 1.15, [[w * .218, y], [w * .786, y]]);
  }
  if (ready(van)) ctx.drawImage(van, 0, -depth, w, depth + 2);
  ctx.restore();

  // Draw the original decals upright and at their native aspect ratio on both vans.
  if (ready(wrap)) {
    const decalWidth = 76;
    const decalHeight = decalWidth * wrap.naturalHeight / wrap.naturalWidth;
    const panelTop = bottom ? edge + 78 : edge - 78 - decalHeight;
    ctx.drawImage(wrap, x + (w - decalWidth) / 2, panelTop, decalWidth, decalHeight);
  }
}

export function drawFrame(ctx, view, screen, flight, particles, alpha, time, motion) {
  const { width, anchor, scale, dpi, sky } = view;
  ctx.setTransform(dpi * scale, 0, 0, dpi * scale, 0, 0);
  const home = screen === 'home';
  const distance = home ? (motion ? time * 13 + 67 : 67)
    : mix(flight.previousDistance, flight.distance, alpha);
  scenery(ctx, width, distance, home && motion ? time * 2 : 0, sky);

  if (home) {
    const side = clamp(width * .33, 147, 340);
    const rightX = Math.min(width / 2 + side - FLIGHT.vanWidth * .28, width - FLIGHT.vanWidth * .84);
    const leftX = Math.max(width / 2 - side - FLIGHT.vanWidth * .78, -FLIGHT.vanWidth * .16);
    vanBody(ctx, rightX, width < 430 ? 223 : 240, false);
    vanBody(ctx, leftX, 430, true);
  } else {
    for (const van of flight.vans) {
      const x = anchor + van.x - distance;
      if (x < -FLIGHT.vanWidth || x > width) continue;
      vanBody(ctx, x, van.top, false);
      vanBody(ctx, x, van.bottom, true);
    }
    for (const drop of particles) {
      ctx.globalAlpha = clamp(drop.life / .38, 0, 1);
      ellipse(ctx, anchor + drop.x, drop.y, drop.size, drop.size * .77, drop.color);
    }
    ctx.globalAlpha = 1;
    if (ready(brush)) {
      ctx.save();
      ctx.translate(anchor, mix(flight.previousY, flight.y, alpha));
      ctx.rotate(mix(flight.previousAngle, flight.angle, alpha));
      ctx.drawImage(brush, -37, -19.5, 74, 39);
      ctx.restore();
    }
  }

  ground(ctx, width, distance);
}

export function fitScene(canvas, ctx) {
  const pixelWidth = canvas.clientWidth;
  const pixelHeight = canvas.clientHeight;
  if (!pixelWidth || !pixelHeight) return null;
  const dpi = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(pixelWidth * dpi);
  canvas.height = Math.round(pixelHeight * dpi);
  const scale = pixelHeight / FLIGHT.height;
  const width = pixelWidth / scale;
  ctx.setTransform(dpi * scale, 0, 0, dpi * scale, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, FLIGHT.height);
  sky.addColorStop(0, '#a2d9d9');
  sky.addColorStop(.58, '#dcebd0');
  sky.addColorStop(1, '#e7eed5');
  return { width, scale, dpi, sky, anchor: clamp(width * .282, 65, 267) };
}
