window.THEMES = {
  dark: {
    name: 'dark',
    label: '浅色',
    bg: '#040a18',
    glow1: 'rgba(28, 92, 178, 0.38)',
    glow2: 'rgba(18, 68, 138, 0.28)',
    panelA: 'rgba(16, 34, 64, 0.92)',
    panelB: 'rgba(9, 20, 40, 0.88)',
    border: 'rgba(56, 150, 235, 0.22)',
    borderStrong: 'rgba(53, 200, 240, 0.62)',
    accent: '#35c8f0',
    accent2: '#f5b544',
    ink: '#e8f3ff',
    text: '#9fc4e8',
    muted: '#6f8aab',
    faint: '#4d6b90',
    axis: 'rgba(56, 150, 235, 0.28)',
    grid: 'rgba(56, 150, 235, 0.10)',
    mapLow: '#0a2140',
    mapHigh: '#5adcff',
    mapGamma: 0.38,
    regionPalette: ['#e05a5a', '#e8933c', '#d8c34e', '#55b06b', '#38bdbd', '#4f86d8', '#8c6fc9'],
    series2: '#7c8cf8',
    shadow: '0 0 26px rgba(12, 60, 120, 0.22), inset 0 1px 0 rgba(90, 170, 255, 0.07)',
    kpiGlow: '0 0 22px rgba(245, 181, 68, 0.42)',
    titleGlow: '0 0 26px rgba(53, 200, 240, 0.40)',
    barFrom: '#7fd4ee',
    barTo: '#1b6fa8',
    tipBg: 'rgba(6, 18, 38, 0.96)',
    tipBorder: 'rgba(53, 200, 240, 0.35)',
    tipShadow: '0 0 22px rgba(20, 90, 170, 0.55);border-radius:4px;',
    mapShadow: 'rgba(30, 140, 220, 0.65)',
    lineGlow: 'rgba(53, 200, 240, 0.85)',
    isDark: true
  },

  light: {
    name: 'light',
    label: '深色',
    bg: '#f4f1e9',
    glow1: 'rgba(206, 220, 234, 0.65)',
    glow2: 'rgba(222, 228, 236, 0.50)',
    panelA: 'rgba(255, 255, 255, 0.97)',
    panelB: 'rgba(252, 250, 244, 0.97)',
    border: 'rgba(47, 111, 168, 0.16)',
    borderStrong: 'rgba(47, 111, 168, 0.52)',
    accent: '#2f6fa8',
    accent2: '#a96d18',
    ink: '#1e2a38',
    text: '#3d5168',
    muted: '#7b8a9c',
    faint: '#9aa6b4',
    axis: 'rgba(47, 111, 168, 0.24)',
    grid: 'rgba(47, 111, 168, 0.10)',
    mapLow: '#f3f7fb',
    mapHigh: '#1a5189',
    mapGamma: 0.60,
    regionPalette: ['#c94a4a', '#d07a28', '#b89620', '#3d8a52', '#1f8f8f', '#3568b0', '#6d55a8'],
    series2: '#6a5bb8',
    shadow: '0 1px 3px rgba(45, 70, 100, 0.07)',
    kpiGlow: 'none',
    titleGlow: 'none',
    barFrom: '#8fb9d9',
    barTo: '#2f6fa8',
    tipBg: 'rgba(255, 255, 255, 0.98)',
    tipBorder: 'rgba(47, 111, 168, 0.28)',
    tipShadow: '0 3px 14px rgba(45, 70, 100, 0.14);border-radius:4px;',
    mapShadow: 'rgba(120, 150, 180, 0.45)',
    lineGlow: 'rgba(47, 111, 168, 0.45)',
    isDark: false
  }
};

window.hexToRgb = function (hex) {
  var h = hex.replace('#', '');
  return [
    parseInt(h.substr(0, 2), 16),
    parseInt(h.substr(2, 2), 16),
    parseInt(h.substr(4, 2), 16)
  ];
};

window.lerpHex = function (a, b, t) {
  var A = window.hexToRgb(a), B = window.hexToRgb(b);
  return 'rgb(' + A.map(function (v, i) {
    return Math.round(v + (B[i] - v) * t);
  }).join(',') + ')';
};

window.applyCssVars = function (t) {
  var s = document.documentElement.style;
  s.setProperty('--bg', t.bg);
  s.setProperty('--glow1', t.glow1);
  s.setProperty('--glow2', t.glow2);
  s.setProperty('--panel-a', t.panelA);
  s.setProperty('--panel-b', t.panelB);
  s.setProperty('--border', t.border);
  s.setProperty('--border-strong', t.borderStrong);
  s.setProperty('--accent', t.accent);
  s.setProperty('--accent2', t.accent2);
  s.setProperty('--ink', t.ink);
  s.setProperty('--text', t.text);
  s.setProperty('--muted', t.muted);
  s.setProperty('--faint', t.faint);
  s.setProperty('--card-shadow', t.shadow);
  s.setProperty('--kpi-glow', t.kpiGlow);
  s.setProperty('--title-glow', t.titleGlow);
  document.body.setAttribute('data-theme', t.name);
};
