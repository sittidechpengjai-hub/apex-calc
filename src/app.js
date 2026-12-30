/* ============================================================
   APEX Calc — Application Controller & All Module Renderers
   ============================================================ */
(function () {
  'use strict';

  const M = window.ApexMath;
  const D = window.ApexData;
  const STORAGE_KEY = 'apex_calc_state_v1';

  const DEFAULT_STATE = {
    view: 'calc',            // calc | graph | solve | matrix | stats | basen | units
    calcMode: 'hybrid',      // hybrid | notebook
    angleUnit: 'DEG',        // DEG | RAD | GRAD
    format: 'NORM',          // NORM | SCI | ENG | FIX
    fixDigits: 4,
    exact: true,
    complexMode: 'RECT',     // RECT | POLAR
    theme: 'dark',
    keypadTab: 'num',        // num | fn | calc | sym
    keypadOpen: true,
    expr: '',
    ans: 0,
    history: [
      { expr: 'sin(60)', res: '√3/2', dec: '0.8660254038', type: 'exact' },
      { expr: 'integ(x^2, x, 0, 3)', res: '9', dec: '9', type: 'num' },
      { expr: 'e^(i*pi) + 1', res: '0', dec: '0', type: 'exact' }
    ],
    notebook: [
      { id: 1, expr: 'a = 2' },
      { id: 2, expr: 'b = 1.5' },
      { id: 3, expr: 'f(x) = a*sin(b*x)' },
      { id: 4, expr: 'f(pi/3)' },
      { id: 5, expr: 'integ(x^2 * exp(-x), x, 0, 5)' }
    ],
    graphTab: '2d',          // 2d | 3d
    curves: [
      { id: 1, expr: 'sin(x)', color: D.GRAPH_COLORS[0], visible: true },
      { id: 2, expr: '0.25*x^2 - 2', color: D.GRAPH_COLORS[1], visible: true },
      { id: 3, expr: 'r = 2 + cos(3*θ)', color: D.GRAPH_COLORS[2], visible: false }
    ],
    graph3dExpr: 'sin(sqrt(x^2 + y^2))',
    matA: [[2, 1], [1, 3]],
    matB: [[1, 4], [2, 0]],
    vecU: [3, 4, 0],
    vecV: [1, -2, 2],
    statsData: '12, 15, 18, 22, 22, 25, 28, 30, 35, 42',
    statsX: '1, 2, 3, 4, 5, 6, 7',
    statsY: '2.1, 3.9, 6.2, 8.1, 9.8, 12.2, 13.9',
    baseVal: '255',
    baseRadix: 10,
    baseBits: 32,
    baseSigned: true,
    unitCat: 'length',
    unitVal: '1',
    unitFrom: 'm'
  };

  let state = loadState();
  let graph2d = null;
  let miniGraph2d = null;
  let graph3d = null;
  let activeSliderAnim = null;
  let lastEvalCache = { text: '0', numeric: 0 };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return { ...structuredClone(DEFAULT_STATE), ...parsed };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      const copy = { ...state };
      delete copy.ans; // Keep simple
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...copy, ans: typeof state.ans === 'number' ? state.ans : 0 }));
    } catch {}
  }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  // ---------- Global Topbar & Navigation ----------
  function initApp() {
    applyTheme();
    syncTopControls();
    bindNavigation();
    bindCalcView();
    bindGraphView();
    bindSolveView();
    bindMatrixView();
    bindStatsView();
    bindBaseNView();
    bindUnitsView();
    switchView(state.view);
    window.addEventListener('resize', () => {
      if (state.view === 'graph') {
        if (state.graphTab === '2d' && graph2d) graph2d.render();
        if (state.graphTab === '3d' && graph3d) graph3d.render();
      } else if (state.view === 'calc' && miniGraph2d && window.innerWidth >= 860) {
        miniGraph2d.render();
      } else if (state.view === 'stats') {
        renderStatsCharts();
      }
    });
  }

  function applyTheme() {
    document.body.classList.toggle('light', state.theme === 'light');
    if (graph2d) { graph2d.dark = state.theme === 'dark'; graph2d.render(); }
    if (miniGraph2d) { miniGraph2d.dark = state.theme === 'dark'; miniGraph2d.render(); }
    if (graph3d) { graph3d.dark = state.theme === 'dark'; graph3d.render(); }
    const tb = $('#btn-theme');
    if (tb) tb.textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  function syncTopControls() {
    $$('[data-calc-mode]').forEach(b => b.classList.toggle('active', b.dataset.calcMode === state.calcMode));
    const btnAng = $('#btn-angle');
    if (btnAng) btnAng.textContent = state.angleUnit;
    const btnSD = $('#btn-sd');
    if (btnSD) {
      btnSD.textContent = state.exact ? 'S⇔D' : 'DEC';
      btnSD.classList.toggle('active', state.exact);
    }
    const btnFmt = $('#btn-format');
    if (btnFmt) btnFmt.textContent = state.format === 'FIX' ? `FIX${state.fixDigits}` : state.format;
    const btnCplx = $('#btn-complex');
    if (btnCplx) btnCplx.textContent = state.complexMode === 'RECT' ? 'a+bi' : 'r∠θ';

    $('#hybrid-pane')?.classList.toggle('hidden-pane', state.calcMode !== 'hybrid');
    $('#notebook-pane')?.classList.toggle('hidden-pane', state.calcMode !== 'notebook');
    const hp = $('#hybrid-pane'), np = $('#notebook-pane');
    if (hp && np) {
      hp.style.display = state.calcMode === 'hybrid' ? 'flex' : 'none';
      np.style.display = state.calcMode === 'notebook' ? 'flex' : 'none';
    }
  }

  function bindNavigation() {
    $$('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.nav));
    });

    $$('[data-calc-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.calcMode = btn.dataset.calcMode;
        if (state.view !== 'calc') switchView('calc');
        syncTopControls();
        saveState();
        if (state.calcMode === 'notebook') renderNotebook();
        toast(state.calcMode === 'hybrid' ? 'โหมด Hybrid (แป้นกด + จอใหญ่)' : 'โหมด Notebook (Desmos / Math Notes)');
      });
    });

    $('#btn-angle').addEventListener('click', () => {
      const order = ['DEG', 'RAD', 'GRAD'];
      state.angleUnit = order[(order.indexOf(state.angleUnit) + 1) % order.length];
      syncTopControls();
      livePreview();
      if (state.calcMode === 'notebook') renderNotebook();
      saveState();
      toast(`หน่วยมุม: ${state.angleUnit}`);
    });

    $('#btn-sd').addEventListener('click', () => {
      state.exact = !state.exact;
      syncTopControls();
      livePreview();
      if (state.calcMode === 'notebook') renderNotebook();
      saveState();
      toast(state.exact ? 'แสดงผลแบบ Exact (เศษส่วน/√/π)' : 'แสดงผลแบบทศนิยม (Decimal)');
    });

    $('#btn-format').addEventListener('click', () => {
      const order = ['NORM', 'SCI', 'ENG', 'FIX'];
      state.format = order[(order.indexOf(state.format) + 1) % order.length];
      syncTopControls();
      livePreview();
      saveState();
      toast(`รูปแบบตัวเลข: ${state.format}`);
    });

    $('#btn-complex').addEventListener('click', () => {
      state.complexMode = state.complexMode === 'RECT' ? 'POLAR' : 'RECT';
      syncTopControls();
      livePreview();
      saveState();
      toast(`จำนวนเชิงซ้อน: ${state.complexMode === 'RECT' ? 'a+bi' : 'r∠θ'}`);
    });

    $('#btn-theme').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      renderStatsCharts();
      saveState();
    });
  }

  function switchView(view) {
    state.view = view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
    $$('[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === view));
    saveState();
    if (view === 'graph') {
      requestAnimationFrame(() => {
        ensureGraphs();
        syncGraphCurvesToCanvas();
        if (state.graphTab === '2d') graph2d.render();
        else graph3d.render();
      });
    } else if (view === 'calc') {
      requestAnimationFrame(() => {
        ensureMiniGraph();
        if (miniGraph2d && window.innerWidth >= 860) miniGraph2d.render();
      });
    } else if (view === 'stats') {
      requestAnimationFrame(() => {
        computeStats();
      });
    } else if (view === 'basen') {
      renderBaseN();
    } else if (view === 'units') {
      renderUnits();
      renderConstants();
      renderResistor();
    } else if (view === 'matrix') {
      renderMatrixEditors();
      renderVectorCalc();
    }
  }

  // ---------- VIEW 1: CALCULATOR (Hybrid + Notebook) ----------
  const KEYPAD_DEFS = {
    num: [
      { lbl: 'AC', act: 'ac', cls: 'ac' },
      { lbl: '⌫', act: 'del', cls: 'ac' },
      { lbl: '(', ins: '(' },
      { lbl: ')', ins: ')' },
      { lbl: '÷', ins: '/', cls: 'op' },
      { lbl: '7', ins: '7', cls: 'num' },
      { lbl: '8', ins: '8', cls: 'num' },
      { lbl: '9', ins: '9', cls: 'num' },
      { lbl: 'xʸ', ins: '^', sub: 'ยกกำลัง' },
      { lbl: '×', ins: '*', cls: 'op' },
      { lbl: '4', ins: '4', cls: 'num' },
      { lbl: '5', ins: '5', cls: 'num' },
      { lbl: '6', ins: '6', cls: 'num' },
      { lbl: '√', ins: 'sqrt(', sub: 'ราก' },
      { lbl: '−', ins: '-', cls: 'op' },
      { lbl: '1', ins: '1', cls: 'num' },
      { lbl: '2', ins: '2', cls: 'num' },
      { lbl: '3', ins: '3', cls: 'num' },
      { lbl: 'π', ins: 'pi', sub: '3.1415' },
      { lbl: '+', ins: '+', cls: 'op' },
      { lbl: '0', ins: '0', cls: 'num' },
      { lbl: '.', ins: '.', cls: 'num' },
      { lbl: 'Ans', ins: 'Ans', cls: 'sym' },
      { lbl: 'EE', ins: 'e', sub: '×10ⁿ' },
      { lbl: '=', act: 'eq', cls: 'eq' }
    ],
    fn: [
      { lbl: 'sin', ins: 'sin(' }, { lbl: 'cos', ins: 'cos(' }, { lbl: 'tan', ins: 'tan(' }, { lbl: 'x²', ins: '^2' }, { lbl: 'x³', ins: '^3' },
      { lbl: 'asin', ins: 'asin(' }, { lbl: 'acos', ins: 'acos(' }, { lbl: 'atan', ins: 'atan(' }, { lbl: 'ln', ins: 'ln(' }, { lbl: 'log', ins: 'log(' },
      { lbl: 'sinh', ins: 'sinh(' }, { lbl: 'cosh', ins: 'cosh(' }, { lbl: 'tanh', ins: 'tanh(' }, { lbl: 'eˣ', ins: 'exp(' }, { lbl: 'log₂', ins: 'log2(' },
      { lbl: 'n!', ins: '!' }, { lbl: '|x|', ins: 'abs(' }, { lbl: '∛', ins: 'cbrt(' }, { lbl: 'nCr', ins: 'nCr(' }, { lbl: 'nPr', ins: 'nPr(' },
      { lbl: 'gcd', ins: 'gcd(' }, { lbl: 'lcm', ins: 'lcm(' }, { lbl: 'mod', ins: 'mod(' }, { lbl: '⌫', act: 'del', cls: 'ac' }, { lbl: '=', act: 'eq', cls: 'eq' }
    ],
    calc: [
      { lbl: 'd/dx', ins: 'deriv(, x, 1)', sub: 'อนุพันธ์', cls: 'violet' },
      { lbl: '∫', ins: 'integ(, x, 0, 1)', sub: 'ปริพันธ์', cls: 'violet' },
      { lbl: '∑', ins: 'sum(, k, 1, 10)', sub: 'ผลรวม', cls: 'violet' },
      { lbl: '∏', ins: 'prod(, k, 1, 5)', sub: 'ผลคูณ', cls: 'violet' },
      { lbl: 'lim', ins: 'limit(, x, 0)', sub: 'ลิมิต', cls: 'violet' },
      { lbl: 'solve', ins: 'solve( = 0, x, 1)', sub: 'หาราก', cls: 'amber' },
      { lbl: 'i', ins: 'i', sub: '√−1' },
      { lbl: '∠', ins: '∠', sub: 'เชิงขั้ว' },
      { lbl: 'Re', ins: 'Re(' },
      { lbl: 'Im', ins: 'Im(' },
      { lbl: 'conj', ins: 'conj(' },
      { lbl: 'arg', ins: 'arg(' },
      { lbl: 'erf', ins: 'erf(' },
      { lbl: 'Γ', ins: 'gamma(' },
      { lbl: '∥', ins: ' || ', sub: 'ขนาน' },
      { lbl: 'dB', ins: 'dB(' },
      { lbl: 'dBm', ins: 'dBm(' },
      { lbl: ',', ins: ', ' },
      { lbl: 'x', ins: 'x', cls: 'sym' },
      { lbl: '=', act: 'eq', cls: 'eq' }
    ],
    sym: [
      { lbl: 'x', ins: 'x' }, { lbl: 'y', ins: 'y' }, { lbl: 'z', ins: 'z' }, { lbl: 't', ins: 't' }, { lbl: 'k', ins: 'k' },
      { lbl: 'a', ins: 'a' }, { lbl: 'b', ins: 'b' }, { lbl: 'c', ins: 'c' }, { lbl: 'n', ins: 'n' }, { lbl: 'θ', ins: 'θ' },
      { lbl: 'π', ins: 'pi' }, { lbl: 'τ', ins: 'tau' }, { lbl: 'e', ins: 'e' }, { lbl: 'φ', ins: 'phi' }, { lbl: '°', ins: '°' },
      { lbl: 'c₀', ins: 'c_0', sub: 'แสง' }, { lbl: 'g₀', ins: 'g_0', sub: '9.81' }, { lbl: 'h', ins: 'h_P', sub: 'พลังค์' }, { lbl: 'kB', ins: 'k_B', sub: 'โบลต์ซ' }, { lbl: 'NA', ins: 'N_A', sub: 'อาโวกา' },
      { lbl: 'ε₀', ins: 'eps_0' }, { lbl: 'μ₀', ins: 'mu_0' }, { lbl: 'R', ins: 'R_gas' }, { lbl: 'qₑ', ins: 'q_e' }, { lbl: '=', act: 'eq', cls: 'eq' }
    ]
  };

  function getFormatOpts() {
    return { angleUnit: state.angleUnit, format: state.format, fixDigits: state.fixDigits, exact: state.exact, complexMode: state.complexMode };
  }

  function bindCalcView() {
    const input = $('#expr-input');
    input.value = state.expr || '';

    input.addEventListener('input', () => {
      state.expr = input.value;
      livePreview();
      saveState();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitEval();
      }
    });

    $$('[data-kpad-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.keypadTab = btn.dataset.kpadTab;
        renderKeypad();
      });
    });

    $('#btn-toggle-kpad').addEventListener('click', () => {
      state.keypadOpen = !state.keypadOpen;
      $('#keypad-shell').classList.toggle('collapsed', !state.keypadOpen);
      $('#btn-toggle-kpad').textContent = state.keypadOpen ? '▾ ซ่อนแป้น' : '▴ แป้นกด';
    });

    // Quick CAS/Action buttons
    $('#qa-diff').addEventListener('click', runSymbolicDiff);
    $('#qa-simp').addEventListener('click', runSymbolicSimplify);
    $('#qa-roots').addEventListener('click', () => {
      const expr = $('#expr-input').value.trim();
      if (!expr) return toast('ป้อนฟังก์ชันของ x ก่อนครับ');
      try {
        const fn = M.compileRealFn(expr.replace(/^\s*y\s*=\s*/i, ''), 'x', { angleUnit: state.angleUnit });
        const roots = M.findAllRoots(fn, -50, 50, 600);
        const msg = roots.length ? roots.slice(0, 8).map(r => M.formatReal(r)).join(', ') : 'ไม่พบรากในช่วง [-50, 50]';
        showSpecialResult(`รากของ ${expr} = 0`, msg, 'cas');
        pushHistory(`roots(${expr})`, msg, msg, 'cas');
      } catch (e) { showError(e.message); }
    });
    $('#qa-plot').addEventListener('click', () => {
      const expr = $('#expr-input').value.trim();
      if (!expr) return;
      state.curves[0] = { ...state.curves[0], expr, visible: true };
      switchView('graph');
      state.graphTab = '2d';
      syncGraphTabs();
      toast('ส่งสมการไปที่กราฟ 2D แล้ว');
    });
    $('#qa-copy').addEventListener('click', () => {
      if (navigator.clipboard) navigator.clipboard.writeText(lastEvalCache.text || '').catch(() => {});
      toast(`คัดลอก: ${lastEvalCache.text}`);
    });
    $('#qa-clear-hist').addEventListener('click', () => {
      state.history = [];
      renderHistory();
      saveState();
      toast('ล้างประวัติแล้ว');
    });

    // Notebook bindings
    $('#btn-nb-add').addEventListener('click', () => {
      state.notebook.push({ id: Date.now(), expr: '' });
      renderNotebook();
      saveState();
      const inputs = $$('.nb-input');
      inputs[inputs.length - 1]?.focus();
    });
    $('#btn-nb-plot-all').addEventListener('click', () => {
      const { funcs, vars, plotExprs } = evalNotebookContext();
      if (!plotExprs.length) return toast('ไม่พบฟังก์ชัน f(x) หรือ y=... ใน Notebook');
      state.curves = plotExprs.slice(0, 6).map((p, idx) => ({ id: Date.now() + idx, expr: p, color: D.GRAPH_COLORS[idx % D.GRAPH_COLORS.length], visible: true }));
      ensureGraphs();
      graph2d.params = vars;
      graph2d.funcs = funcs;
      switchView('graph');
      state.graphTab = '2d';
      syncGraphTabs();
      toast(`ส่ง ${plotExprs.length} กราฟจาก Notebook`);
    });

    // Mini graph quick expand on iPad
    $('#btn-expand-mini')?.addEventListener('click', () => switchView('graph'));

    renderKeypad();
    renderHistory();
    renderNotebook();
    livePreview();
  }

  function renderKeypad() {
    $$('[data-kpad-tab]').forEach(b => b.classList.toggle('active', b.dataset.kpadTab === state.keypadTab));
    const grid = $('#keypad-grid');
    const defs = KEYPAD_DEFS[state.keypadTab] || KEYPAD_DEFS.num;
    grid.innerHTML = defs.map((k, i) => `
      <button type="button" class="key ${k.cls || ''}" data-ki="${i}">
        <span>${k.lbl}</span>${k.sub ? `<small>${k.sub}</small>` : ''}
      </button>
    `).join('');
    $$('.key', grid).forEach(btn => {
      btn.addEventListener('click', () => {
        const k = defs[Number(btn.dataset.ki)];
        if (k.act === 'ac') {
          state.expr = '';
          $('#expr-input').value = '';
          livePreview();
          saveState();
        } else if (k.act === 'del') {
          deleteAtCursor($('#expr-input'));
          state.expr = $('#expr-input').value;
          livePreview();
          saveState();
        } else if (k.act === 'eq') {
          commitEval();
        } else if (k.ins) {
          insertAtCursor($('#expr-input'), k.ins);
          state.expr = $('#expr-input').value;
          livePreview();
          saveState();
        }
      });
    });
  }

  function insertAtCursor(el, text) {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + text + el.value.slice(end);
    const pos = text.endsWith('()') ? start + text.length - 1 : start + text.length;
    el.setSelectionRange(pos, pos);
    el.focus();
  }

  function deleteAtCursor(el) {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    if (start !== end) {
      el.value = el.value.slice(0, start) + el.value.slice(end);
      el.setSelectionRange(start, start);
    } else if (start > 0) {
      el.value = el.value.slice(0, start - 1) + el.value.slice(start);
      el.setSelectionRange(start - 1, start - 1);
    }
    el.focus();
  }

  function livePreview() {
    const raw = ($('#expr-input')?.value || '').trim();
    const prettyEl = $('#display-pretty');
    const resEl = $('#display-result');
    const altEl = $('#display-alt');
    if (!raw) {
      prettyEl.innerHTML = '<span style="color:var(--text-dim);font-family:var(--font-sans);font-size:13px">พิมพ์สมการหรือแตะปุ่มด้านล่าง (เช่น 2sin(60), integ(x^2,x,0,3), e^(i*pi))</span>';
      resEl.className = 'display-result';
      resEl.textContent = '0';
      altEl.textContent = '';
      lastEvalCache = { text: '0', numeric: 0 };
      return;
    }
    try {
      const nbCtx = evalNotebookContext();
      const ast = M.parse(raw, nbCtx.funcs);
      prettyEl.innerHTML = `<span class="math-pretty">${M.astToPrettyHtml(ast)}</span>`;
      const val = M.evalAST(ast, { angleUnit: state.angleUnit, vars: nbCtx.vars, funcs: nbCtx.funcs, ans: state.ans });
      const fmt = M.formatValue(val, getFormatOpts());
      resEl.className = 'display-result' + (fmt.exactText && state.exact ? ' exact' : '');
      resEl.innerHTML = fmt.html;
      if (fmt.exactText && state.exact && fmt.decimalText !== fmt.text) {
        altEl.textContent = `≈ ${fmt.decimalText}`;
      } else if (fmt.exactText && !state.exact) {
        altEl.textContent = `Exact: ${fmt.exactText}`;
      } else if (!fmt.isReal && fmt.complex) {
        const c = fmt.complex;
        const polar = M.formatValue(c, { ...getFormatOpts(), complexMode: state.complexMode === 'RECT' ? 'POLAR' : 'RECT' });
        altEl.textContent = `⇄ ${polar.text}  |z|=${M.formatReal(c.abs())}`;
      } else {
        altEl.textContent = '';
      }
      lastEvalCache = fmt;
    } catch (e) {
      resEl.className = 'display-result error';
      resEl.textContent = e.message;
      altEl.textContent = '';
    }
  }

  function showSpecialResult(label, htmlText, cls = 'cas') {
    $('#display-pretty').textContent = label;
    const resEl = $('#display-result');
    resEl.className = `display-result ${cls}`;
    resEl.innerHTML = htmlText;
    $('#display-alt').textContent = '';
    lastEvalCache = { text: resEl.textContent };
  }

  function showError(msg) {
    const resEl = $('#display-result');
    resEl.className = 'display-result error';
    resEl.textContent = msg;
  }

  function commitEval() {
    const raw = $('#expr-input').value.trim();
    if (!raw) return;
    try {
      const nbCtx = evalNotebookContext();
      const ast = M.parse(raw, nbCtx.funcs);
      const val = M.evalAST(ast, { angleUnit: state.angleUnit, vars: nbCtx.vars, funcs: nbCtx.funcs, ans: state.ans });
      const fmt = M.formatValue(val, getFormatOpts());
      state.ans = fmt.isReal ? fmt.numeric : val;
      pushHistory(raw, fmt.text, fmt.decimalText || fmt.text, fmt.exactText ? 'exact' : 'num');
      livePreview();
      saveState();
    } catch (e) {
      showError(e.message);
    }
  }

  function runSymbolicDiff() {
    const raw = $('#expr-input').value.trim();
    if (!raw) return toast('ป้อนฟังก์ชันของ x เช่น sin(x^2) ก่อน');
    try {
      const ast = M.parse(raw.replace(/^\s*y\s*=\s*/i, ''));
      const dAst = M.symbolicDiff(ast, 'x');
      const pretty = M.astToPrettyHtml(dAst);
      const str = M.astToString(dAst);
      showSpecialResult(`d/dx (${raw})`, `<span class="math-pretty">${pretty}</span>`, 'cas');
      pushHistory(`d/dx(${raw})`, str, str, 'cas');
      toast('คำนวณอนุพันธ์เชิงสัญลักษณ์แล้ว');
    } catch (e) {
      showError(e.message);
    }
  }

  function runSymbolicSimplify() {
    const raw = $('#expr-input').value.trim();
    if (!raw) return toast('ป้อนนิพจน์ที่ต้องการลดรูป');
    try {
      const ast = M.parse(raw);
      const sAst = M.simplify(ast);
      const pretty = M.astToPrettyHtml(sAst);
      const str = M.astToString(sAst);
      showSpecialResult(`simplify(${raw})`, `<span class="math-pretty">${pretty}</span>`, 'cas');
      pushHistory(`simplify(${raw})`, str, str, 'cas');
    } catch (e) {
      showError(e.message);
    }
  }

  function pushHistory(expr, res, dec, type = 'num') {
    state.history.unshift({ expr, res, dec, type });
    if (state.history.length > 60) state.history.pop();
    renderHistory();
    saveState();
  }

  function renderHistory() {
    const wrap = $('#hybrid-history');
    if (!wrap) return;
    if (!state.history.length) {
      wrap.innerHTML = `<div class="hist-empty">ยังไม่มีประวัติการคำนวณ<br><small>แตะรายการประวัติเพื่อนําสมการกลับมาใช้</small></div>`;
      return;
    }
    wrap.innerHTML = state.history.map((h, i) => `
      <div class="hist-item" data-hi="${i}">
        <div class="hist-expr">
          <span class="mono">${escapeHtml(h.expr)}</span>
          <span class="hist-badge">${h.type === 'cas' ? 'CAS' : h.type === 'exact' ? 'EXACT' : 'NUM'}</span>
        </div>
        <div class="hist-res ${h.type === 'cas' ? 'cas' : ''}">${escapeHtml(h.res)}</div>
      </div>
    `).join('');
    $$('.hist-item', wrap).forEach(el => {
      el.addEventListener('click', () => {
        const h = state.history[Number(el.dataset.hi)];
        if (!h) return;
        $('#expr-input').value = h.expr;
        state.expr = h.expr;
        livePreview();
        saveState();
      });
    });
  }

  // ---------- Notebook Mode (Desmos / Math Notes style) ----------
  function evalNotebookContext() {
    const vars = {};
    const funcs = {};
    const plotExprs = [];
    const results = [];

    for (const cell of state.notebook) {
      const raw = (cell.expr || '').trim();
      if (!raw) { results.push({ empty: true }); continue; }

      // Function definition: f(x) = ... or g(x,y) = ...
      const fnMatch = raw.match(/^\s*([a-zA-Z_]\w*)\s*\(([^)]+)\)\s*=\s*(.+)$/);
      if (fnMatch) {
        try {
          const fname = fnMatch[1];
          const params = fnMatch[2].split(',').map(s => s.trim()).filter(Boolean);
          const body = fnMatch[3];
          const ast = M.parse(body, funcs);
          funcs[fname] = { params, ast, body };
          if (params.length === 1 && params[0] === 'x') plotExprs.push(`${fname}(x) = ${body}`);
          results.push({ type: 'func', text: `นิยาม ${fname}(${params.join(', ')})`, pretty: M.astToPrettyHtml(ast), body });
        } catch (e) {
          results.push({ error: e.message });
        }
        continue;
      }

      // Variable assignment: a = 2.5
      const varMatch = raw.match(/^\s*([a-zA-Z_θωαβγδλμρσ]\w*)\s*=\s*(.+)$/);
      if (varMatch && varMatch[1] !== 'y' && varMatch[1] !== 'r' && varMatch[1] !== 'z') {
        try {
          const vname = varMatch[1];
          const ast = M.parse(varMatch[2], funcs);
          const val = M.evalAST(ast, { angleUnit: state.angleUnit, vars, funcs, ans: state.ans });
          vars[vname] = val;
          const isNumLiteral = val.isReal(1e-10) && Number.isFinite(val.re);
          results.push({
            type: 'var',
            name: vname,
            val: M.formatValue(val, getFormatOpts()),
            slider: isNumLiteral ? val.re : null
          });
        } catch (e) {
          results.push({ error: e.message });
        }
        continue;
      }

      // Regular expression (or y=...)
      try {
        if (/^\s*y\s*=|^\s*r\s*=/.test(raw)) {
          plotExprs.push(raw);
          results.push({ type: 'plot', text: 'พร้อมพล็อตกราฟ' });
        } else {
          const ast = M.parse(raw, funcs);
          const val = M.evalAST(ast, { angleUnit: state.angleUnit, vars, funcs, ans: state.ans });
          const fmt = M.formatValue(val, getFormatOpts());
          results.push({ type: 'val', val: fmt, pretty: M.astToPrettyHtml(ast) });
        }
      } catch (e) {
        results.push({ error: e.message });
      }
    }
    return { vars, funcs, plotExprs, results };
  }

  function renderNotebook() {
    const list = $('#nb-list');
    if (!list) return;
    const { results, vars, funcs } = evalNotebookContext();

    // Update mini graph live on iPad when notebook changes
    if (miniGraph2d && window.innerWidth >= 860) {
      miniGraph2d.params = vars;
      miniGraph2d.funcs = funcs;
      miniGraph2d.angleUnit = state.angleUnit;
    }

    list.innerHTML = state.notebook.map((cell, i) => {
      const r = results[i] || {};
      let resHtml = '';
      if (r.error) {
        resHtml = `<div class="nb-result"><span class="nb-val error">${escapeHtml(r.error)}</span></div>`;
      } else if (r.type === 'val') {
        resHtml = `<div class="nb-result"><span class="math-pretty" style="font-size:13px;color:var(--text-dim)">${r.pretty}</span><span class="nb-val">= ${r.val.html}</span></div>`;
      } else if (r.type === 'var') {
        const sv = r.slider;
        const sMin = sv !== null ? Math.min(-10, Math.floor(sv - 5)) : -10;
        const sMax = sv !== null ? Math.max(10, Math.ceil(sv + 5)) : 10;
        resHtml = `
          <div class="nb-result"><span class="nb-val info">${r.name} = ${r.val.html}</span></div>
          ${sv !== null ? `<div class="nb-slider-row"><span class="mono" style="font-size:11px;color:var(--text-dim)">${sMin}</span><input type="range" min="${sMin}" max="${sMax}" step="0.1" value="${sv}" data-nb-slide="${i}"><span class="mono" style="font-size:11px;color:var(--text-dim)">${sMax}</span></div>` : ''}
        `;
      } else if (r.type === 'func') {
        resHtml = `<div class="nb-result"><span class="math-pretty" style="font-size:13px;color:var(--violet)">${r.pretty}</span><span class="nb-val info">${r.text}</span></div>`;
      } else if (r.type === 'plot') {
        resHtml = `<div class="nb-result"><span class="nb-val info">📈 ${r.text}</span></div>`;
      }

      return `
        <div class="nb-cell" data-nc="${i}">
          <div class="nb-row">
            <span class="nb-index">${i + 1}</span>
            <input class="nb-input" type="text" value="${escapeAttr(cell.expr)}" placeholder="พิมพ์เช่น a=2, f(x)=a*sin(x), หรือ 2+3*4" data-nb-idx="${i}" autocapitalize="off" autocomplete="off" spellcheck="false">
            <button class="btn sm rose" type="button" data-nb-del="${i}" title="ลบ">×</button>
          </div>
          ${resHtml}
        </div>
      `;
    }).join('');

    $$('.nb-input', list).forEach(inp => {
      inp.addEventListener('change', () => {
        state.notebook[Number(inp.dataset.nbIdx)].expr = inp.value;
        saveState();
        renderNotebook();
        livePreview();
        syncMiniGraphFromState();
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const idx = Number(inp.dataset.nbIdx);
          state.notebook[idx].expr = inp.value;
          if (idx === state.notebook.length - 1) state.notebook.push({ id: Date.now(), expr: '' });
          saveState();
          renderNotebook();
          syncMiniGraphFromState();
          $$('.nb-input')[idx + 1]?.focus();
        }
      });
    });

    $$('[data-nb-del]', list).forEach(btn => {
      btn.addEventListener('click', () => {
        state.notebook.splice(Number(btn.dataset.nbDel), 1);
        if (!state.notebook.length) state.notebook.push({ id: Date.now(), expr: '' });
        saveState();
        renderNotebook();
      });
    });

    $$('[data-nb-slide]', list).forEach(slider => {
      slider.addEventListener('input', () => {
        const idx = Number(slider.dataset.nbSlide);
        const cur = state.notebook[idx].expr;
        const m = cur.match(/^\s*([a-zA-Z_]\w*)\s*=/);
        if (m) {
          state.notebook[idx].expr = `${m[1]} = ${parseFloat(slider.value).toFixed(2)}`;
          const resSpan = slider.closest('.nb-cell').querySelector('.nb-val');
          if (resSpan) resSpan.textContent = state.notebook[idx].expr;
          const inp = slider.closest('.nb-cell').querySelector('.nb-input');
          if (inp) inp.value = state.notebook[idx].expr;
          syncMiniGraphFromState();
          // Re-eval subsequent cells lightly
          const ctx = evalNotebookContext();
          state.notebook.forEach((_, j) => {
            if (j === idx) return;
            const c = list.querySelector(`[data-nc="${j}"] .nb-val`);
            if (c && ctx.results[j] && ctx.results[j].val) c.innerHTML = (ctx.results[j].type === 'val' ? '= ' : `${ctx.results[j].name} = `) + ctx.results[j].val.html;
          });
          saveState();
        }
      });
    });
  }

  function ensureMiniGraph() {
    const canvas = $('#mini-graph-canvas');
    if (!canvas) return;
    if (!miniGraph2d) {
      miniGraph2d = new D.Graph2D(canvas, {});
      miniGraph2d.dark = state.theme === 'dark';
    }
    syncMiniGraphFromState();
  }

  function syncMiniGraphFromState() {
    if (!miniGraph2d || window.innerWidth < 860) return;
    const ctx = evalNotebookContext();
    miniGraph2d.params = ctx.vars;
    miniGraph2d.funcs = ctx.funcs;
    miniGraph2d.angleUnit = state.angleUnit;
    miniGraph2d.curves = state.curves;
    miniGraph2d.render();
  }

  // ---------- VIEW 2: GRAPH (2D & 3D) ----------
  function ensureGraphs() {
    if (!graph2d) {
      graph2d = new D.Graph2D($('#graph2d-canvas'), {
        onTrace: (pt) => {
          const badge = $('#trace-badge');
          if (!badge) return;
          if (!pt) { badge.style.display = 'none'; return; }
          badge.style.display = 'block';
          let txt = `${pt.label}: (${M.formatReal(pt.x, { format: 'FIX', fixDigits: 4 })}, ${M.formatReal(pt.y, { format: 'FIX', fixDigits: 4 })})`;
          if (Number.isFinite(pt.slope)) txt += `  |  m=${M.formatReal(pt.slope, { format: 'FIX', fixDigits: 3 })}`;
          badge.textContent = txt;
        }
      });
      graph2d.dark = state.theme === 'dark';
    }
    if (!graph3d) {
      graph3d = new D.Graph3D($('#graph3d-canvas'));
      graph3d.dark = state.theme === 'dark';
      graph3d.expr = state.graph3dExpr;
    }
  }

  function syncGraphCurvesToCanvas() {
    if (!graph2d) return;
    const nb = evalNotebookContext();
    graph2d.params = nb.vars;
    graph2d.funcs = nb.funcs;
    graph2d.angleUnit = state.angleUnit;
    graph2d.curves = state.curves;
  }

  function syncGraphTabs() {
    $$('[data-graph-tab]').forEach(b => b.classList.toggle('active', b.dataset.graphTab === state.graphTab));
    $('#graph2d-wrap').style.display = state.graphTab === '2d' ? 'block' : 'none';
    $('#graph3d-wrap').style.display = state.graphTab === '3d' ? 'block' : 'none';
    $('#graph2d-panel').style.display = state.graphTab === '2d' ? 'flex' : 'none';
    $('#graph3d-panel').style.display = state.graphTab === '3d' ? 'flex' : 'none';
    ensureGraphs();
    if (state.graphTab === '2d') { syncGraphCurvesToCanvas(); graph2d.render(); }
    else { graph3d.expr = state.graph3dExpr; graph3d.render(); }
  }

  function bindGraphView() {
    $$('[data-graph-tab]').forEach(b => {
      b.addEventListener('click', () => {
        state.graphTab = b.dataset.graphTab;
        syncGraphTabs();
        saveState();
      });
    });

    $('#g-zoom-in').addEventListener('click', () => { ensureGraphs(); graph2d.zoomAt(0.72); });
    $('#g-zoom-out').addEventListener('click', () => { ensureGraphs(); graph2d.zoomAt(1.38); });
    $('#g-reset').addEventListener('click', () => { ensureGraphs(); graph2d.resetView(); });
    $('#g-deriv').addEventListener('click', (e) => {
      ensureGraphs();
      graph2d.showDerivative = !graph2d.showDerivative;
      e.currentTarget.classList.toggle('active', graph2d.showDerivative);
      graph2d.render();
    });
    $('#g-polar').addEventListener('click', (e) => {
      ensureGraphs();
      graph2d.polarGrid = !graph2d.polarGrid;
      e.currentTarget.classList.toggle('active', graph2d.polarGrid);
      graph2d.render();
    });
    $('#g-export').addEventListener('click', () => {
      const c = state.graphTab === '2d' ? $('#graph2d-canvas') : $('#graph3d-canvas');
      const a = document.createElement('a');
      a.download = `apex-graph-${state.graphTab}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      toast('บันทึกภาพกราฟ PNG แล้ว');
    });

    $('#btn-add-curve').addEventListener('click', () => {
      state.curves.push({ id: Date.now(), expr: '', color: D.GRAPH_COLORS[state.curves.length % D.GRAPH_COLORS.length], visible: true });
      renderCurveList();
      saveState();
    });

    $('#btn-g-integ').addEventListener('click', () => {
      ensureGraphs();
      const a = parseFloat($('#g-int-a').value);
      const b = parseFloat($('#g-int-b').value);
      const idx = Math.max(0, state.curves.findIndex(c => c.visible && c.expr.trim()));
      if (idx === -1 || !Number.isFinite(a) || !Number.isFinite(b)) return toast('ใส่ขอบเขต a, b และสมการก่อน');
      graph2d.integralRange = { curveIdx: idx, a, b };
      syncGraphCurvesToCanvas();
      graph2d.render();
      try {
        const clean = state.curves[idx].cleanExpr || state.curves[idx].expr;
        const fn = M.compileRealFn(clean, 'x', { angleUnit: state.angleUnit, vars: graph2d.params, funcs: graph2d.funcs });
        const area = M.numericIntegral(fn, a, b);
        $('#g-int-res').textContent = `∫ = ${M.formatReal(area, { format: 'FIX', fixDigits: 6 })}`;
      } catch {
        $('#g-int-res').textContent = 'คำนวณไม่ได้';
      }
    });

    // 3D Controls
    const inp3d = $('#g3d-expr');
    inp3d.value = state.graph3dExpr;
    inp3d.addEventListener('change', () => {
      state.graph3dExpr = inp3d.value;
      ensureGraphs();
      graph3d.expr = state.graph3dExpr;
      graph3d.render();
      saveState();
    });
    $('#g3d-colormap').addEventListener('change', (e) => {
      ensureGraphs(); graph3d.colorMap = e.target.value; graph3d.render();
    });
    $('#g3d-wire').addEventListener('click', (e) => {
      ensureGraphs(); graph3d.wireframe = !graph3d.wireframe;
      e.currentTarget.classList.toggle('active', graph3d.wireframe); graph3d.render();
    });
    $('#g3d-spin').addEventListener('click', (e) => {
      ensureGraphs(); const on = !graph3d._autoRotate;
      graph3d.setAutoRotate(on); e.currentTarget.classList.toggle('active', on);
    });
    $$('[data-g3d-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.graph3dExpr = btn.dataset.g3dPreset;
        inp3d.value = state.graph3dExpr;
        ensureGraphs(); graph3d.expr = state.graph3dExpr; graph3d.render(); saveState();
      });
    });

    renderCurveList();
  }

  function renderCurveList() {
    const list = $('#curve-list');
    list.innerHTML = state.curves.map((c, i) => `
      <div class="curve-row">
        <button class="curve-dot ${c.visible ? '' : 'off'}" style="background:${c.color}" data-c-toggle="${i}" type="button"></button>
        <input class="curve-input" type="text" value="${escapeAttr(c.expr)}" placeholder="y=sin(x), r=2cos(3θ), x^2+y^2=9" data-c-idx="${i}" autocapitalize="off" autocomplete="off" spellcheck="false">
        <button class="btn sm rose" type="button" data-c-del="${i}">×</button>
      </div>
    `).join('');

    $$('[data-c-toggle]', list).forEach(b => b.addEventListener('click', () => {
      const i = Number(b.dataset.cToggle);
      state.curves[i].visible = !state.curves[i].visible;
      renderCurveList(); syncGraphCurvesToCanvas(); graph2d?.render(); saveState();
    }));
    $$('[data-c-idx]', list).forEach(inp => {
      const apply = () => {
        state.curves[Number(inp.dataset.cIdx)].expr = inp.value;
        syncGraphCurvesToCanvas(); graph2d?.render(); saveState();
      };
      inp.addEventListener('input', apply);
    });
    $$('[data-c-del]', list).forEach(b => b.addEventListener('click', () => {
      state.curves.splice(Number(b.dataset.cDel), 1);
      renderCurveList(); syncGraphCurvesToCanvas(); graph2d?.render(); saveState();
    }));
  }

  // ---------- VIEW 3: SOLVERS ----------
  function bindSolveView() {
    $('#btn-solve-poly').addEventListener('click', solvePolyUI);
    $('#poly-deg').addEventListener('change', buildPolyInputs);
    $('#btn-solve-sys').addEventListener('click', solveSysUI);
    $('#sys-n').addEventListener('change', buildSysInputs);
    $('#btn-solve-nl').addEventListener('click', solveNonlinearUI);
    $('#eng-tool').addEventListener('change', renderEngTool);
    buildPolyInputs();
    buildSysInputs();
    renderEngTool();
  }

  function buildPolyInputs() {
    const deg = Number($('#poly-deg').value);
    const defaults = { 2: [1, -3, 2], 3: [1, -6, 11, -6], 4: [1, 0, -5, 0, 4] }[deg];
    const labels = ['x⁴', 'x³', 'x²', 'x', 'c'].slice(5 - (deg + 1));
    $('#poly-inputs').innerHTML = defaults.map((v, i) => `
      <div class="stat-tile"><span class="stat-label">${labels[i]}</span><input class="input mono poly-c" type="number" step="any" value="${v}"></div>
    `).join('');
  }

  function solvePolyUI() {
    const coeffs = $$('.poly-c').map(i => parseFloat(i.value) || 0);
    const roots = M.solvePolynomial(coeffs);
    let extra = '';
    if (coeffs.length === 3 && coeffs[0] !== 0) {
      const [a, b, c] = coeffs;
      const disc = b * b - 4 * a * c;
      const vx = -b / (2 * a), vy = a * vx * vx + b * vx + c;
      extra = `<div class="grid-2" style="margin-top:8px">
        <div class="stat-tile"><span class="stat-label">Δ (Discriminant)</span><span class="stat-val">${M.formatReal(disc)}</span></div>
        <div class="stat-tile"><span class="stat-label">จุดยอด Vertex</span><span class="stat-val">(${M.formatReal(vx)}, ${M.formatReal(vy)})</span></div>
      </div>`;
    }
    $('#poly-out').innerHTML = roots.map((r, i) => {
      const fmt = M.formatValue(r, { ...getFormatOpts(), exact: true });
      return `<div class="unit-all-item"><span>x<sub>${i + 1}</sub></span><strong>${fmt.html}</strong></div>`;
    }).join('') + extra;
  }

  function buildSysInputs() {
    const n = Number($('#sys-n').value);
    let html = `<div style="display:grid;grid-template-columns:repeat(${n + 1}, minmax(48px, 1fr));gap:5px;overflow-x:auto">`;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const def = i === j ? 2 : (j === (i + 1) % n ? 1 : 0);
        html += `<input class="input mono sys-a" data-r="${i}" data-c="${j}" type="number" step="any" value="${def}" style="text-align:center;padding:6px 4px">`;
      }
      html += `<input class="input mono sys-b" data-r="${i}" type="number" step="any" value="${i + 3}" style="text-align:center;padding:6px 4px;border-color:var(--amber)">`;
    }
    html += '</div>';
    $('#sys-inputs').innerHTML = html;
  }

  function solveSysUI() {
    const n = Number($('#sys-n').value);
    const A = Array.from({ length: n }, () => Array(n).fill(0));
    const b = Array(n).fill(0);
    $$('.sys-a').forEach(el => A[Number(el.dataset.r)][Number(el.dataset.c)] = parseFloat(el.value) || 0);
    $$('.sys-b').forEach(el => b[Number(el.dataset.r)] = parseFloat(el.value) || 0);
    const res = M.Matrix.solveLinear(A, b);
    if (res.status === 'none') {
      $('#sys-out').innerHTML = `<div class="stat-tile" style="color:var(--rose)">ระบบสมการไม่มีคำตอบ (Inconsistent)</div>`;
    } else if (res.status === 'infinite') {
      $('#sys-out').innerHTML = `<div class="stat-tile" style="color:var(--amber)">มีคำตอบไม่จำกัด (rank = ${res.rank} &lt; ${n})</div>`;
    } else {
      $('#sys-out').innerHTML = res.solution.map((v, i) => `
        <div class="unit-all-item"><span>x<sub>${i + 1}</sub></span><strong>${M.formatValue(v, { exact: state.exact }).html}</strong></div>
      `).join('');
    }
  }

  function solveNonlinearUI() {
    const expr = $('#nl-expr').value.trim();
    const lo = parseFloat($('#nl-min').value);
    const hi = parseFloat($('#nl-max').value);
    try {
      const clean = expr.includes('=') ? `(${expr.split('=')[0]}) - (${expr.split('=')[1]})` : expr;
      const fn = M.compileRealFn(clean, 'x', { angleUnit: state.angleUnit });
      const roots = M.findAllRoots(fn, lo, hi, 800);
      if (!roots.length) {
        $('#nl-out').innerHTML = `<div class="stat-tile" style="color:var(--amber)">ไม่พบรากในช่วง [${lo}, ${hi}]</div>`;
      } else {
        $('#nl-out').innerHTML = roots.slice(0, 12).map((r, i) => `
          <div class="unit-all-item"><span>ราก #${i + 1}</span><strong>x ≈ ${M.formatReal(r, { format: 'FIX', fixDigits: 6 })}</strong></div>
        `).join('');
      }
    } catch (e) {
      $('#nl-out').innerHTML = `<div class="stat-tile" style="color:var(--rose)">${escapeHtml(e.message)}</div>`;
    }
  }

  const ENG_TOOLS = {
    ohm: {
      name: "กฎของโอห์ม (Ohm's Law)",
      fields: [['V', 'แรงดัน (V)', 12], ['R', 'ความต้านทาน (Ω)', 470]],
      calc: ({ V, R }) => [
        ['กระแส I = V/R', `${M.formatReal(V / R, { format: 'ENG' })} A`],
        ['กำลัง P = V²/R', `${M.formatReal(V * V / R, { format: 'ENG' })} W`]
      ]
    },
    vdiv: {
      name: 'วงจรแบ่งแรงดัน (Voltage Divider)',
      fields: [['Vin', 'Vin (V)', 5], ['R1', 'R1 (Ω)', 1000], ['R2', 'R2 (Ω)', 2200]],
      calc: ({ Vin, R1, R2 }) => [
        ['Vout', `${M.formatReal(Vin * R2 / (R1 + R2), { format: 'FIX', fixDigits: 4 })} V`],
        ['กระแสไหล', `${M.formatReal(Vin / (R1 + R2), { format: 'ENG' })} A`],
        ['R1 ∥ R2', `${M.formatReal((R1 * R2) / (R1 + R2), { format: 'ENG' })} Ω`]
      ]
    },
    rlc: {
      name: 'ความถี่เรโซแนนซ์ RLC',
      fields: [['R', 'R (Ω)', 100], ['L', 'L (mH)', 10], ['C', 'C (µF)', 1]],
      calc: ({ R, L, C }) => {
        const Lh = L * 1e-3, Cf = C * 1e-6;
        const f0 = 1 / (2 * Math.PI * Math.sqrt(Lh * Cf));
        const Q = (1 / R) * Math.sqrt(Lh / Cf);
        return [
          ['ความถี่ f₀', `${M.formatReal(f0, { format: 'FIX', fixDigits: 2 })} Hz`],
          ['ω₀', `${M.formatReal(2 * Math.PI * f0, { format: 'FIX', fixDigits: 2 })} rad/s`],
          ['Quality Factor Q', M.formatReal(Q, { format: 'FIX', fixDigits: 3 })],
          ['Bandwidth Δf', `${M.formatReal(f0 / Q, { format: 'FIX', fixDigits: 2 })} Hz`]
        ];
      }
    },
    proj: {
      name: 'การเคลื่อนที่โพรเจกไทล์',
      fields: [['v0', 'ความเร็วต้น v₀ (m/s)', 25], ['ang', 'มุมยิง (°)', 45], ['g', 'g (m/s²)', 9.80665]],
      calc: ({ v0, ang, g }) => {
        const th = ang * Math.PI / 180;
        const T = (2 * v0 * Math.sin(th)) / g;
        const H = (v0 * Math.sin(th)) ** 2 / (2 * g);
        const R = (v0 * v0 * Math.sin(2 * th)) / g;
        return [
          ['เวลาทั้งหมด T', `${M.formatReal(T, { format: 'FIX', fixDigits: 3 })} s`],
          ['ความสูงสูงสุด H', `${M.formatReal(H, { format: 'FIX', fixDigits: 3 })} m`],
          ['ระยะไกลสุด R', `${M.formatReal(R, { format: 'FIX', fixDigits: 3 })} m`]
        ];
      }
    },
    gas: {
      name: 'แก๊สอุดมคติ PV = nRT (หา P)',
      fields: [['n', 'จำนวนโมล n (mol)', 1], ['T', 'อุณหภูมิ T (K)', 298.15], ['V', 'ปริมาตร V (L)', 22.4]],
      calc: ({ n, T, V }) => {
        const P = (n * 8.314462618 * T) / (V * 1e-3);
        return [
          ['ความดัน P (Pa)', `${M.formatReal(P, { format: 'ENG' })} Pa`],
          ['ความดัน P (atm)', `${M.formatReal(P / 101325, { format: 'FIX', fixDigits: 4 })} atm`]
        ];
      }
    }
  };

  function renderEngTool() {
    const key = $('#eng-tool').value;
    const t = ENG_TOOLS[key];
    const inputsBox = $('#eng-inputs');
    inputsBox.innerHTML = t.fields.map(([k, lbl, val]) => `
      <div class="stat-tile"><span class="stat-label">${lbl}</span><input class="input mono eng-f" data-k="${k}" type="number" step="any" value="${val}"></div>
    `).join('');
    const compute = () => {
      const vals = {};
      $$('.eng-f', inputsBox).forEach(el => vals[el.dataset.k] = parseFloat(el.value) || 0);
      $('#eng-out').innerHTML = t.calc(vals).map(([l, v]) => `
        <div class="stat-tile"><span class="stat-label">${l}</span><span class="stat-val" style="color:var(--accent)">${v}</span></div>
      `).join('');
    };
    $$('.eng-f', inputsBox).forEach(el => el.addEventListener('input', compute));
    compute();
  }

  // ---------- VIEW 4: MATRIX & VECTOR ----------
  function bindMatrixView() {
    $('#matA-size').addEventListener('change', (e) => {
      const n = Number(e.target.value);
      state.matA = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => state.matA[i]?.[j] ?? (i === j ? 1 : 0)));
      renderMatrixEditors(); saveState();
    });
    $('#matB-size').addEventListener('change', (e) => {
      const n = Number(e.target.value);
      state.matB = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => state.matB[i]?.[j] ?? (i === j ? 1 : 0)));
      renderMatrixEditors(); saveState();
    });
    $$('[data-mat-op]').forEach(btn => btn.addEventListener('click', () => runMatrixOp(btn.dataset.matOp)));
    $$('.vec-in').forEach(inp => inp.addEventListener('input', () => {
      state.vecU = [0, 1, 2].map(i => parseFloat($(`#vu-${i}`).value) || 0);
      state.vecV = [0, 1, 2].map(i => parseFloat($(`#vv-${i}`).value) || 0);
      renderVectorCalc(); saveState();
    }));
  }

  function renderMatrixEditors() {
    const draw = (id, mat, targetKey) => {
      const n = mat.length;
      const box = $(id);
      if (!box) return;
      box.style.gridTemplateColumns = `repeat(${n}, 56px)`;
      box.innerHTML = mat.map((r, i) => r.map((v, j) => `<input class="mat-cell" type="number" step="any" value="${v}" data-r="${i}" data-c="${j}">`).join('')).join('');
      $$('.mat-cell', box).forEach(el => el.addEventListener('input', () => {
        state[targetKey][Number(el.dataset.r)][Number(el.dataset.c)] = parseFloat(el.value) || 0;
        saveState();
      }));
    };
    draw('#matA-grid', state.matA, 'matA');
    draw('#matB-grid', state.matB, 'matB');
    $('#matA-size').value = String(state.matA.length);
    $('#matB-size').value = String(state.matB.length);
  }

  function runMatrixOp(op) {
    const out = $('#mat-out');
    try {
      const A = state.matA, B = state.matB;
      if (op === 'add') return showMatRes(out, 'A + B', M.Matrix.add(A, B));
      if (op === 'sub') return showMatRes(out, 'A − B', M.Matrix.sub(A, B));
      if (op === 'mul') return showMatRes(out, 'A × B', M.Matrix.mul(A, B));
      if (op === 'inv') return showMatRes(out, 'A⁻¹', M.Matrix.inv(A));
      if (op === 'trans') return showMatRes(out, 'Aᵀ', M.Matrix.transpose(A));
      if (op === 'rref') {
        const r = M.Matrix.rref(A);
        return showMatRes(out, `RREF(A)  [rank = ${r.rank}]`, r.matrix);
      }
      if (op === 'pow2') return showMatRes(out, 'A²', M.Matrix.pow(A, 2));
      if (op === 'det') {
        const d = M.Matrix.det(A);
        const tr = M.Matrix.trace(A);
        const rk = M.Matrix.rref(A).rank;
        out.innerHTML = `<div class="grid-3">
          <div class="stat-tile"><span class="stat-label">det(A)</span><span class="stat-val" style="color:var(--accent)">${M.formatReal(d)}</span></div>
          <div class="stat-tile"><span class="stat-label">trace(A)</span><span class="stat-val">${M.formatReal(tr)}</span></div>
          <div class="stat-tile"><span class="stat-label">rank(A)</span><span class="stat-val">${rk}</span></div>
        </div>`;
      }
      if (op === 'eig') {
        const ev = M.Matrix.eigenvalues(A);
        out.innerHTML = `<div class="stat-label" style="margin-bottom:6px">Eigenvalues (λ) ของ A</div>` +
          ev.map((c, i) => `<div class="unit-all-item"><span>λ<sub>${i + 1}</sub></span><strong>${M.formatValue(c, { exact: state.exact }).html}</strong></div>`).join('');
      }
    } catch (e) {
      out.innerHTML = `<div style="color:var(--rose);font-size:13px">${escapeHtml(e.message)}</div>`;
    }
  }

  function showMatRes(el, title, mat) {
    const n = mat[0].length;
    el.innerHTML = `<div class="stat-label" style="margin-bottom:6px">${title}</div>
      <div class="mat-grid" style="grid-template-columns:repeat(${n}, minmax(52px, auto))">
      ${mat.map(r => r.map(v => `<div class="mono" style="text-align:center;padding:5px 7px;font-weight:700">${M.formatValue(v, { exact: state.exact, format: 'FIX', fixDigits: 3 }).html}</div>`).join('')).join('')}
      </div>`;
  }

  function renderVectorCalc() {
    [0, 1, 2].forEach(i => {
      if ($(`#vu-${i}`)) $(`#vu-${i}`).value = state.vecU[i];
      if ($(`#vv-${i}`)) $(`#vv-${i}`).value = state.vecV[i];
    });
    const u = state.vecU, v = state.vecV;
    const dot = M.Vector.dot(u, v);
    const cross = M.Vector.cross(u, v);
    const ang = M.Vector.angle(u, v, state.angleUnit);
    const mu = M.Vector.norm(u), mv = M.Vector.norm(v);
    const proj = M.Vector.proj(u, v);
    $('#vec-out').innerHTML = `
      <div class="grid-2">
        <div class="stat-tile"><span class="stat-label">Dot Product u · v</span><span class="stat-val" style="color:var(--accent)">${dot}</span></div>
        <div class="stat-tile"><span class="stat-label">มุมระหว่างเวกเตอร์</span><span class="stat-val">${M.formatReal(ang, { format: 'FIX', fixDigits: 2 })} ${state.angleUnit === 'DEG' ? '°' : state.angleUnit}</span></div>
        <div class="stat-tile"><span class="stat-label">|u| / |v|</span><span class="stat-val">${M.formatReal(mu, { format: 'FIX', fixDigits: 3 })} / ${M.formatReal(mv, { format: 'FIX', fixDigits: 3 })}</span></div>
        <div class="stat-tile"><span class="stat-label">Cross u × v</span><span class="stat-val">(${cross.join(', ')})</span></div>
      </div>
      <div class="stat-tile" style="margin-top:8px"><span class="stat-label">Projection proj<sub>v</sub>(u)</span><span class="stat-val">(${proj.map(x => M.formatReal(x, { format: 'FIX', fixDigits: 3 })).join(', ')})</span></div>
    `;
    // Live 2D projection SVG
    const svg = $('#vec-svg');
    if (svg) {
      const maxC = Math.max(4, Math.abs(u[0]), Math.abs(u[1]), Math.abs(v[0]), Math.abs(v[1])) * 1.25;
      const toX = (x) => 110 + (x / maxC) * 90;
      const toY = (y) => 95 - (y / maxC) * 80;
      svg.innerHTML = `
        <line x1="15" y1="95" x2="205" y2="95" stroke="rgba(148,163,184,0.28)" stroke-width="1"/>
        <line x1="110" y1="10" x2="110" y2="180" stroke="rgba(148,163,184,0.28)" stroke-width="1"/>
        <line x1="110" y1="95" x2="${toX(u[0])}" y2="${toY(u[1])}" stroke="#22D3EE" stroke-width="3" stroke-linecap="round"/>
        <circle cx="${toX(u[0])}" cy="${toY(u[1])}" r="4.5" fill="#22D3EE"/>
        <text x="${toX(u[0]) + 6}" y="${toY(u[1]) - 4}" fill="#22D3EE" font-size="12" font-weight="700">u</text>
        <line x1="110" y1="95" x2="${toX(v[0])}" y2="${toY(v[1])}" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
        <circle cx="${toX(v[0])}" cy="${toY(v[1])}" r="4.5" fill="#F59E0B"/>
        <text x="${toX(v[0]) + 6}" y="${toY(v[1]) + 12}" fill="#F59E0B" font-size="12" font-weight="700">v</text>
      `;
    }
  }

  // ---------- VIEW 5: STATS & PROBABILITY ----------
  let lastStatsObj = null, lastRegObj = null, lastRegPts = null;

  function bindStatsView() {
    $('#stats-data').value = state.statsData;
    $('#stats-x').value = state.statsX;
    $('#stats-y').value = state.statsY;
    $('#btn-stats-calc').addEventListener('click', computeStats);
    $('#reg-type').addEventListener('change', computeStats);
    $('#dist-type').addEventListener('change', renderDistUI);
    renderDistUI();
  }

  function parseNumList(str) {
    return String(str || '').split(/[,\s;]+/).map(Number).filter(Number.isFinite);
  }

  function computeStats() {
    state.statsData = $('#stats-data').value;
    state.statsX = $('#stats-x').value;
    state.statsY = $('#stats-y').value;
    saveState();

    const arr = parseNumList(state.statsData);
    const s = M.Stats.oneVar(arr);
    lastStatsObj = s;
    if (s) {
      $('#stats-out').innerHTML = `
        <div class="stat-tile"><span class="stat-label">จำนวน (n)</span><span class="stat-val">${s.n}</span></div>
        <div class="stat-tile"><span class="stat-label">ค่าเฉลี่ย (x̄)</span><span class="stat-val" style="color:var(--accent)">${M.formatReal(s.mean, { format: 'FIX', fixDigits: 4 })}</span></div>
        <div class="stat-tile"><span class="stat-label">มัธยฐาน (Median)</span><span class="stat-val">${M.formatReal(s.median)}</span></div>
        <div class="stat-tile"><span class="stat-label">S.D. ตัวอย่าง (s)</span><span class="stat-val">${M.formatReal(s.sampStd, { format: 'FIX', fixDigits: 4 })}</span></div>
        <div class="stat-tile"><span class="stat-label">S.D. ประชากร (σ)</span><span class="stat-val">${M.formatReal(s.popStd, { format: 'FIX', fixDigits: 4 })}</span></div>
        <div class="stat-tile"><span class="stat-label">IQR (Q3−Q1)</span><span class="stat-val">${M.formatReal(s.iqr)}</span></div>
        <div class="stat-tile"><span class="stat-label">Min / Max</span><span class="stat-val">${s.min} / ${s.max}</span></div>
        <div class="stat-tile"><span class="stat-label">∑x</span><span class="stat-val">${M.formatReal(s.sum)}</span></div>
      `;
    }

    const xs = parseNumList(state.statsX), ys = parseNumList(state.statsY);
    const rType = $('#reg-type').value;
    const regFn = { linear: M.Stats.linearReg, quad: M.Stats.quadReg, exp: M.Stats.expReg, pow: M.Stats.powReg, log: M.Stats.logReg }[rType];
    const reg = regFn(xs, ys);
    lastRegObj = reg;
    lastRegPts = { xs, ys };
    if (reg) {
      $('#reg-out').innerHTML = `
        <div class="unit-all-item"><span>สมการ</span><strong>${reg.eq}</strong></div>
        <div class="grid-2" style="margin-top:6px">
          <div class="stat-tile"><span class="stat-label">R² (Coefficient)</span><span class="stat-val" style="color:var(--emerald)">${M.formatReal(reg.r2, { format: 'FIX', fixDigits: 5 })}</span></div>
          <div class="stat-tile"><span class="stat-label">r (Correlation)</span><span class="stat-val">${reg.r !== undefined ? M.formatReal(reg.r, { format: 'FIX', fixDigits: 5 }) : '—'}</span></div>
        </div>
      `;
    } else {
      $('#reg-out').innerHTML = `<div style="color:var(--rose);font-size:13px">ข้อมูลไม่พอสำหรับการถดถอยประเภทนี้</div>`;
    }
    renderStatsCharts();
  }

  function renderStatsCharts() {
    const dark = state.theme === 'dark';
    // Histogram
    const hc = $('#hist-canvas');
    if (hc && lastStatsObj) {
      const r = hc.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(120, Math.floor(r.width)), h = Math.max(120, Math.floor(r.height));
      hc.width = w * dpr; hc.height = h * dpr;
      const ctx = hc.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.fillStyle = dark ? '#111827' : '#F8FAFC';
      ctx.fillRect(0, 0, w, h);

      const data = lastStatsObj.sorted;
      const bins = Math.max(4, Math.min(10, Math.ceil(Math.sqrt(data.length))));
      const min = data[0], max = data[data.length - 1];
      const span = Math.max(1e-6, max - min);
      const counts = Array(bins).fill(0);
      for (const x of data) counts[Math.min(bins - 1, Math.floor(((x - min) / span) * bins))]++;
      const maxC = Math.max(...counts, 1);
      const pad = 22;
      const bw = (w - pad * 2) / bins;
      for (let i = 0; i < bins; i++) {
        const bh = (counts[i] / maxC) * (h - pad * 2);
        ctx.fillStyle = '#22D3EE';
        ctx.fillRect(pad + i * bw + 2, h - pad - bh, Math.max(2, bw - 4), bh);
        ctx.fillStyle = dark ? '#94A3B8' : '#475569';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(counts[i]), pad + i * bw + bw / 2, h - pad - bh - 4);
      }
      ctx.fillStyle = dark ? '#94A3B8' : '#475569';
      ctx.textAlign = 'left'; ctx.fillText(M.formatReal(min), pad, h - 6);
      ctx.textAlign = 'right'; ctx.fillText(M.formatReal(max), w - pad, h - 6);
    }

    // Scatter + Regression Line
    const sc = $('#scatter-canvas');
    if (sc && lastRegPts && lastRegPts.xs.length) {
      const r = sc.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(120, Math.floor(r.width)), h = Math.max(120, Math.floor(r.height));
      sc.width = w * dpr; sc.height = h * dpr;
      const ctx = sc.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.fillStyle = dark ? '#111827' : '#F8FAFC';
      ctx.fillRect(0, 0, w, h);

      const { xs, ys } = lastRegPts;
      const n = Math.min(xs.length, ys.length);
      const xMin = Math.min(...xs), xMax = Math.max(...xs);
      const yMin = Math.min(...ys), yMax = Math.max(...ys);
      const pad = 22;
      const sx = (x) => pad + ((x - xMin) / Math.max(1e-6, xMax - xMin)) * (w - pad * 2);
      const sy = (y) => h - pad - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * (h - pad * 2);

      if (lastRegObj) {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const x = xMin + (xMax - xMin) * (i / 80);
          const y = lastRegObj.predict(x);
          if (i === 0) ctx.moveTo(sx(x), sy(y));
          else ctx.lineTo(sx(x), sy(y));
        }
        ctx.stroke();
      }
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.arc(sx(xs[i]), sy(ys[i]), 5, 0, Math.PI * 2);
        ctx.fillStyle = '#22D3EE';
        ctx.fill();
      }
    }
  }

  function renderDistUI() {
    const type = $('#dist-type').value;
    const fields = {
      normal: [['x', 'x', 1.96], ['mu', 'μ', 0], ['sigma', 'σ', 1]],
      binom: [['k', 'k', 3], ['n', 'n', 10], ['p', 'p', 0.5]],
      poisson: [['k', 'k', 4], ['lam', 'λ', 3]],
      t: [['t', 't', 2.1], ['df', 'df', 10]],
      chi2: [['x', 'x', 5.99], ['df', 'df', 2]]
    }[type];
    $('#dist-inputs').innerHTML = fields.map(([k, l, v]) => `
      <div class="stat-tile"><span class="stat-label">${l}</span><input class="input mono dist-f" data-k="${k}" type="number" step="any" value="${v}"></div>
    `).join('');
    const calc = () => {
      const p = {};
      $$('.dist-f').forEach(el => p[el.dataset.k] = parseFloat(el.value) || 0);
      let rows = [];
      if (type === 'normal') {
        rows = [
          ['PDF f(x)', M.formatReal(M.Stats.normalPdf(p.x, p.mu, p.sigma), { format: 'FIX', fixDigits: 6 })],
          ['CDF P(X ≤ x)', M.formatReal(M.Stats.normalCdf(p.x, p.mu, p.sigma), { format: 'FIX', fixDigits: 6 })],
          ['P(X > x)', M.formatReal(1 - M.Stats.normalCdf(p.x, p.mu, p.sigma), { format: 'FIX', fixDigits: 6 })]
        ];
      } else if (type === 'binom') {
        rows = [
          ['PMF P(X = k)', M.formatReal(M.Stats.binomPmf(p.k, p.n, p.p), { format: 'FIX', fixDigits: 6 })],
          ['CDF P(X ≤ k)', M.formatReal(M.Stats.binomCdf(p.k, p.n, p.p), { format: 'FIX', fixDigits: 6 })]
        ];
      } else if (type === 'poisson') {
        rows = [
          ['PMF P(X = k)', M.formatReal(M.Stats.poissonPmf(p.k, p.lam), { format: 'FIX', fixDigits: 6 })],
          ['CDF P(X ≤ k)', M.formatReal(M.Stats.poissonCdf(p.k, p.lam), { format: 'FIX', fixDigits: 6 })]
        ];
      } else if (type === 't') {
        rows = [
          ['PDF', M.formatReal(M.Stats.tPdf(p.t, p.df), { format: 'FIX', fixDigits: 6 })],
          ['CDF P(T ≤ t)', M.formatReal(M.Stats.tCdf(p.t, p.df), { format: 'FIX', fixDigits: 6 })]
        ];
      } else {
        rows = [
          ['PDF', M.formatReal(M.Stats.chi2Pdf(p.x, p.df), { format: 'FIX', fixDigits: 6 })],
          ['CDF P(χ² ≤ x)', M.formatReal(M.Stats.chi2Cdf(p.x, p.df), { format: 'FIX', fixDigits: 6 })]
        ];
      }
      $('#dist-out').innerHTML = rows.map(([l, v]) => `<div class="stat-tile"><span class="stat-label">${l}</span><span class="stat-val" style="color:var(--violet)">${v}</span></div>`).join('');
    };
    $$('.dist-f').forEach(el => el.addEventListener('input', calc));
    calc();
  }

  // ---------- VIEW 6: BASE-N & BITWISE ----------
  function parseBaseBigInt(str, radix) {
    const clean = String(str || '0').trim().replace(/[\s_]/g, '').toLowerCase();
    if (!clean || clean === '-') return 0n;
    const neg = clean.startsWith('-');
    const body = neg ? clean.slice(1) : clean;
    const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^[0-9]+$/, 16: /^[0-9a-f]+$/ }[radix];
    if (!valid.test(body)) return 0n;
    const prefix = { 2: '0b', 8: '0o', 10: '', 16: '0x' }[radix];
    const v = BigInt(prefix + body);
    return neg ? -v : v;
  }

  function maskBigInt(v, bits, signed) {
    const mask = (1n << BigInt(bits)) - 1n;
    const u = v & mask;
    if (signed && (u & (1n << BigInt(bits - 1)))) {
      return u - (1n << BigInt(bits));
    }
    return u;
  }

  function bindBaseNView() {
    $('#base-input').addEventListener('input', (e) => {
      state.baseVal = e.target.value;
      renderBaseN(); saveState();
    });
    $('#base-bits').addEventListener('change', (e) => {
      state.baseBits = Number(e.target.value);
      renderBaseN(); saveState();
    });
    $('#base-signed').addEventListener('click', () => {
      state.baseSigned = !state.baseSigned;
      renderBaseN(); saveState();
    });
    $$('[data-base-radix]').forEach(row => row.addEventListener('click', () => {
      const oldV = parseBaseBigInt(state.baseVal, state.baseRadix);
      state.baseRadix = Number(row.dataset.baseRadix);
      const u = maskBigInt(oldV, state.baseBits, state.baseSigned);
      const mask = (1n << BigInt(state.baseBits)) - 1n;
      state.baseVal = state.baseRadix === 10 ? u.toString(10) : (u & mask).toString(state.baseRadix).toUpperCase();
      $('#base-input').value = state.baseVal;
      renderBaseN(); saveState();
    }));
    $$('[data-bit-op]').forEach(btn => btn.addEventListener('click', () => {
      const op = btn.dataset.bitOp;
      const a = maskBigInt(parseBaseBigInt(state.baseVal, state.baseRadix), state.baseBits, false);
      const b = maskBigInt(parseBaseBigInt($('#bit-b').value, state.baseRadix), state.baseBits, false);
      const mask = (1n << BigInt(state.baseBits)) - 1n;
      let res = 0n;
      if (op === 'AND') res = a & b;
      if (op === 'OR') res = a | b;
      if (op === 'XOR') res = a ^ b;
      if (op === 'NOT') res = (~a) & mask;
      if (op === 'SHL') res = (a << 1n) & mask;
      if (op === 'SHR') res = a >> 1n;
      if (op === 'ROL') res = ((a << 1n) | (a >> BigInt(state.baseBits - 1))) & mask;
      if (op === 'ROR') res = ((a >> 1n) | (a << BigInt(state.baseBits - 1))) & mask;
      const signedRes = maskBigInt(res, state.baseBits, state.baseSigned);
      state.baseVal = state.baseRadix === 10 ? signedRes.toString(10) : res.toString(state.baseRadix).toUpperCase();
      $('#base-input').value = state.baseVal;
      renderBaseN(); saveState();
    }));
    $('#ieee-in').addEventListener('input', renderIEEE);
    renderIEEE();
  }

  function renderBaseN() {
    $('#base-input').value = state.baseVal;
    $('#base-bits').value = String(state.baseBits);
    $('#base-signed').textContent = state.baseSigned ? 'Signed (2\'s Comp)' : 'Unsigned';
    const raw = parseBaseBigInt(state.baseVal, state.baseRadix);
    const mask = (1n << BigInt(state.baseBits)) - 1n;
    const u = raw & mask;
    const s = maskBigInt(raw, state.baseBits, state.baseSigned);

    $$('[data-base-radix]').forEach(el => el.classList.toggle('active', Number(el.dataset.baseRadix) === state.baseRadix));
    $('#bv-hex').textContent = u.toString(16).toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
    $('#bv-dec').textContent = s.toString(10);
    $('#bv-oct').textContent = u.toString(8);
    $('#bv-bin').textContent = u.toString(2).padStart(Math.min(state.baseBits, 32), '0').replace(/(.{4})(?=.)/g, '$1 ');

    // Interactive clickable bit grid (show 32 LSBs for thumb comfort)
    const showBits = Math.min(32, state.baseBits);
    const grid = $('#bit-grid');
    let html = '';
    for (let b = showBits - 1; b >= 0; b--) {
      const on = (u & (1n << BigInt(b))) !== 0n;
      html += `<button type="button" class="bit-btn ${on ? 'on' : ''}" data-bit="${b}">${on ? 1 : 0}<span>${b}</span></button>`;
    }
    grid.innerHTML = html;
    $$('.bit-btn', grid).forEach(btn => btn.addEventListener('click', () => {
      const bit = BigInt(btn.dataset.bit);
      const nextU = u ^ (1n << bit);
      const nextS = maskBigInt(nextU, state.baseBits, state.baseSigned);
      state.baseVal = state.baseRadix === 10 ? nextS.toString(10) : nextU.toString(state.baseRadix).toUpperCase();
      $('#base-input').value = state.baseVal;
      renderBaseN(); saveState();
    }));
  }

  function renderIEEE() {
    const f = parseFloat($('#ieee-in').value);
    const buf = new ArrayBuffer(4);
    const dv = new DataView(buf);
    dv.setFloat32(0, Number.isFinite(f) ? f : 0, false);
    const bits = dv.getUint32(0, false).toString(2).padStart(32, '0');
    const hex = dv.getUint32(0, false).toString(16).toUpperCase().padStart(8, '0');
    $('#ieee-out').innerHTML = `
      <span class="ieee-s">S: ${bits[0]}</span>
      <span class="ieee-e">Exp: ${bits.slice(1, 9)} (${parseInt(bits.slice(1, 9), 2) - 127})</span>
      <span class="ieee-m">Mantissa: ${bits.slice(9)}</span>
      <span class="mono" style="width:100%;color:var(--text-muted);font-size:11.5px;margin-top:4px">Hex: 0x${hex}</span>
    `;
  }

  // ---------- VIEW 7: UNITS, CONSTANTS & RESISTOR ----------
  function bindUnitsView() {
    $('#unit-cat').innerHTML = D.UNIT_CATEGORIES.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
    $('#unit-cat').value = state.unitCat;
    $('#unit-val').value = state.unitVal;
    $('#unit-cat').addEventListener('change', (e) => {
      state.unitCat = e.target.value;
      const cat = D.UNIT_CATEGORIES.find(c => c.id === state.unitCat);
      state.unitFrom = cat.units[0][0];
      renderUnits(); saveState();
    });
    $('#unit-val').addEventListener('input', (e) => { state.unitVal = e.target.value; renderUnitsList(); saveState(); });
    $('#unit-from').addEventListener('change', (e) => { state.unitFrom = e.target.value; renderUnitsList(); saveState(); });
    $('#const-search').addEventListener('input', renderConstants);

    // Resistor selects
    const optsDigit = D.RESISTOR_COLORS.filter(c => c.digit !== null).map((c, i) => `<option value="${i}">${c.name} (${c.digit})</option>`).join('');
    const optsMult = D.RESISTOR_COLORS.map((c, i) => `<option value="${i}">${c.name} (×${M.formatReal(c.mult)})</option>`).join('');
    const optsTol = D.RESISTOR_COLORS.filter(c => c.tol !== null).map((c) => `<option value="${c.name}">${c.name} (±${c.tol}%)</option>`).join('');
    $('#res-b1').innerHTML = optsDigit; $('#res-b1').value = '1'; // Brown
    $('#res-b2').innerHTML = optsDigit; $('#res-b2').value = '0'; // Black
    $('#res-m').innerHTML = optsMult; $('#res-m').value = '2';   // Red (1kΩ)
    $('#res-t').innerHTML = optsTol; $('#res-t').value = 'ทอง';
    ['#res-b1', '#res-b2', '#res-m', '#res-t'].forEach(id => $(id).addEventListener('change', renderResistor));

    // SI Prefix table
    $('#si-prefixes').innerHTML = D.SI_PREFIXES.map(([s, n, p]) => `
      <div class="stat-tile" style="padding:6px 8px"><span class="stat-label">${n}</span><span class="stat-val" style="font-size:13px">${s} · ${p}</span></div>
    `).join('');
  }

  function renderUnits() {
    const cat = D.UNIT_CATEGORIES.find(c => c.id === state.unitCat) || D.UNIT_CATEGORIES[0];
    $('#unit-from').innerHTML = cat.units.map(([id, lbl]) => `<option value="${id}">${lbl}</option>`).join('');
    if (cat.units.some(u => u[0] === state.unitFrom)) $('#unit-from').value = state.unitFrom;
    else state.unitFrom = cat.units[0][0];
    renderUnitsList();
  }

  function renderUnitsList() {
    const cat = D.UNIT_CATEGORIES.find(c => c.id === state.unitCat) || D.UNIT_CATEGORIES[0];
    const v = parseFloat(state.unitVal);
    if (!Number.isFinite(v)) { $('#unit-all').innerHTML = ''; return; }
    let baseVal;
    if (cat.custom) baseVal = cat.toBase(v, state.unitFrom);
    else {
      const fromUnit = cat.units.find(u => u[0] === state.unitFrom);
      baseVal = v * fromUnit[2];
    }
    $('#unit-all').innerHTML = cat.units.map(([id, lbl, factor]) => {
      const res = cat.custom ? cat.fromBase(baseVal, id) : baseVal / factor;
      return `<div class="unit-all-item"><span>${lbl}</span><strong>${M.formatReal(res)}</strong></div>`;
    }).join('');
  }

  function renderConstants() {
    const q = ($('#const-search').value || '').toLowerCase();
    const list = D.CODATA_CONSTANTS.filter(c => !q || c.name.toLowerCase().includes(q) || c.sym.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q));
    $('#const-list').innerHTML = list.map((c, i) => `
      <div class="const-row">
        <div class="const-sym">${c.sym}</div>
        <div class="const-info">
          <div class="const-name">${c.name}</div>
          <div class="const-val">${c.val} ${c.unit}</div>
        </div>
        <button class="btn sm primary" type="button" data-ins-const="${escapeAttr(c.alias)}">แทรก</button>
      </div>
    `).join('');
    $$('[data-ins-const]').forEach(btn => btn.addEventListener('click', () => {
      const alias = btn.dataset.insConst;
      state.expr = (state.expr || '') + alias;
      $('#expr-input').value = state.expr;
      switchView('calc');
      livePreview();
      toast(`แทรกค่าคงที่ ${alias} แล้ว`);
    }));
  }

  function renderResistor() {
    const b1 = D.RESISTOR_COLORS[Number($('#res-b1').value)];
    const b2 = D.RESISTOR_COLORS[Number($('#res-b2').value)];
    const m = D.RESISTOR_COLORS[Number($('#res-m').value)];
    const t = D.RESISTOR_COLORS.find(c => c.name === $('#res-t').value) || D.RESISTOR_COLORS[10];
    const ohms = (b1.digit * 10 + b2.digit) * m.mult;
    let disp = `${M.formatReal(ohms)} Ω`;
    if (ohms >= 1e6) disp = `${M.formatReal(ohms / 1e6)} MΩ`;
    else if (ohms >= 1e3) disp = `${M.formatReal(ohms / 1e3)} kΩ`;
    $('#res-out').textContent = `${disp}  ±${t.tol}%`;
    $('#res-svg').innerHTML = `
      <svg width="260" height="68" viewBox="0 0 260 68">
        <line x1="8" y1="34" x2="252" y2="34" stroke="#94a3b8" stroke-width="6" stroke-linecap="round"/>
        <rect x="46" y="10" width="168" height="48" rx="18" fill="#d6b48a" stroke="#a67c52" stroke-width="2"/>
        <rect x="74" y="10" width="14" height="48" fill="${b1.hex}"/>
        <rect x="102" y="10" width="14" height="48" fill="${b2.hex}"/>
        <rect x="130" y="10" width="14" height="48" fill="${m.hex}"/>
        <rect x="174" y="10" width="14" height="48" fill="${t.hex}"/>
      </svg>
    `;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
  else initApp();
})();
