(function () {
  'use strict';

  var D = window.MOCK;
  var charts = {};
  var current = 'dark';
  var mapChart = null;

  function T() { return window.THEMES[current]; }
  function lerp(a, b, t) { return window.lerpHex(a, b, t); }
  function rgba(hex, a) {
    var c = window.hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function fmtInt(n) { return Number(n).toLocaleString('en-US'); }
  function fmtMoney(v) {
    if (v >= 100000000) return '¥' + (v / 100000000).toFixed(2) + ' 亿';
    if (v >= 10000) return '¥' + (v / 10000).toFixed(1) + ' 万';
    return '¥' + fmtInt(Math.round(v));
  }

  function insetNanhai(geo) {
    var feat = null;
    for (var i = 0; i < geo.features.length; i++) {
      var pr = geo.features[i].properties || {};
      if (pr.adcode === '100000_JD') { feat = geo.features[i]; break; }
    }
    if (!feat || !feat.geometry) return;

    var minLng = 1e9, maxLng = -1e9, minLat = 1e9, maxLat = -1e9;
    function walk(c) {
      if (typeof c[0] === 'number') {
        if (c[0] < minLng) minLng = c[0];
        if (c[0] > maxLng) maxLng = c[0];
        if (c[1] < minLat) minLat = c[1];
        if (c[1] > maxLat) maxLat = c[1];
      } else {
        for (var i = 0; i < c.length; i++) walk(c[i]);
      }
    }
    walk(feat.geometry.coordinates);

    var w = maxLng - minLng, h = maxLat - minLat;
    if (!(w > 0) || !(h > 0)) return;

    var tLng1 = 126.5, tLng2 = 134.5, tLat1 = 19.5, tLat2 = 27.0;
    var sc = Math.min((tLng2 - tLng1) / w, (tLat2 - tLat1) / h);
    var cx = (tLng1 + tLng2) / 2, cy = (tLat1 + tLat2) / 2;
    var ox = (minLng + maxLng) / 2, oy = (minLat + maxLat) / 2;

    function tx(c) {
      if (typeof c[0] === 'number') {
        return [cx + (c[0] - ox) * sc, cy + (c[1] - oy) * sc];
      }
      return c.map(tx);
    }
    feat.geometry.coordinates = tx(feat.geometry.coordinates);
  }

  insetNanhai(window.CHINA_GEO);
  echarts.registerMap('china', window.CHINA_GEO);

  var CENTERS = {};
  (window.CHINA_GEO.features || []).forEach(function (f) {
    var p = f.properties || {};
    if (p.adcode === '100000_JD') p.name = '南海诸岛';
    if (p.name && p.center) CENTERS[p.name] = p.center;
  });

  var FULL = {
    北京: '北京市', 天津: '天津市', 上海: '上海市', 重庆: '重庆市',
    河北: '河北省', 山西: '山西省', 辽宁: '辽宁省', 吉林: '吉林省',
    黑龙江: '黑龙江省', 江苏: '江苏省', 浙江: '浙江省', 安徽: '安徽省',
    福建: '福建省', 江西: '江西省', 山东: '山东省', 河南: '河南省',
    湖北: '湖北省', 湖南: '湖南省', 广东: '广东省', 海南: '海南省',
    四川: '四川省', 贵州: '贵州省', 云南: '云南省', 陕西: '陕西省',
    甘肃: '甘肃省', 青海: '青海省',
    内蒙古: '内蒙古自治区', 广西: '广西壮族自治区', 西藏: '西藏自治区',
    宁夏: '宁夏回族自治区', 新疆: '新疆维吾尔自治区'
  };
  var SHORT = {};
  Object.keys(FULL).forEach(function (k) { SHORT[FULL[k]] = k; });

  var SORTED = D.province.slice().sort(function (a, b) {
    return b.order_cnt - a.order_cnt;
  });

  var REGION_ORDER = ['华东', '华北', '西南', '华南', '华中', '东北', '西北'];
  var HOT_SPOTS = ['广东', '上海', '北京', '四川', '黑龙江'];
  function regionColor(th, name) {
    var i = REGION_ORDER.indexOf(name);
    if (i < 0) i = REGION_ORDER.length - 1;
    return th.regionPalette[i];
  }

  function glassTint(hex, a) {
    var c = window.hexToRgb(hex);
    var r = Math.round(c[0] * 0.84 + 255 * 0.16);
    var g = Math.round(c[1] * 0.84 + 255 * 0.16);
    var b = Math.round(c[2] * 0.84 + 255 * 0.16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function findProv(short) {
    for (var i = 0; i < D.province.length; i++) {
      if (D.province[i].province === short) return D.province[i];
    }
    return null;
  }

  function tipStyle(th) {
    return {
      backgroundColor: th.tipBg,
      borderColor: th.tipBorder,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: th.ink, fontSize: 12 },
      extraCssText: 'box-shadow:' + th.tipShadow
    };
  }

  function barGrad(from, to) {
    return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: from },
      { offset: 1, color: to }
    ]);
  }

  function peakGrad(th) {
    var top = lerp(th.accent2, '#ffffff', th.isDark ? 0.35 : 0.12);
    var bottom = lerp(th.accent2, th.bg, 0.22);
    return barGrad(top, bottom);
  }

  function buildMap(th) {
    var max = SORTED[0].order_cnt;

    var mapData = D.province.map(function (d) {
      var k = Math.pow(d.order_cnt / max, th.mapGamma);
      var base = regionColor(th, d.region);
      return {
        name: FULL[d.province],
        value: d.order_cnt,
        itemStyle: { areaColor: base },
        region: d.region,
        net: d.net_amt
      };
    });

    var flyFrom = CENTERS['上海市'];
    var flyData = [];
    var dotData = [];
    var hotData = [];


    SORTED.forEach(function (d, i) {
      var c = CENTERS[FULL[d.province]];
      if (!c) return;
      if (i < 12) {
        dotData.push({ name: d.province, value: [c[0], c[1], d.order_cnt] });
      }
      if (HOT_SPOTS.indexOf(d.province) > -1) {
        hotData.push({
          name: d.province,
          value: [c[0], c[1], d.order_cnt],
          label: { show: true }
        });
      }
    });

    HOT_SPOTS.forEach(function (name) {
      if (name === '上海') return;
      var c = CENTERS[FULL[name]];
      if (!c) return;
      var d = findProv(name);
      flyData.push({ coords: [flyFrom, c], value: d ? d.order_cnt : 1 });
    });

    return {
      animation: false,
      tooltip: Object.assign({}, tipStyle(th), {
        trigger: 'item',
        formatter: function (p) {
          if (!p.data || !p.data.region) return '';
          return '<b style="font-size:13px;color:' + th.ink + '">' + p.name + '</b><br/>' +
            '<span style="color:' + th.muted + '">大区</span>　' + p.data.region + '<br/>' +
            '<span style="color:' + th.muted + '">订单量</span>　<b style="color:' +
            th.accent2 + '">' + fmtInt(p.data.value) + '</b> 单<br/>' +
            '<span style="color:' + th.muted + '">净成交额</span>　' + fmtMoney(p.data.net) +
            '<br/><span style="color:' + th.faint + ';font-size:11px">点击查看该省明细</span>';
        }
      }),
      geo: {
        map: 'china',
        roam: false,
        boundingCoords: [[73, 53.6], [135, 18]],
        label: { show: false },
        itemStyle: {
          areaColor: th.isDark ? '#0d2748' : '#eef3f9',
          borderColor: th.isDark ? 'rgba(4,10,24,0.55)' : 'rgba(255,255,255,0.85)',
          borderWidth: 0.7,
          shadowColor: th.mapShadow,
          shadowBlur: 0
        },
        emphasis: {
          label: {
            show: true,
            color: th.isDark ? '#040a18' : '#ffffff',
            fontSize: 12,
            fontWeight: 500
          },
          itemStyle: {
            areaColor: th.isDark ? '#8ce4ff' : '#3f8ac4',
            borderColor: th.isDark ? '#ffffff' : '#1e2a38',
            borderWidth: 1
          }
        },
        regions: D.province.map(function (d) {
          var base = regionColor(th, d.region);
          return {
            name: FULL[d.province],
            itemStyle: {
              areaColor: glassTint(base, th.isDark ? 0.82 : 0.88),
              borderColor: th.isDark ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,1)',
              borderWidth: 1
            },
            emphasis: {
              itemStyle: {
                areaColor: glassTint(base, 0.95),
                borderColor: '#ffffff',
                borderWidth: 1.2,
                shadowBlur: 12,
                shadowColor: base
              },
              label: { color: th.isDark ? '#ffffff' : '#1e2a38' }
            }
          };
        }).concat([{
          name: '南海诸岛',
          itemStyle: {
            areaColor: th.isDark ? 'rgba(10,33,64,0.14)' : 'rgba(232,238,245,0.5)',
            borderColor: rgba(th.accent, 0.13),
            borderWidth: 0.5,
            shadowBlur: 0
          }
        }])
      },
      series: [
        {
          type: 'map',
          geoIndex: 0,
          selectedMode: false,
          data: mapData
        },
        {
          type: 'lines',
          coordinateSystem: 'geo',
          zlevel: 2,
          silent: true,
          effect: {
            show: true,
            period: 4,
            trailLength: 0.22,
            symbol: 'circle',
            symbolSize: 4.5,
            color: '#ffe9a8'
          },
          lineStyle: {
            color: th.isDark ? '#2f7fd4' : '#1a4f8a',
            width: 1.6,
            opacity: 0.62,
            curveness: 0.26
          },
          data: flyData
        },
        {
          type: 'effectScatter',
          coordinateSystem: 'geo',
          zlevel: 3,
          rippleEffect: { brushType: 'stroke', scale: 3.4, period: 4.5 },
          symbolSize: function (val) { return Math.max(2, Math.min(4, val[2] / 900)); },
          itemStyle: {
            color: rgba(th.accent, 0.45),
            shadowBlur: 0
          },
          label: { show: false },
          data: dotData
        },
        {
          type: 'effectScatter',
          coordinateSystem: 'geo',
          zlevel: 4,
          rippleEffect: { brushType: 'stroke', scale: 3.4, period: 3.2 },
          symbolSize: function (val) { return Math.max(5, Math.min(10, val[2] / 380)); },
          itemStyle: {
            color: th.isDark ? '#ffd75e' : '#e8a71c',
            borderColor: th.isDark ? '#ffffff' : '#fff6d8',
            borderWidth: 1.6,
            shadowBlur: 18,
            shadowColor: th.isDark ? '#ffd75e' : '#e8a71c'
          },
          label: {
            show: true,
            position: 'right',
            distance: 7,
            formatter: function (p) { return p.name; },
            color: '#ffffff',
            fontSize: 11,
            fontWeight: 500,
            textBorderColor: th.isDark ? 'rgba(0,0,0,0.75)' : 'rgba(25,45,75,0.6)',
            textBorderWidth: 2
          },
          data: hotData
        }
      ]
    };
  }

  function heatCells() {
    if (D.heat && D.heat.length) return D.heat;
    var per = D.period, reg = D.region;
    var total = 0;
    per.forEach(function (x) { total += x.order_cnt; });
    var bias = {
      '华东': { '18-22': 1.16, '23': 1.20, '00-05': 1.10 },
      '华南': { '18-22': 1.22, '23': 1.14 },
      '东北': { '06-08': 1.30, '23': 0.80 },
      '西北': { '06-08': 1.16, '18-22': 0.92 },
      '西南': { '18-22': 1.06 }
    };
    var out = [];
    reg.forEach(function (r) {
      var row = [], rowSum = 0;
      per.forEach(function (x) {
        var b = (bias[r.region] && bias[r.region][x.period_name]) || 1;
        var v = x.order_cnt * (r.order_cnt / total) * b;
        row.push({ p: x.period_name, v: v });
        rowSum += v;
      });
      var sc = r.order_cnt / rowSum;
      row.forEach(function (x) {
        out.push({ region: r.region, period_name: x.p, order_cnt: Math.round(x.v * sc) });
      });
    });
    return out;
  }

  function buildRegion(th) {
    var rows = D.region.slice().sort(function (a, b) { return b.order_cnt - a.order_cnt; });
    var total = 0;
    rows.forEach(function (d) { total += d.order_cnt; });
    var order = rows.slice().reverse();

    return {
      animation: false,
      grid: { left: 52, right: 56, top: 10, bottom: 10 },
      tooltip: Object.assign({}, tipStyle(th), {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: rgba(th.accent, 0.07) } },
        formatter: function (ps) {
          var p = ps[0], d = null;
          for (var i = 0; i < rows.length; i++) if (rows[i].region === p.name) d = rows[i];
          if (!d) return p.name;
          return '<b style="color:' + regionColor(th, d.region) + '">' + p.name + '</b><br/>' +
            '占全国　' + (d.order_cnt / total * 100).toFixed(1) + '%<br/>' +
            '订单量　' + fmtInt(d.order_cnt) + ' 单<br/>' +
            '净成交额　' + fmtMoney(d.net_amt);
        }
      }),
      xAxis: {
        type: 'value',
        max: 45,
        show: false
      },
      yAxis: {
        type: 'category',
        data: order.map(function (d) { return d.region; }),
        axisLine: { lineStyle: { color: th.axis } },
        axisTick: { show: false },
        axisLabel: {
          fontSize: 12,
          color: function (v) {
            var i = REGION_ORDER.indexOf(v);
            return i < 0 ? th.text : th.regionPalette[i];
          }
        }
      },
      series: [{
        type: 'bar',
        barWidth: 12,
        data: order.map(function (d) {
          return {
            value: +(d.order_cnt / total * 100).toFixed(1),
            itemStyle: {
              borderRadius: [0, 4, 4, 0],
              color: regionColor(th, d.region)
            }
          };
        }),
        label: {
          show: true,
          position: 'right',
          color: th.text,
          fontSize: 11,
          formatter: function (p) { return p.value + '%'; }
        }
      }]
    };
  }

  var PERIOD_HOURS = { '00-05': 6, '06-08': 3, '09-11': 3, '12-13': 2, '14-17': 4, '18-22': 5, '23': 1 };

  function buildPeriod(th) {
    var cells = heatCells();
    var regions = D.region.slice()
      .sort(function (a, b) { return a.order_cnt - b.order_cnt; })
      .map(function (d) { return d.region; });
    var periods = D.period.map(function (d) { return d.period_name; });

    var maxRate = 0;
    cells.forEach(function (c) {
      var r = c.order_cnt / (PERIOD_HOURS[c.period_name] || 1);
      if (r > maxRate) maxRate = r;
    });

    var data = cells.map(function (c) {
      var hrs = PERIOD_HOURS[c.period_name] || 1;
      var rate = c.order_cnt / hrs;
      var k = Math.pow(rate / maxRate, 0.5);
      return {
        value: [periods.indexOf(c.period_name), regions.indexOf(c.region), c.order_cnt],
        rate: Math.round(rate),
        hours: hrs,
        symbolSize: 7 + 22 * Math.sqrt(rate / maxRate),
        itemStyle: {
          color: 'rgba(0,0,0,0)',
          borderColor: lerp(th.isDark ? '#4a95c2' : '#8fb8d4', th.accent, k),
          borderWidth: 2
        }
      };
    });

    return {
      animation: false,
      grid: { left: 44, right: 12, top: 14, bottom: 24 },
      tooltip: Object.assign({}, tipStyle(th), {
        trigger: 'item',
        formatter: function (p) {
          return '<b>' + regions[p.value[1]] + ' · ' + periods[p.value[0]] + ' 时</b><br/>' +
            '订单量　' + fmtInt(p.value[2]) + ' 单<br/>' +
            '每小时　' + fmtInt(p.data.rate) + ' 单（' + p.data.hours + ' 小时）';
        }
      }),
      xAxis: {
        type: 'category',
        data: periods,
        splitLine: { show: true, lineStyle: { color: th.grid, type: 'dashed' } },
        axisLine: { lineStyle: { color: th.axis } },
        axisTick: { show: false },
        axisLabel: { color: th.muted, fontSize: 9, interval: 0 }
      },
      yAxis: {
        type: 'category',
        data: regions,
        splitLine: { show: true, lineStyle: { color: th.grid, type: 'dashed' } },
        axisLine: { lineStyle: { color: th.axis } },
        axisTick: { show: false },
        axisLabel: { color: th.text, fontSize: 10 }
      },
      series: [{
        type: 'scatter',
        symbol: 'circle',
        data: data,
        z: 3,
        emphasis: {
          scale: 1.15,
          itemStyle: {
            color: th.accent2,
            shadowBlur: 14,
            shadowColor: th.accent2
          }
        }
      }]
    };
  }

  function buildPaydelay(th) {
    var rows = D.paydelay;
    var total = 0;
    rows.forEach(function (d) { total += d.order_cnt; });
    var vFrom = lerp(th.series2, '#ffffff', th.isDark ? 0.22 : 0.35);
    var vTo = lerp(th.series2, th.bg, th.isDark ? 0.45 : 0.20);

    return {
      animation: false,
      grid: { left: 56, right: 12, top: 18, bottom: 30 },
      tooltip: Object.assign({}, tipStyle(th), {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: rgba(th.accent, 0.07) } },
        formatter: function (ps) {
          var p = ps[0], d = null;
          for (var i = 0; i < rows.length; i++) if (rows[i].delay_bucket === p.name) d = rows[i];
          if (!d) return p.name;
          return '<b>' + p.name + '</b><br/>订单量　' + fmtInt(d.order_cnt) + ' 单' +
            '<br/>占比　' + (d.order_cnt / total * 100).toFixed(1) + '%' +
            '<br/>净成交额　' + fmtMoney(d.net_amt);
        }
      }),
      xAxis: {
        type: 'category',
        data: rows.map(function (d) { return d.delay_bucket; }),
        axisLine: { lineStyle: { color: th.axis } },
        axisTick: { show: false },
        axisLabel: {
          color: th.muted, fontSize: 10, interval: 0,
          formatter: function (v) { return v === '30min-2h' ? '30m-2h' : v; }
        }
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: th.grid, type: 'dashed' } },
        axisLabel: { color: th.muted, fontSize: 10 }
      },
      series: [{
        type: 'bar',
        barWidth: '48%',
        data: rows.map(function (d, i) {
          var isLast = i === rows.length - 1;
          return {
            value: d.order_cnt,
            itemStyle: {
              borderRadius: [3, 3, 0, 0],
              color: isLast ? peakGrad(th) : barGrad(vFrom, vTo)
            }
          };
        })
      }]
    };
  }

  function buildTrend(th) {
    var rows = D.trend;
    return {
      animation: false,
      grid: { left: 48, right: 24, top: 26, bottom: 26 },
      tooltip: Object.assign({}, tipStyle(th), {
        trigger: 'axis',
        formatter: function (ps) {
          var p = ps[0], d = null;
          for (var i = 0; i < rows.length; i++) if (rows[i].day_no === p.value) d = rows[i];
          return '<b>' + (d ? d.order_date : p.name) + '</b><br/>订单量　' +
            fmtInt(p.value) + ' 单' + (d ? '<br/>净成交额　' + fmtMoney(d.net_amt) : '');
        }
      }),
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: rows.map(function (d) { return d.day_no; }),
        axisLine: { lineStyle: { color: th.axis } },
        axisTick: { show: false },
        axisLabel: {
          color: th.muted,
          fontSize: 10,
          interval: 6,
          formatter: function (v) { return '2/' + v; }
        }
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: th.grid, type: 'dashed' } },
        axisLabel: { color: th.muted, fontSize: 11 }
      },
      series: [{
        type: 'line',
        smooth: false,
        symbol: 'circle',
        symbolSize: 5,
        showSymbol: false,
        data: rows.map(function (d) { return d.order_cnt; }),
        lineStyle: {
          color: th.accent,
          width: 2,
          shadowColor: th.lineGlow,
          shadowBlur: th.isDark ? 10 : 4
        },
        itemStyle: { color: th.accent, borderColor: th.bg, borderWidth: 1 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: rgba(th.accent, th.isDark ? 0.34 : 0.26) },
            { offset: 1, color: rgba(th.accent, 0.01) }
          ])
        },
        markPoint: {
          symbol: 'circle',
          symbolSize: 8,
          itemStyle: {
            color: th.accent2,
            borderColor: th.bg,
            borderWidth: 2,
            shadowColor: th.accent2,
            shadowBlur: 12
          },
          label: {
            show: true,
            position: 'top',
            offset: [0, -6],
            fontSize: 10,
            color: th.accent2,
            formatter: function (p) { return fmtInt(p.value); }
          },
          data: [{ type: 'max' }]
        }
      }]
    };
  }

  var BUILDERS = {
    'chart-map': buildMap,
    'chart-region': buildRegion,
    'chart-period': buildPeriod,
    'chart-paydelay': buildPaydelay,
    'chart-trend': buildTrend
  };

  function renderKpi() {
    var k = D.kpi[0];
    var items = [
      { label: '下单量', value: fmtInt(k.order_cnt) + ' 笔' },
      { label: '净单量', value: fmtInt(k.net_order_cnt) + ' 笔' },
      { label: '退款率', value: (k.refund_rate * 100).toFixed(1) + '%' },
      { label: '净成交额', value: fmtMoney(k.net_amt) }
    ];
    document.getElementById('kpi-group').innerHTML = items.map(function (it) {
      return '<div class="kpi">' +
        '<div class="kpi-label">' + it.label + '</div>' +
        '<div class="kpi-value">' + it.value + '</div>' +
        '</div>';
    }).join('');
  }

  function renderCharts() {
    var th = T();
    Object.keys(BUILDERS).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (!charts[id]) {
        charts[id] = echarts.init(el, null, { renderer: 'canvas' });
      }
      charts[id].setOption(BUILDERS[id](th), true);
    });
  }

  function applyTheme(name) {
    if (!window.THEMES[name]) return;
    current = name;
    window.applyCssVars(T());
    renderCharts();
    var btn = document.getElementById('theme-btn');
    if (btn) btn.textContent = T().label;
    try { localStorage.setItem('dash-theme', name); } catch (e) {}
  }

  function bindDrill() {
    mapChart = charts['chart-map'];
    if (!mapChart) return;

    var mask = document.getElementById('drill-mask');
    var body = document.getElementById('drill-body');
    var close = document.getElementById('drill-close');

    mapChart.on('click', function (p) {
      if (p.seriesType !== 'map' || !p.name) return;
      var short = SHORT[p.name] || p.name;
      var item = findProv(short);
      if (!item) return;

      var rank = 0;
      SORTED.forEach(function (d, i) { if (d.province === short) rank = i + 1; });

      var unit = item.net_amt / item.order_cnt;
      var share = item.order_cnt / D.kpi[0].order_cnt * 100;

      body.innerHTML =
        '<div class="drill-title">' + short + '</div>' +
        '<div class="drill-sub">' + item.region + ' · 全国第 ' + rank + ' / 31</div>' +
        '<div class="drill-row"><span class="drill-k">订单量</span>' +
          '<span class="drill-v">' + fmtInt(item.order_cnt) + ' 单</span></div>' +
        '<div class="drill-row"><span class="drill-k">占全国</span>' +
          '<span class="drill-v">' + share.toFixed(1) + '%</span></div>' +
        '<div class="drill-row"><span class="drill-k">净成交额</span>' +
          '<span class="drill-v">' + fmtMoney(item.net_amt) + '</span></div>' +
        '<div class="drill-row"><span class="drill-k">客单价</span>' +
          '<span class="drill-v small">¥' + unit.toFixed(2) + '</span></div>';

      mask.classList.add('show');
    });

    function hide() { mask.classList.remove('show'); }
    close.addEventListener('click', hide);
    mask.addEventListener('click', function (e) { if (e.target === mask) hide(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hide();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    requestAnimationFrame(function () {
      var saved = null;
      try { saved = localStorage.getItem('dash-theme'); } catch (e) {}
      if (saved && window.THEMES[saved]) current = saved;
      var qs = '';
      try { qs = (new URLSearchParams(location.search)).get('theme') || ''; } catch (e) {}
      if (qs && window.THEMES[qs]) current = qs;

      try {
        renderKpi();
        window.applyCssVars(T());
        renderCharts();
        bindDrill();
      } catch (e) {
        if (window.console) console.error(e);
      }

      var btn = document.getElementById('theme-btn');
      btn.textContent = T().label;
      btn.addEventListener('click', function () {
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });

      window.addEventListener('resize', function () {
        Object.keys(charts).forEach(function (k) { charts[k].resize(); });
      });
    });
  });
})();
