// Monktyping Responsive Interactive Result Chart (SVG)

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function renderResultChart(svgEl, tooltipEl, samples, options = {}) {
  const startAtZero = options.startGraphsAtZero !== false;
  const speedScale = options.speedScale || 1;
  const speedUnitLabel = options.speedUnitLabel || 'wpm';

  svgEl.innerHTML = '';
  tooltipEl.style.display = 'none';

  const data = samples && samples.length > 0
    ? samples
    : [{ sec: 1, wpm: 0, raw: 0, burst: 0, errors: 0 }];

  const width = Math.max(480, svgEl.clientWidth || 760);
  const height = 225;
  const pad = { top: 18, right: 42, bottom: 28, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const wpmVals = data.map((d) => d.wpm * speedScale);
  const rawVals = data.map((d) => d.raw * speedScale);
  const errVals = data.map((d) => d.errors);

  const rawMax = Math.max(...wpmVals, ...rawVals, 20);
  const yMax = Math.ceil(rawMax / 20) * 20;
  const yMin = startAtZero ? 0 : Math.max(0, Math.floor(Math.min(...wpmVals, ...rawVals) / 20) * 20);
  const errMax = Math.max(...errVals, 2);

  const xFor = (i) =>
    data.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (data.length - 1)) * plotW;
  const yForSpeed = (val) =>
    pad.top + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;
  const yForErr = (val) =>
    pad.top + plotH - (val / Math.max(1, errMax)) * plotH;

  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  // Gradient for area fill under WPM line
  const defs = el('defs');
  const grad = el('linearGradient', { id: 'wpm-area-grad', x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.appendChild(el('stop', { offset: '0%', 'stop-color': 'var(--main-color)', 'stop-opacity': '0.18' }));
  grad.appendChild(el('stop', { offset: '100%', 'stop-color': 'var(--main-color)', 'stop-opacity': '0.0' }));
  defs.appendChild(grad);
  svgEl.appendChild(defs);

  // Horizontal grid lines & Y axis labels (speed)
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i++) {
    const val = yMin + ((yMax - yMin) * i) / yTicks;
    const y = yForSpeed(val);

    svgEl.appendChild(
      el('line', {
        x1: pad.left,
        x2: pad.left + plotW,
        y1: y,
        y2: y,
        stroke: 'var(--sub-color)',
        'stroke-opacity': '0.18',
        'stroke-width': '1',
      })
    );

    const txt = el('text', {
      x: pad.left - 10,
      y: y + 4,
      'text-anchor': 'end',
      fill: 'var(--sub-color)',
      'font-size': '11',
      'font-family': 'var(--ui-font)',
    });
    txt.textContent = Math.round(val);
    svgEl.appendChild(txt);
  }

  // Right Y axis (errors)
  for (let i = 0; i <= 2; i++) {
    const val = Math.round((errMax * i) / 2);
    const y = yForErr(val);
    const txt = el('text', {
      x: pad.left + plotW + 10,
      y: y + 4,
      'text-anchor': 'start',
      fill: 'var(--sub-color)',
      'font-size': '10',
      'font-family': 'var(--ui-font)',
    });
    txt.textContent = val;
    svgEl.appendChild(txt);
  }

  // X axis labels (seconds)
  const maxXLabels = Math.min(data.length, 12);
  const step = Math.max(1, Math.ceil(data.length / maxXLabels));
  data.forEach((d, i) => {
    if (i % step !== 0 && i !== data.length - 1) return;
    const x = xFor(i);
    svgEl.appendChild(
      el('line', {
        x1: x,
        x2: x,
        y1: pad.top,
        y2: pad.top + plotH,
        stroke: 'var(--sub-color)',
        'stroke-opacity': '0.09',
        'stroke-width': '1',
      })
    );
    const txt = el('text', {
      x,
      y: pad.top + plotH + 18,
      'text-anchor': 'middle',
      fill: 'var(--sub-color)',
      'font-size': '11',
      'font-family': 'var(--ui-font)',
    });
    txt.textContent = d.sec;
    svgEl.appendChild(txt);
  });

  // Raw WPM line (subtle sub-color dashed)
  const rawPoints = data.map((d, i) => ({ x: xFor(i), y: yForSpeed(d.raw * speedScale) }));
  svgEl.appendChild(
    el('path', {
      d: buildSmoothPath(rawPoints),
      fill: 'none',
      stroke: 'var(--sub-color)',
      'stroke-width': '2',
      'stroke-dasharray': '5 4',
      'stroke-opacity': '0.8',
    })
  );

  // Main WPM area & line
  const wpmPoints = data.map((d, i) => ({ x: xFor(i), y: yForSpeed(d.wpm * speedScale) }));
  const wpmPathD = buildSmoothPath(wpmPoints);

  if (wpmPoints.length > 1) {
    const areaD = `${wpmPathD} L ${wpmPoints[wpmPoints.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${wpmPoints[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;
    svgEl.appendChild(el('path', { d: areaD, fill: 'url(#wpm-area-grad)' }));
  }

  svgEl.appendChild(
    el('path', {
      d: wpmPathD,
      fill: 'none',
      stroke: 'var(--main-color)',
      'stroke-width': '2.5',
      'stroke-linecap': 'round',
    })
  );

  // Data dots on WPM line
  wpmPoints.forEach((p) => {
    svgEl.appendChild(
      el('circle', {
        cx: p.x,
        cy: p.y,
        r: data.length > 40 ? '2' : '3',
        fill: 'var(--main-color)',
      })
    );
  });

  // Error cross markers
  data.forEach((d, i) => {
    if (d.errors > 0) {
      const cx = xFor(i);
      const cy = yForErr(d.errors);
      const r = 4;
      svgEl.appendChild(
        el('path', {
          d: `M ${cx - r} ${cy - r} L ${cx + r} ${cy + r} M ${cx + r} ${cy - r} L ${cx - r} ${cy + r}`,
          stroke: 'var(--error-color)',
          'stroke-width': '2',
          'stroke-linecap': 'round',
        })
      );
    }
  });

  // Interactive Hover Guide + Highlight Dot
  const hoverLine = el('line', {
    x1: pad.left,
    x2: pad.left,
    y1: pad.top,
    y2: pad.top + plotH,
    stroke: 'var(--text-color)',
    'stroke-opacity': '0.35',
    'stroke-width': '1',
    'stroke-dasharray': '3 3',
    style: 'display:none',
  });
  const hoverDot = el('circle', {
    cx: 0,
    cy: 0,
    r: '5',
    fill: 'var(--main-color)',
    stroke: 'var(--bg-color)',
    'stroke-width': '2',
    style: 'display:none',
  });
  svgEl.appendChild(hoverLine);
  svgEl.appendChild(hoverDot);

  // Transparent capture rect for smooth mouseover
  const overlay = el('rect', {
    x: pad.left,
    y: pad.top,
    width: plotW,
    height: plotH,
    fill: 'transparent',
    style: 'cursor: crosshair',
  });

  overlay.addEventListener('mousemove', (e) => {
    const rect = svgEl.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let bestIdx = 0;
    let bestDist = Infinity;
    wpmPoints.forEach((pt, idx) => {
      const dist = Math.abs(pt.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    const d = data[bestIdx];
    const pt = wpmPoints[bestIdx];

    hoverLine.setAttribute('x1', pt.x);
    hoverLine.setAttribute('x2', pt.x);
    hoverLine.style.display = 'block';
    hoverDot.setAttribute('cx', pt.x);
    hoverDot.setAttribute('cy', pt.y);
    hoverDot.style.display = 'block';

    tooltipEl.innerHTML = `
      <div style="color:var(--sub-color);margin-bottom:3px;font-weight:600">${d.sec}s</div>
      <div class="tt-row"><span style="color:var(--main-color)">${speedUnitLabel}</span><span>${(d.wpm * speedScale).toFixed(1)}</span></div>
      <div class="tt-row"><span style="color:var(--sub-color)">raw</span><span>${(d.raw * speedScale).toFixed(1)}</span></div>
      <div class="tt-row"><span style="color:var(--text-color)">burst</span><span>${(d.burst * speedScale).toFixed(1)}</span></div>
      <div class="tt-row"><span style="color:var(--error-color)">errors</span><span>${d.errors}</span></div>
    `;
    tooltipEl.style.display = 'block';

    const leftPct = (pt.x / width) * rect.width;
    const tipW = tooltipEl.offsetWidth || 120;
    const placeLeft = leftPct + 14 + tipW > rect.width ? leftPct - tipW - 14 : leftPct + 14;
    tooltipEl.style.left = `${Math.max(0, placeLeft)}px`;
    tooltipEl.style.top = `${Math.max(0, (pt.y / height) * rect.height - 28)}px`;
  });

  overlay.addEventListener('mouseleave', () => {
    hoverLine.style.display = 'none';
    hoverDot.style.display = 'none';
    tooltipEl.style.display = 'none';
  });

  svgEl.appendChild(overlay);
}

// Mini Sparkline Chart for Profile Page
export function renderHistorySparkline(svgEl, historyEntries) {
  svgEl.innerHTML = '';
  const items = [...historyEntries].slice(0, 40).reverse();
  if (items.length < 2) return;

  const width = Math.max(460, svgEl.clientWidth || 720);
  const height = 140;
  const pad = { top: 14, right: 16, bottom: 22, left: 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  const maxW = Math.max(...items.map((x) => x.wpm), 40);
  const yMax = Math.ceil(maxW / 20) * 20;

  const pts = items.map((d, i) => ({
    x: pad.left + (i / (items.length - 1)) * plotW,
    y: pad.top + plotH - (d.wpm / yMax) * plotH,
  }));

  for (let i = 0; i <= 2; i++) {
    const val = Math.round((yMax * i) / 2);
    const y = pad.top + plotH - (val / yMax) * plotH;
    svgEl.appendChild(el('line', { x1: pad.left, x2: pad.left + plotW, y1: y, y2: y, stroke: 'var(--sub-color)', 'stroke-opacity': '0.2' }));
    const t = el('text', { x: pad.left - 8, y: y + 4, 'text-anchor': 'end', fill: 'var(--sub-color)', 'font-size': '10' });
    t.textContent = val;
    svgEl.appendChild(t);
  }

  svgEl.appendChild(el('path', { d: buildSmoothPath(pts), fill: 'none', stroke: 'var(--main-color)', 'stroke-width': '2.2' }));
  pts.forEach((p) => {
    svgEl.appendChild(el('circle', { cx: p.x, cy: p.y, r: '2.5', fill: 'var(--main-color)' }));
  });
}
