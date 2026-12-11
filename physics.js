// All motion is in logical pixels and seconds, independent of display size.
export const FLIGHT = Object.freeze({
  height: 660,
  ground: 619,
  step: 1 / 120,
  gravity: 890,
  flap: -318,
  launch: -228,
  terminal: 515,
  startingSpeed: 142,
  maximumSpeed: 229,
  speedPerPoint: 2.35,
  vanWidth: 96,
  spacing: 253,
  firstGap: 236,
  smallestGap: 170,
  gapShrinkPerPoint: 2.6,
  startingShift: 54,
  maximumShift: 77,
});

const body = [
  { x: -23, y: 1, radius: 10 },
  { x: -8, y: 1, radius: 12 },
  { x: 7, y: -2, radius: 10 },
  { x: 23, y: -1, radius: 6 },
];

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function makeFlight(visibleAhead, random = Math.random) {
  return {
    y: 326, previousY: 326, angle: -.24, previousAngle: -.24,
    velocity: FLIGHT.launch, distance: 0, previousDistance: 0,
    score: 0, passed: false, crash: '', random, vans: [], nextVan: 0,
    nextX: clamp(visibleAhead - 36, 207, 295), lastCenter: 320,
  };
}

function fillRoute(flight, visibleAhead) {
  while (flight.nextX < flight.distance + visibleAhead + FLIGHT.spacing) {
    const index = flight.nextVan++;
    const difficulty = Math.min(index, flight.score + 2);
    const gap = Math.max(FLIGHT.smallestGap, FLIGHT.firstGap - difficulty * FLIGHT.gapShrinkPerPoint);
    const maxShift = Math.min(FLIGHT.maximumShift, FLIGHT.startingShift + difficulty * 3);
    const earlyCenters = [320, 282, 350];
    const center = earlyCenters[index] ?? clamp(
      flight.lastCenter + (flight.random() * 2 - 1) * maxShift, 190, 429,
    );
    flight.vans.push({
      x: flight.nextX, top: center - gap / 2, bottom: center + gap / 2, scored: false,
    });
    flight.lastCenter = center;
    flight.nextX += FLIGHT.spacing;
  }
}

function brushCircles(flight) {
  const cos = Math.cos(flight.angle);
  const sin = Math.sin(flight.angle);
  return body.map(({ x, y, radius }) => ({
    x: x * cos - y * sin,
    y: flight.y + x * sin + y * cos,
    radius,
  }));
}

function touchesVan(circle, left, top, right, bottom) {
  const dx = circle.x - clamp(circle.x, left, right);
  const dy = circle.y - clamp(circle.y, top, bottom);
  return dx * dx + dy * dy <= circle.radius * circle.radius;
}

export function flap(flight) {
  flight.velocity = FLIGHT.flap;
}

export function advance(flight, visibleAhead) {
  if (flight.crash) return;
  const dt = FLIGHT.step;
  flight.passed = false;
  flight.previousDistance = flight.distance;
  flight.previousY = flight.y;
  flight.previousAngle = flight.angle;

  const speed = Math.min(FLIGHT.maximumSpeed,
    FLIGHT.startingSpeed + flight.score * FLIGHT.speedPerPoint);
  flight.distance += speed * dt;
  flight.velocity = Math.min(FLIGHT.terminal, flight.velocity + FLIGHT.gravity * dt);
  flight.y += flight.velocity * dt;
  const targetAngle = clamp(flight.velocity / 535, -.47, .91);
  flight.angle += (targetAngle - flight.angle) * .14;

  let circles = brushCircles(flight);
  const ceiling = Math.min(...circles.map(circle => circle.y - circle.radius));
  if (ceiling < 7) {
    flight.y += 7 - ceiling;
    flight.velocity = Math.max(0, flight.velocity);
    circles = brushCircles(flight);
  }
  if (circles.some(circle => circle.y + circle.radius >= FLIGHT.ground)) {
    flight.crash = 'ground';
    return;
  }

  fillRoute(flight, visibleAhead);
  for (const van of flight.vans) {
    const left = van.x - flight.distance;
    const right = left + FLIGHT.vanWidth;
    if (left < 38 && right > -38) {
      for (const circle of circles) {
        // The nose tapers at the bumper. Its outer corners are safe to skim.
        if (touchesVan(circle, left + 7, 0, right - 7, van.top - 12) ||
            touchesVan(circle, left + 15, van.top - 12, right - 15, van.top) ||
            touchesVan(circle, left + 7, van.bottom + 12, right - 7, FLIGHT.ground) ||
            touchesVan(circle, left + 15, van.bottom, right - 15, van.bottom + 12)) {
          flight.crash = 'van';
          return;
        }
      }
    }
    if (!van.scored && right < -34) {
      van.scored = true;
      flight.score++;
      flight.passed = true;
    }
  }
  while (flight.vans.length && flight.vans[0].x + FLIGHT.vanWidth < flight.distance - 420) {
    flight.vans.shift();
  }
}
