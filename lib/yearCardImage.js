import { YEAR_CARD } from '@/constants';
import { LINE_ICONS, MARK, YEAR_CARD_COLORS, yearCardWords } from '@/lib/yearCard';

// The picture a driver shares of their year-end card: the card from
// yearCard/YearCardFace.jsx, drawn on a canvas. It's made in the browser, so
// nothing is uploaded and no public page or link shows a driver's numbers. The
// two are laid out in the same 300 × 500 units; change them together.
//
// It's 4:5, the tallest shape an Instagram or Facebook post shows whole: at
// story size (9:16) a post cut off the top and bottom of the card. Instagram
// can start a post on a square crop, so the card also fits in the middle
// 1080 × 1080. A story shows a 4:5 picture whole, with room above and below.

const WIDTH = 1080;
const HEIGHT = 1350;
const CARD = { x: 225, y: 150, scale: 2.1, width: 300, height: 500, radius: 24 };
const PAD = 22;

// Montserrat's ascent less its descent, halved: where a line's baseline sits
// below its middle, as a browser places it.
const BASELINE = 0.3585;

export async function drawYearCard(card, { showTop = true } = {}) {
  const words = yearCardWords(card, { showTop });
  const family = getComputedStyle(document.body).fontFamily;
  // Settled, not all: this also loads Montserrat's stand-in, a local Arial, and
  // rejects on a device without one (Android). The page has Montserrat already.
  await Promise.allSettled([600, 700, 800].map((weight) => document.fonts.load(`${weight} 20px ${family}`)));

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas to draw on.');
  const C = YEAR_CARD_COLORS;

  ctx.fillStyle = C.page;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.translate(CARD.x, CARD.y);
  ctx.scale(CARD.scale, CARD.scale);

  const shape = () => {
    ctx.beginPath();
    ctx.roundRect(0, 0, CARD.width, CARD.height, CARD.radius);
  };
  // CSS's linear-gradient(150deg): the line through the middle, long enough to
  // reach the corners.
  const angle = (150 * Math.PI) / 180;
  const [dx, dy] = [Math.sin(angle), -Math.cos(angle)];
  const reach = (Math.abs(CARD.width * dx) + Math.abs(CARD.height * dy)) / 2;
  const [cx, cy] = [CARD.width / 2, CARD.height / 2];
  const fill = ctx.createLinearGradient(cx - dx * reach, cy - dy * reach, cx + dx * reach, cy + dy * reach);
  fill.addColorStop(0, C.from);
  fill.addColorStop(0.42, C.mid);
  fill.addColorStop(1, C.to);

  ctx.save();
  ctx.shadowColor = 'rgba(1, 87, 155, 0.32)';
  ctx.shadowBlur = 80;
  ctx.shadowOffsetY = 32;
  ctx.fillStyle = fill;
  shape();
  ctx.fill();
  ctx.restore();

  const mark = (x, y, size, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / MARK.size, size / MARK.size);
    ctx.translate(-MARK.origin[0], -MARK.origin[1]);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = MARK.stroke;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(MARK.path));
    ctx.beginPath();
    ctx.arc(MARK.dot.x, MARK.dot.y, MARK.dot.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  ctx.save();
  shape();
  ctx.clip();
  mark(32, 62, 380, C.mark);
  ctx.restore();

  const text = (value, x, top, { size, line, weight = 600, spacing = 0, align = 'left', color = C.ink }) => {
    ctx.font = `${weight} ${size}px ${family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size}px`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, top + line / 2 + BASELINE * size);
  };
  const icon = (name, x, top, size, { color = C.ink, width = 2 } = {}) => {
    ctx.save();
    ctx.translate(x, top);
    ctx.scale(size / 24, size / 24);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(LINE_ICONS[name]));
    ctx.restore();
  };
  const right = CARD.width - PAD;
  const rule = (y) => {
    ctx.fillStyle = C.rule;
    ctx.fillRect(PAD, y, right - PAD, 1);
  };

  mark(PAD - 3, 20, 26, C.ink);
  const hasBadges = words.badges.length > 0;
  text(hasBadges ? 'slics.app' : 'SLICs', PAD + 28, 22, { size: 17, line: 22, weight: 800, spacing: -0.02 });
  text(String(YEAR_CARD.year), right, 22, { size: 17, line: 22, weight: 800, spacing: -0.02, align: 'right' });

  let y = 68;
  const numberLine = words.numberSize * 0.95;
  text(words.number, PAD - words.numberSize * 0.03, y, {
    size: words.numberSize,
    line: numberLine,
    weight: 800,
    spacing: -0.03,
  });
  y += numberLine + words.captionGap;
  text(words.caption, PAD, y, { size: 17, line: 22, weight: 700 });
  y += 22;

  if (words.top) {
    y += 16;
    rule(y);
    y += 13;
    text(words.top.label, PAD, y, { size: 13, line: 16 });
    text(words.top.numSlic, PAD, y + 16, { size: 30, line: 34, weight: 800, spacing: -0.03 });
    text(words.top.times, right, y + 26, { size: 14, line: 24, weight: 700, align: 'right' });
    y += 50;
  }

  y += 14;
  rule(y);
  y += 13;
  const column = (right - PAD - 20) / 3;
  words.stats.forEach(({ value, label }, i) => {
    const x = PAD + i * (column + 10);
    text(value, x, y, { size: 22, line: 26, weight: 800, spacing: -0.03 });
    // Wraps like the card's own label: one word a line when it doesn't fit.
    ctx.font = `600 13px ${family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const lines = ctx.measureText(label).width > column ? label.split(' ') : [label];
    lines.forEach((part, n) => text(part, x, y + 26 + n * 16, { size: 13, line: 16 }));
  });
  y += 58;

  if (words.thanks.length > 0) {
    y += 12;
    rule(y);
    y += 13;
    words.thanks.forEach(({ icon: name, text: line }) => {
      icon(name, PAD, y, 18);
      text(line, PAD + 26, y, { size: 13, line: 18, weight: 700 });
      y += 24;
    });
  }

  if (hasBadges) {
    const top = CARD.height - 44;
    let x = PAD;
    words.badges.forEach(({ label, icon: name, ranked }) => {
      ctx.font = `700 12px ${family}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      const width = 8 + 14 + 5 + ctx.measureText(label).width + 10;
      const color = ranked ? C.rankedInk : C.earnedInk;
      ctx.fillStyle = ranked ? C.ranked : C.earned;
      ctx.beginPath();
      ctx.roundRect(x, top, width, 24, 12);
      ctx.fill();
      icon(name, x + 8, top + 5, 14, { color, width: 2.4 });
      text(label, x + 27, top, { size: 12, line: 24, weight: 700, color });
      x += width + 8;
    });
  } else {
    text('slics.app', PAD, CARD.height - 36, { size: 13, line: 16, weight: 700 });
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the picture."))), 'image/png');
  });
}
