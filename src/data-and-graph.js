/* ============================================================
   APEX Calc — Engineering Units, CODATA Constants,
   Resistor Codes, Reference Data & 2D/3D Graph Engines
   ============================================================ */
(function (root) {
  'use strict';

  const UNIT_CATEGORIES = [
    {
      id: 'length', name: 'ความยาว', icon: '📏', base: 'm',
      units: [
        ['m', 'เมตร (m)', 1],
        ['km', 'กิโลเมตร (km)', 1000],
        ['cm', 'เซนติเมตร (cm)', 0.01],
        ['mm', 'มิลลิเมตร (mm)', 0.001],
        ['µm', 'ไมโครเมตร (µm)', 1e-6],
        ['nm', 'นาโนเมตร (nm)', 1e-9],
        ['Å', 'อังสตรอม (Å)', 1e-10],
        ['in', 'นิ้ว (in)', 0.0254],
        ['ft', 'ฟุต (ft)', 0.3048],
        ['yd', 'หลา (yd)', 0.9144],
        ['mi', 'ไมล์ (mi)', 1609.344],
        ['nmi', 'ไมล์ทะเล (nmi)', 1852],
        ['AU', 'หน่วยดาราศาสตร์ (AU)', 1.495978707e11],
        ['ly', 'ปีแสง (ly)', 9.4607304725808e15]
      ]
    },
    {
      id: 'mass', name: 'มวล', icon: '⚖️', base: 'kg',
      units: [
        ['kg', 'กิโลกรัม (kg)', 1],
        ['g', 'กรัม (g)', 0.001],
        ['mg', 'มิลลิกรัม (mg)', 1e-6],
        ['µg', 'ไมโครกรัม (µg)', 1e-9],
        ['t', 'เมตริกตัน (t)', 1000],
        ['lb', 'ปอนด์ (lb)', 0.45359237],
        ['oz', 'ออนซ์ (oz)', 0.028349523125],
        ['u', 'มวลอะตอม (u)', 1.6605390666e-27],
        ['slug', 'สลัก (slug)', 14.593902937]
      ]
    },
    {
      id: 'temp', name: 'อุณหภูมิ', icon: '🌡️', custom: true,
      units: [
        ['C', 'เซลเซียส (°C)'],
        ['F', 'ฟาเรนไฮต์ (°F)'],
        ['K', 'เคลวิน (K)'],
        ['R', 'แรงคิน (°R)']
      ],
      toBase: (v, u) => u === 'C' ? v + 273.15 : u === 'F' ? (v + 459.67) * 5 / 9 : u === 'R' ? v * 5 / 9 : v,
      fromBase: (k, u) => u === 'C' ? k - 273.15 : u === 'F' ? k * 9 / 5 - 459.67 : u === 'R' ? k * 9 / 5 : k
    },
    {
      id: 'pressure', name: 'ความดัน', icon: '⏱️', base: 'Pa',
      units: [
        ['Pa', 'ปาสคาล (Pa)', 1],
        ['kPa', 'กิโลปาสคาล (kPa)', 1000],
        ['MPa', 'เมกะปาสคาล (MPa)', 1e6],
        ['GPa', 'กิกะปาสคาล (GPa)', 1e9],
        ['bar', 'บาร์ (bar)', 1e5],
        ['mbar', 'มิลลิบาร์ (mbar)', 100],
        ['atm', 'บรรยากาศ (atm)', 101325],
        ['psi', 'ปอนด์/ตร.นิ้ว (psi)', 6894.757293168],
        ['mmHg', 'mmHg / Torr', 133.322387415],
        ['inHg', 'นิ้วปรอท (inHg)', 3386.389]
      ]
    },
    {
      id: 'energy', name: 'พลังงาน', icon: '⚡', base: 'J',
      units: [
        ['J', 'จูล (J)', 1],
        ['kJ', 'กิโลจูล (kJ)', 1000],
        ['MJ', 'เมกะจูล (MJ)', 1e6],
        ['Wh', 'วัตต์-ชั่วโมง (Wh)', 3600],
        ['kWh', 'กิโลวัตต์-ชั่วโมง (kWh)', 3.6e6],
        ['cal', 'แคลอรี (cal)', 4.184],
        ['kcal', 'กิโลแคลอรี (kcal)', 4184],
        ['BTU', 'BTU', 1055.05585262],
        ['eV', 'อิเล็กตรอนโวลต์ (eV)', 1.602176634e-19],
        ['keV', 'keV', 1.602176634e-16],
        ['MeV', 'MeV', 1.602176634e-13],
        ['ft·lbf', 'ฟุต-ปอนด์แรง', 1.3558179483314]
      ]
    },
    {
      id: 'power', name: 'กำลัง', icon: '🔌', base: 'W',
      units: [
        ['W', 'วัตต์ (W)', 1],
        ['mW', 'มิลลิวัตต์ (mW)', 0.001],
        ['kW', 'กิโลวัตต์ (kW)', 1000],
        ['MW', 'เมกะวัตต์ (MW)', 1e6],
        ['GW', 'กิกะวัตต์ (GW)', 1e9],
        ['hp', 'แรงม้ากล (hp)', 745.699871582],
        ['PS', 'แรงม้าเมตริก (PS)', 735.49875],
        ['BTU/h', 'BTU/ชั่วโมง', 0.29307107]
      ]
    },
    {
      id: 'force', name: 'แรง', icon: '🧲', base: 'N',
      units: [
        ['N', 'นิวตัน (N)', 1],
        ['kN', 'กิโลนิวตัน (kN)', 1000],
        ['MN', 'เมกะนิวตัน (MN)', 1e6],
        ['mN', 'มิลลินิวตัน (mN)', 0.001],
        ['dyn', 'ไดน์ (dyn)', 1e-5],
        ['kgf', 'กิโลกรัมแรง (kgf)', 9.80665],
        ['lbf', 'ปอนด์แรง (lbf)', 4.44822161526]
      ]
    },
    {
      id: 'speed', name: 'ความเร็ว', icon: '🚀', base: 'm/s',
      units: [
        ['m/s', 'เมตร/วินาที (m/s)', 1],
        ['km/h', 'กิโลเมตร/ชม. (km/h)', 1 / 3.6],
        ['mph', 'ไมล์/ชม. (mph)', 0.44704],
        ['kn', 'นอต (kn)', 1852 / 3600],
        ['ft/s', 'ฟุต/วินาที (ft/s)', 0.3048],
        ['Mach', 'มัค (ที่ระดับน้ำทะเล)', 340.29],
        ['c', 'ความเร็วแสง (c)', 299792458]
      ]
    },
    {
      id: 'area', name: 'พื้นที่', icon: '⬜', base: 'm²',
      units: [
        ['m²', 'ตร.เมตร (m²)', 1],
        ['km²', 'ตร.กม. (km²)', 1e6],
        ['cm²', 'ตร.ซม. (cm²)', 1e-4],
        ['mm²', 'ตร.มม. (mm²)', 1e-6],
        ['ha', 'เฮกตาร์ (ha)', 1e4],
        ['ไร่', 'ไร่ (ไทย)', 1600],
        ['งาน', 'งาน (ไทย)', 400],
        ['ตร.วา', 'ตารางวา (ไทย)', 4],
        ['ft²', 'ตร.ฟุต (ft²)', 0.09290304],
        ['in²', 'ตร.นิ้ว (in²)', 0.00064516],
        ['ac', 'เอเคอร์ (ac)', 4046.8564224]
      ]
    },
    {
      id: 'volume', name: 'ปริมาตร', icon: '🧪', base: 'm³',
      units: [
        ['m³', 'ลบ.เมตร (m³)', 1],
        ['L', 'ลิตร (L)', 0.001],
        ['mL', 'มิลลิลิตร / cm³', 1e-6],
        ['mm³', 'ลบ.มม. (mm³)', 1e-9],
        ['galUS', 'แกลลอน US', 0.003785411784],
        ['galUK', 'แกลลอน UK', 0.00454609],
        ['bbl', 'บาร์เรลน้ำมัน', 0.158987294928],
        ['ft³', 'ลบ.ฟุต (ft³)', 0.028316846592],
        ['in³', 'ลบ.นิ้ว (in³)', 1.6387064e-5]
      ]
    },
    {
      id: 'angle', name: 'มุม', icon: '📐', base: 'rad',
      units: [
        ['deg', 'องศา (°)', Math.PI / 180],
        ['rad', 'เรเดียน (rad)', 1],
        ['grad', 'เกรเดียน (grad)', Math.PI / 200],
        ['arcmin', 'ลิปดา (′)', Math.PI / 10800],
        ['arcsec', 'พิลิปดา (″)', Math.PI / 648000],
        ['rev', 'รอบ (rev)', 2 * Math.PI]
      ]
    },
    {
      id: 'data', name: 'ข้อมูล', icon: '💾', base: 'B',
      units: [
        ['b', 'บิต (bit)', 0.125],
        ['B', 'ไบต์ (B)', 1],
        ['KB', 'กิโลไบต์ (10³)', 1e3],
        ['MB', 'เมกะไบต์ (10⁶)', 1e6],
        ['GB', 'กิกะไบต์ (10⁹)', 1e9],
        ['TB', 'เทราไบต์ (10¹²)', 1e12],
        ['KiB', 'กิบิไบต์ (2¹⁰)', 1024],
        ['MiB', 'เมบิไบต์ (2²⁰)', 1048576],
        ['GiB', 'กิบิไบต์ (2³⁰)', 1073741824],
        ['TiB', 'เทบิไบต์ (2⁴⁰)', 1099511627776]
      ]
    },
    {
      id: 'freq', name: 'ความถี่', icon: '〰️', base: 'Hz',
      units: [
        ['Hz', 'เฮิรตซ์ (Hz)', 1],
        ['kHz', 'กิโลเฮิรตซ์ (kHz)', 1e3],
        ['MHz', 'เมกะเฮิรตซ์ (MHz)', 1e6],
        ['GHz', 'กิกะเฮิรตซ์ (GHz)', 1e9],
        ['THz', 'เทราเฮิรตซ์ (THz)', 1e12],
        ['rpm', 'รอบ/นาที (RPM)', 1 / 60],
        ['rad/s', 'เรเดียน/วินาที', 1 / (2 * Math.PI)]
      ]
    },
    {
      id: 'time', name: 'เวลา', icon: '⏳', base: 's',
      units: [
        ['ns', 'นาโนวินาที (ns)', 1e-9],
        ['µs', 'ไมโครวินาที (µs)', 1e-6],
        ['ms', 'มิลลิวินาที (ms)', 0.001],
        ['s', 'วินาที (s)', 1],
        ['min', 'นาที (min)', 60],
        ['h', 'ชั่วโมง (h)', 3600],
        ['day', 'วัน (day)', 86400],
        ['wk', 'สัปดาห์', 604800],
        ['yr', 'ปี (365.25 วัน)', 31557600]
      ]
    },
    {
      id: 'electric', name: 'ไฟฟ้า (R/C/L)', icon: '🔋', base: 'Ω', custom: false,
      units: [
        ['mΩ', 'มิลลิโอห์ม (mΩ)', 0.001],
        ['Ω', 'โอห์ม (Ω)', 1],
        ['kΩ', 'กิโลโอห์ม (kΩ)', 1e3],
        ['MΩ', 'เมกะโอห์ม (MΩ)', 1e6],
        ['GΩ', 'กิกะโอห์ม (GΩ)', 1e9]
      ]
    },
    {
      id: 'flow', name: 'อัตราไหล', icon: '💧', base: 'm³/s',
      units: [
        ['m³/s', 'ลบ.ม./วินาที', 1],
        ['m³/h', 'ลบ.ม./ชั่วโมง', 1 / 3600],
        ['L/s', 'ลิตร/วินาที', 0.001],
        ['L/min', 'ลิตร/นาที (LPM)', 0.001 / 60],
        ['GPM', 'แกลลอน US/นาที', 0.003785411784 / 60],
        ['CFM', 'ลบ.ฟุต/นาที', 0.028316846592 / 60]
      ]
    }
  ];

  const CODATA_CONSTANTS = [
    { cat: 'สากล', sym: 'c', alias: 'c_0', name: 'ความเร็วแสงในสุญญากาศ', val: '299792458', unit: 'm/s' },
    { cat: 'สากล', sym: 'h', alias: 'h_P', name: 'ค่าคงที่พลังค์', val: '6.62607015e-34', unit: 'J·s' },
    { cat: 'สากล', sym: 'ħ', alias: '(h_P/(2*pi))', name: 'ค่าคงที่พลังค์แบบลดรูป', val: '1.054571817e-34', unit: 'J·s' },
    { cat: 'สากล', sym: 'G', alias: 'G_N', name: 'ค่าคงที่ความโน้มถ่วงสากล', val: '6.67430e-11', unit: 'N·m²/kg²' },
    { cat: 'สากล', sym: 'g₀', alias: 'g_0', name: 'ความเร่งโน้มถ่วงมาตรฐาน', val: '9.80665', unit: 'm/s²' },
    { cat: 'แม่เหล็กไฟฟ้า', sym: 'e', alias: 'q_e', name: 'ประจุไฟฟ้ามูลฐาน', val: '1.602176634e-19', unit: 'C' },
    { cat: 'แม่เหล็กไฟฟ้า', sym: 'ε₀', alias: 'eps_0', name: 'สภาพยอมไฟฟ้าสุญญากาศ', val: '8.8541878128e-12', unit: 'F/m' },
    { cat: 'แม่เหล็กไฟฟ้า', sym: 'μ₀', alias: 'mu_0', name: 'สภาพซึมผ่านแม่เหล็กสุญญากาศ', val: '1.25663706212e-6', unit: 'H/m' },
    { cat: 'แม่เหล็กไฟฟ้า', sym: 'kₑ', alias: '8.9875517923e9', name: 'ค่าคงที่คูลอมบ์', val: '8.9875517923e9', unit: 'N·m²/C²' },
    { cat: 'แม่เหล็กไฟฟ้า', sym: 'Z₀', alias: '376.730313668', name: 'อิมพีแดนซ์สุญญากาศ', val: '376.730313668', unit: 'Ω' },
    { cat: 'แม่เหล็กไฟฟ้า', sym: 'Φ₀', alias: '2.067833848e-15', name: 'ควอนตัมฟลักซ์แม่เหล็ก', val: '2.067833848e-15', unit: 'Wb' },
    { cat: 'อุณหพลศาสตร์', sym: 'k_B', alias: 'k_B', name: 'ค่าคงที่โบลต์ซมันน์', val: '1.380649e-23', unit: 'J/K' },
    { cat: 'อุณหพลศาสตร์', sym: 'N_A', alias: 'N_A', name: 'เลขอาโวกาโดร', val: '6.02214076e23', unit: 'mol⁻¹' },
    { cat: 'อุณหพลศาสตร์', sym: 'R', alias: 'R_gas', name: 'ค่าคงที่แก๊สอุดมคติ', val: '8.314462618', unit: 'J/(mol·K)' },
    { cat: 'อุณหพลศาสตร์', sym: 'σ', alias: '5.670374419e-8', name: 'ค่าคงที่สเตฟาน-โบลต์ซมันน์', val: '5.670374419e-8', unit: 'W/(m²·K⁴)' },
    { cat: 'อุณหพลศาสตร์', sym: 'F', alias: '96485.33212', name: 'ค่าคงที่ฟาราเดย์', val: '96485.33212', unit: 'C/mol' },
    { cat: 'อะตอม', sym: 'mₑ', alias: 'm_e', name: 'มวลอิเล็กตรอน', val: '9.1093837015e-31', unit: 'kg' },
    { cat: 'อะตอม', sym: 'mₚ', alias: 'm_p', name: 'มวลโปรตอน', val: '1.67262192369e-27', unit: 'kg' },
    { cat: 'อะตอม', sym: 'mₙ', alias: '1.67492749804e-27', name: 'มวลนิวตรอน', val: '1.67492749804e-27', unit: 'kg' },
    { cat: 'อะตอม', sym: 'a₀', alias: '5.29177210903e-11', name: 'รัศมีโบร์', val: '5.29177210903e-11', unit: 'm' },
    { cat: 'อะตอม', sym: 'R∞', alias: '10973731.56816', name: 'ค่าคงที่ริดเบิร์ก', val: '10973731.56816', unit: 'm⁻¹' },
    { cat: 'อะตอม', sym: 'α', alias: '7.2973525693e-3', name: 'ค่าคงที่โครงสร้างละเอียด', val: '7.2973525693e-3', unit: 'ไร้มิติ' },
    { cat: 'คณิตศาสตร์', sym: 'π', alias: 'pi', name: 'พาย (Pi)', val: '3.141592653589793', unit: '' },
    { cat: 'คณิตศาสตร์', sym: 'e', alias: 'e', name: 'เลขออยเลอร์', val: '2.718281828459045', unit: '' },
    { cat: 'คณิตศาสตร์', sym: 'φ', alias: 'phi', name: 'อัตราส่วนทองคำ', val: '1.618033988749895', unit: '' },
    { cat: 'คณิตศาสตร์', sym: 'γ', alias: '0.5772156649015329', name: 'ค่าคงที่ออยเลอร์-มาสเชโรนี', val: '0.5772156649015329', unit: '' }
  ];

  const SI_PREFIXES = [
    ['Q', 'quetta', '10³⁰'], ['R', 'ronna', '10²⁷'], ['Y', 'yotta', '10²⁴'], ['Z', 'zetta', '10²¹'],
    ['E', 'exa', '10¹⁸'], ['P', 'peta', '10¹⁵'], ['T', 'tera', '10¹²'], ['G', 'giga', '10⁹'],
    ['M', 'mega', '10⁶'], ['k', 'kilo', '10³'], ['m', 'milli', '10⁻³'], ['µ', 'micro', '10⁻⁶'],
    ['n', 'nano', '10⁻⁹'], ['p', 'pico', '10⁻¹²'], ['f', 'femto', '10⁻¹⁵'], ['a', 'atto', '10⁻¹⁸'],
    ['z', 'zepto', '10⁻²¹'], ['y', 'yocto', '10⁻²⁴'], ['r', 'ronto', '10⁻²⁷'], ['q', 'quecto', '10⁻³⁰']
  ];

  const RESISTOR_COLORS = [
    { name: 'ดำ', en: 'Black', hex: '#1c1917', digit: 0, mult: 1, tol: null, tcr: 250 },
    { name: 'น้ำตาล', en: 'Brown', hex: '#78350f', digit: 1, mult: 10, tol: 1, tcr: 100 },
    { name: 'แดง', en: 'Red', hex: '#dc2626', digit: 2, mult: 100, tol: 2, tcr: 50 },
    { name: 'ส้ม', en: 'Orange', hex: '#ea580c', digit: 3, mult: 1e3, tol: null, tcr: 15 },
    { name: 'เหลือง', en: 'Yellow', hex: '#eab308', digit: 4, mult: 1e4, tol: null, tcr: 25 },
    { name: 'เขียว', en: 'Green', hex: '#16a34a', digit: 5, mult: 1e5, tol: 0.5, tcr: 20 },
    { name: 'น้ำเงิน', en: 'Blue', hex: '#2563eb', digit: 6, mult: 1e6, tol: 0.25, tcr: 10 },
    { name: 'ม่วง', en: 'Violet', hex: '#7c3aed', digit: 7, mult: 1e7, tol: 0.1, tcr: 5 },
    { name: 'เทา', en: 'Gray', hex: '#64748b', digit: 8, mult: 1e8, tol: 0.05, tcr: 1 },
    { name: 'ขาว', en: 'White', hex: '#f1f5f9', digit: 9, mult: 1e9, tol: null, tcr: null },
    { name: 'ทอง', en: 'Gold', hex: '#ca8a04', digit: null, mult: 0.1, tol: 5, tcr: null },
    { name: 'เงิน', en: 'Silver', hex: '#94a3b8', digit: null, mult: 0.01, tol: 10, tcr: null }
  ];

  // ---------- 2D Interactive Graphing Engine ----------
  const GRAPH_COLORS = ['#22D3EE', '#F59E0B', '#A78BFA', '#10B981', '#FB7185', '#38BDF8', '#F472B6', '#84CC16'];

  class Graph2D {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.xMin = -10; this.xMax = 10;
      this.yMin = -6.5; this.yMax = 6.5;
      this.curves = [];
      this.params = {};
      this.funcs = {};
      this.angleUnit = 'RAD';
      this.dark = true;
      this.showDerivative = false;
      this.polarGrid = false;
      this.integralRange = null; // { curveIdx, a, b }
      this.tracePoint = null;
      this.specialPoints = [];
      this.onTrace = opts.onTrace || (() => {});
      this.onBoundsChange = opts.onBoundsChange || (() => {});
      this._pointers = new Map();
      this._lastPinchDist = null;
      this._dragStart = null;
      this._bindEvents();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(100, Math.floor(rect.height));
      if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
      }
      this.w = w; this.h = h; this.dpr = dpr;
    }

    toScreenX(x) { return ((x - this.xMin) / (this.xMax - this.xMin)) * this.w; }
    toScreenY(y) { return this.h - ((y - this.yMin) / (this.yMax - this.yMin)) * this.h; }
    toWorldX(sx) { return this.xMin + (sx / this.w) * (this.xMax - this.xMin); }
    toWorldY(sy) { return this.yMax - (sy / this.h) * (this.yMax - this.yMin); }

    squareAxes() {
      if (!this.w || !this.h) return;
      const cx = 0.5 * (this.xMin + this.xMax);
      const cy = 0.5 * (this.yMin + this.yMax);
      const xSpan = this.xMax - this.xMin;
      const ySpan = xSpan * (this.h / this.w);
      this.yMin = cy - ySpan / 2;
      this.yMax = cy + ySpan / 2;
      this.xMin = cx - xSpan / 2;
      this.xMax = cx + xSpan / 2;
    }

    zoomAt(factor, sx, sy) {
      const wx = this.toWorldX(sx ?? this.w / 2);
      const wy = this.toWorldY(sy ?? this.h / 2);
      this.xMin = wx + (this.xMin - wx) * factor;
      this.xMax = wx + (this.xMax - wx) * factor;
      this.yMin = wy + (this.yMin - wy) * factor;
      this.yMax = wy + (this.yMax - wy) * factor;
      this.render();
      this.onBoundsChange();
    }

    resetView() {
      this.xMin = -10; this.xMax = 10;
      const aspect = (this.h || 400) / (this.w || 600);
      const halfY = 10 * aspect;
      this.yMin = -halfY; this.yMax = halfY;
      this.tracePoint = null;
      this.render();
    }

    _niceStep(span, targetTicks = 8) {
      const rough = span / targetTicks;
      const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
      const norm = rough / pow10;
      if (norm < 1.5) return pow10;
      if (norm < 3.5) return 2 * pow10;
      if (norm < 7.5) return 5 * pow10;
      return 10 * pow10;
    }

    _bindEvents() {
      const c = this.canvas;
      c.style.touchAction = 'none';

      c.addEventListener('pointerdown', (e) => {
        c.setPointerCapture(e.pointerId);
        const r = c.getBoundingClientRect();
        const pt = { x: e.clientX - r.left, y: e.clientY - r.top };
        this._pointers.set(e.pointerId, pt);
        if (this._pointers.size === 1) {
          this._dragStart = { ...pt, moved: false, xMin: this.xMin, xMax: this.xMax, yMin: this.yMin, yMax: this.yMax };
        } else if (this._pointers.size === 2) {
          const pts = Array.from(this._pointers.values());
          this._lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          this._dragStart = null;
        }
      });

      c.addEventListener('pointermove', (e) => {
        if (!this._pointers.has(e.pointerId)) return;
        const r = c.getBoundingClientRect();
        const pt = { x: e.clientX - r.left, y: e.clientY - r.top };
        this._pointers.set(e.pointerId, pt);

        if (this._pointers.size === 2) {
          const pts = Array.from(this._pointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          const midX = 0.5 * (pts[0].x + pts[1].x);
          const midY = 0.5 * (pts[0].y + pts[1].y);
          if (this._lastPinchDist && dist > 10) {
            const factor = this._lastPinchDist / dist;
            this.zoomAt(factor, midX, midY);
          }
          this._lastPinchDist = dist;
          return;
        }

        if (this._dragStart) {
          const dx = pt.x - this._dragStart.x;
          const dy = pt.y - this._dragStart.y;
          if (Math.hypot(dx, dy) > 4) this._dragStart.moved = true;
          if (this._dragStart.moved) {
            const wxDelta = (dx / this.w) * (this._dragStart.xMax - this._dragStart.xMin);
            const wyDelta = (dy / this.h) * (this._dragStart.yMax - this._dragStart.yMin);
            this.xMin = this._dragStart.xMin - wxDelta;
            this.xMax = this._dragStart.xMax - wxDelta;
            this.yMin = this._dragStart.yMin + wyDelta;
            this.yMax = this._dragStart.yMax + wyDelta;
            this.render();
          }
        }
      });

      const endPtr = (e) => {
        if (this._dragStart && !this._dragStart.moved && this._pointers.size === 1) {
          const r = c.getBoundingClientRect();
          this.traceNearest(e.clientX - r.left, e.clientY - r.top);
        }
        this._pointers.delete(e.pointerId);
        if (this._pointers.size < 2) this._lastPinchDist = null;
        if (this._pointers.size === 0) this._dragStart = null;
      };
      c.addEventListener('pointerup', endPtr);
      c.addEventListener('pointercancel', endPtr);

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = c.getBoundingClientRect();
        const factor = e.deltaY > 0 ? 1.15 : 0.87;
        this.zoomAt(factor, e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
    }

    traceNearest(sx, sy) {
      const M = window.ApexMath;
      const wx = this.toWorldX(sx);
      const wy = this.toWorldY(sy);
      let best = null;
      let bestDist = 42; // pixels

      // Snap to special points first
      for (const sp of this.specialPoints) {
        const d = Math.hypot(this.toScreenX(sp.x) - sx, this.toScreenY(sp.y) - sy);
        if (d < 20 && d < bestDist) {
          bestDist = d;
          best = { x: sp.x, y: sp.y, label: sp.label, color: sp.color, expr: sp.expr };
        }
      }

      if (!best) {
        for (const curve of this.curves) {
          if (!curve.visible || !curve.expr.trim() || curve.mode !== 'explicit') continue;
          try {
            const fn = M.compileRealFn(curve.cleanExpr, 'x', { angleUnit: this.angleUnit, vars: this.params, funcs: this.funcs });
            const cy = fn(wx);
            if (!Number.isFinite(cy)) continue;
            const d = Math.abs(this.toScreenY(cy) - sy);
            if (d < bestDist) {
              bestDist = d;
              const slope = M.numericDerivative(fn, wx);
              best = { x: wx, y: cy, slope, color: curve.color, expr: curve.expr, label: 'จุดบนกราฟ' };
            }
          } catch {}
        }
      }

      this.tracePoint = best;
      this.onTrace(best);
      this.render();
    }

    parseCurve(curve) {
      const raw = (curve.expr || '').trim();
      if (!raw) return null;
      // Check inequality: y < f(x), y <= f(x), y > f(x), y >= f(x)
      const ineqMatch = raw.match(/^\s*y\s*(<=|>=|<|>)\s*(.+)$/i);
      if (ineqMatch) {
        return { mode: 'ineq', op: ineqMatch[1], cleanExpr: ineqMatch[2] };
      }
      // Polar: r = f(θ) or r = f(theta)
      const polarMatch = raw.match(/^\s*r\s*=\s*(.+)$/i);
      if (polarMatch) {
        return { mode: 'polar', cleanExpr: polarMatch[1].replace(/\btheta\b/gi, 'θ') };
      }
      // Parametric: (x(t), y(t))
      const paramMatch = raw.match(/^\s*\(([^,]+),([^)]+)\)\s*$/);
      if (paramMatch && /\bt\b/.test(raw)) {
        return { mode: 'parametric', exprX: paramMatch[1].trim(), exprY: paramMatch[2].trim(), cleanExpr: raw };
      }
      // Explicit y = f(x)
      const expMatch = raw.match(/^\s*(?:y|f\(x\)|g\(x\)|h\(x\))\s*=\s*(.+)$/i);
      if (expMatch) {
        return { mode: 'explicit', cleanExpr: expMatch[1] };
      }
      // Implicit equation containing x, y and '='
      if (raw.includes('=') && /\by\b/i.test(raw)) {
        const [lhs, rhs] = raw.split('=');
        return { mode: 'implicit', cleanExpr: `(${lhs}) - (${rhs})` };
      }
      return { mode: 'explicit', cleanExpr: raw };
    }

    render() {
      const M = window.ApexMath;
      this.resize();
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      const bg = this.dark ? '#0B0F16' : '#FFFFFF';
      const gridMajor = this.dark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.10)';
      const gridMinor = this.dark ? 'rgba(148,163,184,0.05)' : 'rgba(15,23,42,0.04)';
      const axisColor = this.dark ? 'rgba(226,232,240,0.45)' : 'rgba(15,23,42,0.55)';
      const labelColor = this.dark ? 'rgba(203,213,225,0.68)' : 'rgba(51,65,85,0.78)';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.w, this.h);

      const xStep = this._niceStep(this.xMax - this.xMin, Math.max(5, Math.floor(this.w / 72)));
      const yStep = this._niceStep(this.yMax - this.yMin, Math.max(4, Math.floor(this.h / 64)));

      // Grid
      if (this.polarGrid) {
        const ox = this.toScreenX(0), oy = this.toScreenY(0);
        const maxR = Math.hypot(Math.max(Math.abs(this.xMin), Math.abs(this.xMax)), Math.max(Math.abs(this.yMin), Math.abs(this.yMax)));
        const rStep = Math.max(xStep, yStep);
        ctx.strokeStyle = gridMajor;
        ctx.lineWidth = 1;
        for (let r = rStep; r <= maxR; r += rStep) {
          const px = Math.abs(this.toScreenX(r) - ox);
          const py = Math.abs(this.toScreenY(r) - oy);
          ctx.beginPath();
          ctx.ellipse(ox, oy, px, py, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = gridMinor;
        for (let deg = 0; deg < 360; deg += 30) {
          const a = deg * Math.PI / 180;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(this.toScreenX(Math.cos(a) * maxR), this.toScreenY(Math.sin(a) * maxR));
          ctx.stroke();
        }
      } else {
        // Minor grid
        ctx.strokeStyle = gridMinor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = Math.floor(this.xMin / (xStep / 2)) * (xStep / 2); x <= this.xMax; x += xStep / 2) {
          const sx = this.toScreenX(x);
          ctx.moveTo(sx, 0); ctx.lineTo(sx, this.h);
        }
        for (let y = Math.floor(this.yMin / (yStep / 2)) * (yStep / 2); y <= this.yMax; y += yStep / 2) {
          const sy = this.toScreenY(y);
          ctx.moveTo(0, sy); ctx.lineTo(this.w, sy);
        }
        ctx.stroke();

        // Major grid
        ctx.strokeStyle = gridMajor;
        ctx.beginPath();
        for (let x = Math.floor(this.xMin / xStep) * xStep; x <= this.xMax; x += xStep) {
          const sx = this.toScreenX(x);
          ctx.moveTo(sx, 0); ctx.lineTo(sx, this.h);
        }
        for (let y = Math.floor(this.yMin / yStep) * yStep; y <= this.yMax; y += yStep) {
          const sy = this.toScreenY(y);
          ctx.moveTo(0, sy); ctx.lineTo(this.w, sy);
        }
        ctx.stroke();
      }

      // Main Axes
      const ox = this.toScreenX(0), oy = this.toScreenY(0);
      ctx.strokeStyle = axisColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (ox >= 0 && ox <= this.w) { ctx.moveTo(ox, 0); ctx.lineTo(ox, this.h); }
      if (oy >= 0 && oy <= this.h) { ctx.moveTo(0, oy); ctx.lineTo(this.w, oy); }
      ctx.stroke();

      // Tick labels
      ctx.fillStyle = labelColor;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const labelY = Math.max(4, Math.min(this.h - 18, oy + 5));
      for (let x = Math.floor(this.xMin / xStep) * xStep; x <= this.xMax; x += xStep) {
        if (Math.abs(x) < xStep * 0.01) continue;
        const sx = this.toScreenX(x);
        if (sx < 22 || sx > this.w - 22) continue;
        ctx.fillText(M.formatReal(x), sx, labelY);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const labelX = Math.max(36, Math.min(this.w - 6, ox - 6));
      for (let y = Math.floor(this.yMin / yStep) * yStep; y <= this.yMax; y += yStep) {
        if (Math.abs(y) < yStep * 0.01) continue;
        const sy = this.toScreenY(y);
        if (sy < 12 || sy > this.h - 12) continue;
        ctx.fillText(M.formatReal(y), labelX, sy);
      }

      // Plot curves & collect special points
      this.specialPoints = [];
      const compiledExplicit = [];

      for (let idx = 0; idx < this.curves.length; idx++) {
        const curve = this.curves[idx];
        if (!curve.visible) continue;
        const parsed = this.parseCurve(curve);
        if (!parsed) continue;
        curve.mode = parsed.mode;
        curve.cleanExpr = parsed.cleanExpr;

        try {
          if (parsed.mode === 'explicit' || parsed.mode === 'ineq') {
            const fn = M.compileRealFn(parsed.cleanExpr, 'x', { angleUnit: this.angleUnit, vars: this.params, funcs: this.funcs });
            if (parsed.mode === 'explicit') compiledExplicit.push({ curve, fn });

            // Shaded definite integral
            if (parsed.mode === 'explicit' && this.integralRange && this.integralRange.curveIdx === idx) {
              const ia = Math.min(this.integralRange.a, this.integralRange.b);
              const ib = Math.max(this.integralRange.a, this.integralRange.b);
              const samples = 140;
              ctx.save();
              ctx.fillStyle = hexAlpha(curve.color, 0.22);
              ctx.beginPath();
              ctx.moveTo(this.toScreenX(ia), this.toScreenY(0));
              for (let s = 0; s <= samples; s++) {
                const x = ia + (ib - ia) * (s / samples);
                const y = fn(x);
                if (Number.isFinite(y)) ctx.lineTo(this.toScreenX(x), this.toScreenY(Math.max(this.yMin - 10, Math.min(this.yMax + 10, y))));
              }
              ctx.lineTo(this.toScreenX(ib), this.toScreenY(0));
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            // Inequality shading
            if (parsed.mode === 'ineq') {
              const isLess = parsed.op.startsWith('<');
              ctx.save();
              ctx.fillStyle = hexAlpha(curve.color, 0.16);
              ctx.beginPath();
              let started = false;
              const stepPx = 2;
              for (let sx = 0; sx <= this.w; sx += stepPx) {
                const x = this.toWorldX(sx);
                const y = fn(x);
                if (!Number.isFinite(y)) continue;
                const sy = Math.max(-10, Math.min(this.h + 10, this.toScreenY(y)));
                if (!started) { ctx.moveTo(sx, sy); started = true; }
                else ctx.lineTo(sx, sy);
              }
              ctx.lineTo(this.w, isLess ? this.h + 10 : -10);
              ctx.lineTo(0, isLess ? this.h + 10 : -10);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            // Curve stroke
            ctx.save();
            ctx.strokeStyle = curve.color;
            ctx.lineWidth = 2.6;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            if (parsed.mode === 'ineq' && (parsed.op === '<' || parsed.op === '>')) ctx.setLineDash([7, 5]);
            ctx.beginPath();
            const nSteps = Math.min(900, Math.max(320, Math.floor(this.w * 1.4)));
            let penDown = false, prevY = null;
            const ySpan = this.yMax - this.yMin;
            for (let s = 0; s <= nSteps; s++) {
              const sx = (s / nSteps) * this.w;
              const x = this.toWorldX(sx);
              const y = fn(x);
              if (!Number.isFinite(y) || Math.abs(y) > 1e8) { penDown = false; prevY = null; continue; }
              if (prevY !== null && Math.abs(y - prevY) > ySpan * 1.6) { penDown = false; }
              const sy = this.toScreenY(y);
              if (!penDown) { ctx.moveTo(sx, sy); penDown = true; }
              else ctx.lineTo(sx, sy);
              prevY = y;
            }
            ctx.stroke();
            ctx.restore();

            // Optional derivative overlay (dashed thinner)
            if (parsed.mode === 'explicit' && this.showDerivative) {
              ctx.save();
              ctx.strokeStyle = hexAlpha(curve.color, 0.58);
              ctx.lineWidth = 1.6;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              let dPen = false, prevD = null;
              for (let s = 0; s <= 320; s++) {
                const sx = (s / 320) * this.w;
                const x = this.toWorldX(sx);
                const dy = M.numericDerivative(fn, x);
                if (!Number.isFinite(dy) || Math.abs(dy) > 1e8) { dPen = false; prevD = null; continue; }
                if (prevD !== null && Math.abs(dy - prevD) > ySpan * 1.6) dPen = false;
                const sy = this.toScreenY(dy);
                if (!dPen) { ctx.moveTo(sx, sy); dPen = true; }
                else ctx.lineTo(sx, sy);
                prevD = dy;
              }
              ctx.stroke();
              ctx.restore();
            }

            // Detect key features: y-intercept, roots, local extrema
            if (parsed.mode === 'explicit') {
              if (this.xMin <= 0 && this.xMax >= 0) {
                const y0 = fn(0);
                if (Number.isFinite(y0) && y0 >= this.yMin && y0 <= this.yMax) {
                  this.specialPoints.push({ x: 0, y: y0, label: 'จุดตัดแกน Y', color: curve.color, expr: curve.expr });
                }
              }
              const roots = M.findAllRoots(fn, this.xMin, this.xMax, 220);
              for (const r of roots.slice(0, 8)) {
                this.specialPoints.push({ x: r, y: 0, label: 'รากสมการ', color: curve.color, expr: curve.expr });
              }
              // Extrema
              const dx = (this.xMax - this.xMin) / 140;
              let prevDf = M.numericDerivative(fn, this.xMin);
              for (let s = 1; s < 140; s++) {
                const cx = this.xMin + s * dx;
                const curDf = M.numericDerivative(fn, cx);
                if (Number.isFinite(prevDf) && Number.isFinite(curDf) && prevDf * curDf < 0) {
                  const extX = M.solveBisection(x => M.numericDerivative(fn, x), cx - dx, cx, 1e-6, 30);
                  if (Number.isFinite(extX)) {
                    const extY = fn(extX);
                    if (Number.isFinite(extY) && extY >= this.yMin && extY <= this.yMax) {
                      this.specialPoints.push({ x: extX, y: extY, label: prevDf > 0 ? 'จุดสูงสุด' : 'จุดต่ำสุด', color: curve.color, expr: curve.expr });
                    }
                  }
                }
                prevDf = curDf;
              }
            }
          } else if (parsed.mode === 'polar') {
            const fn = M.compileRealFn(parsed.cleanExpr, 'θ', { angleUnit: 'RAD', vars: this.params, funcs: this.funcs });
            ctx.save();
            ctx.strokeStyle = curve.color;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            let pen = false;
            const tMax = Math.PI * 4;
            for (let s = 0; s <= 720; s++) {
              const th = (s / 720) * tMax;
              const r = fn(th);
              if (!Number.isFinite(r) || Math.abs(r) > 1e5) { pen = false; continue; }
              const sx = this.toScreenX(r * Math.cos(th));
              const sy = this.toScreenY(r * Math.sin(th));
              if (!pen) { ctx.moveTo(sx, sy); pen = true; }
              else ctx.lineTo(sx, sy);
            }
            ctx.stroke();
            ctx.restore();
          } else if (parsed.mode === 'parametric') {
            const fx = M.compileRealFn(parsed.exprX, 't', { angleUnit: this.angleUnit, vars: this.params, funcs: this.funcs });
            const fy = M.compileRealFn(parsed.exprY, 't', { angleUnit: this.angleUnit, vars: this.params, funcs: this.funcs });
            ctx.save();
            ctx.strokeStyle = curve.color;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            let pen = false;
            for (let s = 0; s <= 600; s++) {
              const t = -10 + (20 * s) / 600;
              const x = fx(t), y = fy(t);
              if (!Number.isFinite(x) || !Number.isFinite(y)) { pen = false; continue; }
              const sx = this.toScreenX(x), sy = this.toScreenY(y);
              if (!pen) { ctx.moveTo(sx, sy); pen = true; }
              else ctx.lineTo(sx, sy);
            }
            ctx.stroke();
            ctx.restore();
          } else if (parsed.mode === 'implicit') {
            // Fast marching-squares zero-contour
            const fxy = M.compileRealFn2D(parsed.cleanExpr, 'x', 'y', { angleUnit: this.angleUnit, vars: this.params, funcs: this.funcs });
            const cols = Math.min(120, Math.floor(this.w / 6));
            const rows = Math.min(100, Math.floor(this.h / 6));
            const dx = (this.xMax - this.xMin) / cols;
            const dy = (this.yMax - this.yMin) / rows;
            const grid = new Array(rows + 1);
            for (let j = 0; j <= rows; j++) {
              grid[j] = new Float64Array(cols + 1);
              const y = this.yMin + j * dy;
              for (let i = 0; i <= cols; i++) {
                grid[j][i] = fxy(this.xMin + i * dx, y);
              }
            }
            ctx.save();
            ctx.strokeStyle = curve.color;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            const interp = (a, b, va, vb) => {
              const d = vb - va;
              return Math.abs(d) < 1e-14 ? (a + b) / 2 : a + ((0 - va) / d) * (b - a);
            };
            for (let j = 0; j < rows; j++) {
              const y0 = this.yMin + j * dy, y1 = y0 + dy;
              for (let i = 0; i < cols; i++) {
                const x0 = this.xMin + i * dx, x1 = x0 + dx;
                const v0 = grid[j][i], v1 = grid[j][i + 1], v2 = grid[j + 1][i + 1], v3 = grid[j + 1][i];
                if (!Number.isFinite(v0) || !Number.isFinite(v1) || !Number.isFinite(v2) || !Number.isFinite(v3)) continue;
                const pts = [];
                if (v0 * v1 < 0) pts.push([interp(x0, x1, v0, v1), y0]);
                if (v1 * v2 < 0) pts.push([x1, interp(y0, y1, v1, v2)]);
                if (v2 * v3 < 0) pts.push([interp(x1, x0, v2, v3), y1]);
                if (v3 * v0 < 0) pts.push([x0, interp(y1, y0, v3, v0)]);
                if (pts.length >= 2) {
                  ctx.moveTo(this.toScreenX(pts[0][0]), this.toScreenY(pts[0][1]));
                  ctx.lineTo(this.toScreenX(pts[1][0]), this.toScreenY(pts[1][1]));
                  if (pts.length === 4) {
                    ctx.moveTo(this.toScreenX(pts[2][0]), this.toScreenY(pts[2][1]));
                    ctx.lineTo(this.toScreenX(pts[3][0]), this.toScreenY(pts[3][1]));
                  }
                }
              }
            }
            ctx.stroke();
            ctx.restore();
          }
        } catch {}
      }

      // Curve intersections
      for (let i = 0; i < compiledExplicit.length; i++) {
        for (let j = i + 1; j < compiledExplicit.length; j++) {
          const A = compiledExplicit[i], B = compiledExplicit[j];
          const diff = (x) => A.fn(x) - B.fn(x);
          const xs = M.findAllRoots(diff, this.xMin, this.xMax, 180);
          for (const x of xs.slice(0, 6)) {
            const y = A.fn(x);
            if (Number.isFinite(y) && y >= this.yMin && y <= this.yMax) {
              this.specialPoints.push({ x, y, label: 'จุดตัดกัน', color: this.dark ? '#F8FAFC' : '#0F172A', expr: `${A.curve.expr} ∩ ${B.curve.expr}` });
            }
          }
        }
      }

      // Draw subtle key point dots
      for (const sp of this.specialPoints) {
        const sx = this.toScreenX(sp.x), sy = this.toScreenY(sp.y);
        if (sx < -6 || sx > this.w + 6 || sy < -6 || sy > this.h + 6) continue;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = this.dark ? '#0B0F16' : '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = sp.color;
        ctx.stroke();
      }

      // Draw active trace point & crosshair
      if (this.tracePoint) {
        const tp = this.tracePoint;
        const sx = this.toScreenX(tp.x), sy = this.toScreenY(tp.y);
        ctx.save();
        ctx.strokeStyle = this.dark ? 'rgba(255,255,255,0.25)' : 'rgba(15,23,42,0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, 0); ctx.lineTo(sx, this.h);
        ctx.moveTo(0, sy); ctx.lineTo(this.w, sy);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = tp.color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = this.dark ? '#0B0F16' : '#FFFFFF';
        ctx.stroke();

        // Callout bubble
        const txt = `(${M.formatReal(tp.x, { format: 'FIX', fixDigits: 3 })}, ${M.formatReal(tp.y, { format: 'FIX', fixDigits: 3 })})`;
        ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(txt).width + 16;
        let bx = sx + 12, by = sy - 32;
        if (bx + tw > this.w - 6) bx = sx - tw - 12;
        if (by < 6) by = sy + 14;
        ctx.fillStyle = this.dark ? 'rgba(15,23,42,0.92)' : 'rgba(15,23,42,0.88)';
        roundRect(ctx, bx, by, tw, 24, 7);
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, bx + 8, by + 12);
      }

      ctx.restore();
    }
  }

  // ---------- 3D Surface Grapher (Pure Canvas Painter's Algorithm) ----------
  class Graph3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.expr = 'sin(sqrt(x^2 + y^2))';
      this.yaw = -0.65;
      this.pitch = 0.52;
      this.zoom = 1.0;
      this.range = 6;
      this.resolution = 30;
      this.colorMap = 'plasma';
      this.wireframe = false;
      this.dark = true;
      this.params = {};
      this.funcs = {};
      this._dragging = false;
      this._last = null;
      this._autoRotate = false;
      this._raf = null;
      this._bindEvents();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(100, Math.floor(rect.height));
      if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
      }
      this.w = w; this.h = h; this.dpr = dpr;
    }

    setAutoRotate(on) {
      this._autoRotate = on;
      if (on && !this._raf) {
        const tick = () => {
          if (!this._autoRotate) { this._raf = null; return; }
          if (!this._dragging) { this.yaw += 0.012; this.render(); }
          this._raf = requestAnimationFrame(tick);
        };
        this._raf = requestAnimationFrame(tick);
      } else if (!on && this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = null;
      }
    }

    _bindEvents() {
      const c = this.canvas;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', (e) => {
        c.setPointerCapture(e.pointerId);
        this._dragging = true;
        this._last = { x: e.clientX, y: e.clientY };
      });
      c.addEventListener('pointermove', (e) => {
        if (!this._dragging || !this._last) return;
        const dx = e.clientX - this._last.x;
        const dy = e.clientY - this._last.y;
        this.yaw += dx * 0.009;
        this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * 0.009));
        this._last = { x: e.clientX, y: e.clientY };
        this.render();
      });
      const stop = () => { this._dragging = false; this._last = null; };
      c.addEventListener('pointerup', stop);
      c.addEventListener('pointercancel', stop);
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoom = Math.max(0.4, Math.min(2.8, this.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
        this.render();
      }, { passive: false });
    }

    _colormap(t) {
      t = Math.max(0, Math.min(1, t));
      if (this.colorMap === 'ocean') {
        const r = Math.round(15 + 40 * t + 140 * Math.pow(t, 3));
        const g = Math.round(45 + 170 * t);
        const b = Math.round(120 + 135 * Math.sin(t * Math.PI * 0.65));
        return `rgb(${r},${g},${b})`;
      }
      if (this.colorMap === 'neon') {
        const r = Math.round(255 * Math.pow(t, 0.7));
        const g = Math.round(220 * (1 - Math.abs(t - 0.5) * 1.8));
        const b = Math.round(255 * (1 - t * 0.65));
        return `rgb(${r},${Math.max(40, g)},${b})`;
      }
      // Plasma-inspired vibrant default
      const r = Math.round(Math.min(255, 25 + 245 * Math.pow(t, 0.65)));
      const g = Math.round(Math.min(255, 18 + 210 * Math.pow(t, 1.7)));
      const b = Math.round(Math.min(255, 145 + 100 * Math.sin(t * Math.PI) - 90 * t));
      return `rgb(${r},${g},${Math.max(20, b)})`;
    }

    render() {
      const M = window.ApexMath;
      this.resize();
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      ctx.fillStyle = this.dark ? '#0B0F16' : '#F8FAFC';
      ctx.fillRect(0, 0, this.w, this.h);

      let fn;
      try {
        const clean = this.expr.replace(/^\s*z\s*=\s*/i, '');
        fn = M.compileRealFn2D(clean, 'x', 'y', { angleUnit: 'RAD', vars: this.params, funcs: this.funcs });
      } catch {
        ctx.fillStyle = '#FB7185';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ไม่สามารถแปลสมการ z = f(x, y)', this.w / 2, this.h / 2);
        ctx.restore();
        return;
      }

      const N = this.resolution;
      const R = this.range;
      const grid = [];
      let zMin = Infinity, zMax = -Infinity;
      for (let i = 0; i <= N; i++) {
        const row = [];
        const x = -R + (2 * R * i) / N;
        for (let j = 0; j <= N; j++) {
          const y = -R + (2 * R * j) / N;
          let z = fn(x, y);
          if (!Number.isFinite(z)) z = NaN;
          else z = Math.max(-R * 2, Math.min(R * 2, z));
          if (Number.isFinite(z)) {
            if (z < zMin) zMin = z;
            if (z > zMax) zMax = z;
          }
          row.push({ x, y, z });
        }
        grid.push(row);
      }
      if (!Number.isFinite(zMin)) { zMin = -1; zMax = 1; }
      const zSpan = Math.max(1e-6, zMax - zMin);
      const zMid = 0.5 * (zMin + zMax);
      const zScale = (R * 0.85) / Math.max(1, zSpan * 0.5);

      const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
      const cosP = Math.cos(this.pitch), sinP = Math.sin(this.pitch);
      const scale = Math.min(this.w, this.h) * 0.42 * this.zoom / R;
      const cx = this.w / 2, cy = this.h / 2 + 12;

      const project = (x, y, z) => {
        const zn = (z - zMid) * zScale;
        const x1 = x * cosY - y * sinY;
        const y1 = x * sinY + y * cosY;
        const y2 = y1 * cosP - zn * sinP;
        const z2 = y1 * sinP + zn * cosP;
        const persp = 1 / (1 + y2 / (R * 4.5));
        return { sx: cx + x1 * scale * persp, sy: cy - z2 * scale * persp, depth: y2 };
      };

      // Draw 3D bounding axes
      const axes = [
        [[-R, 0, zMid], [R, 0, zMid], 'X', '#FB7185'],
        [[0, -R, zMid], [0, R, zMid], 'Y', '#34D399'],
        [[0, 0, zMin], [0, 0, zMax], 'Z', '#38BDF8']
      ];
      ctx.lineWidth = 1.2;
      ctx.font = 'bold 11px ui-monospace, monospace';
      for (const [p0, p1, lbl, col] of axes) {
        const a = project(...p0), b = project(...p1);
        ctx.strokeStyle = hexAlpha(col, 0.55);
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(lbl, b.sx + 5, b.sy);
      }

      // Collect quads for painter's sort
      const quads = [];
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const p00 = grid[i][j], p10 = grid[i + 1][j], p11 = grid[i + 1][j + 1], p01 = grid[i][j + 1];
          if (!Number.isFinite(p00.z) || !Number.isFinite(p10.z) || !Number.isFinite(p11.z) || !Number.isFinite(p01.z)) continue;
          const a = project(p00.x, p00.y, p00.z);
          const b = project(p10.x, p10.y, p10.z);
          const c = project(p11.x, p11.y, p11.z);
          const d = project(p01.x, p01.y, p01.z);
          const zAvg = 0.25 * (p00.z + p10.z + p11.z + p01.z);
          const depth = 0.25 * (a.depth + b.depth + c.depth + d.depth);
          quads.push({ pts: [a, b, c, d], t: (zAvg - zMin) / zSpan, depth });
        }
      }

      quads.sort((u, v) => v.depth - u.depth);

      for (const q of quads) {
        ctx.beginPath();
        ctx.moveTo(q.pts[0].sx, q.pts[0].sy);
        ctx.lineTo(q.pts[1].sx, q.pts[1].sy);
        ctx.lineTo(q.pts[2].sx, q.pts[2].sy);
        ctx.lineTo(q.pts[3].sx, q.pts[3].sy);
        ctx.closePath();
        const col = this._colormap(q.t);
        if (!this.wireframe) {
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = this.dark ? 'rgba(11,15,22,0.35)' : 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        } else {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Legend range
      ctx.fillStyle = this.dark ? 'rgba(226,232,240,0.72)' : 'rgba(51,65,85,0.8)';
      ctx.font = '11px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`z ∈ [${M.formatReal(zMin, { format: 'FIX', fixDigits: 2 })}, ${M.formatReal(zMax, { format: 'FIX', fixDigits: 2 })}]`, 12, this.h - 12);

      ctx.restore();
    }
  }

  function hexAlpha(hex, alpha) {
    if (!hex || hex[0] !== '#') return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  root.ApexData = {
    UNIT_CATEGORIES,
    CODATA_CONSTANTS,
    SI_PREFIXES,
    RESISTOR_COLORS,
    GRAPH_COLORS,
    Graph2D,
    Graph3D
  };
}(typeof self !== 'undefined' ? self : this));
