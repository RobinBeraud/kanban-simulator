import Sortable from 'sortablejs';
import { Controls } from './Controls.js';
import { DiagramCFD } from './DiagramCFD.js';
import { DiagramLittles } from './DiagramLittles.js';
import { DiagramCOD } from './DiagramCOD.js';
import { DiagramScatterplot } from './DiagramScatterplot.js';
import { qs, qsa } from './dom.js';

const TEAM_COLORS = [
  '#3b82f6', '#d97706', '#06b6d4', '#6366f1',
  '#ec4899', '#10b981', '#f59e0b', '#22d3ee', '#0891b2',
];

export class GUI {
  constructor(simulation, configuration) {
    this.simulation = simulation;
    this.configuration = configuration;
    this.fps = 4;
    this.lastUpdated = Date.now();
    this.animate = true;
    this.rendered = false;
    this.taskDetails = null;
    this.wasRunningWhenSettingsOpened = false;

    this.controls = new Controls(simulation, this);
    this.cfdDiagram = new DiagramCFD(simulation);
    this.littlesDiagram = new DiagramLittles(simulation);
    this.codDiagram = new DiagramCOD(simulation);
    this.scatterplotDiagram = new DiagramScatterplot(simulation);
  }

  init() {
    if (!this.rendered) {
      this._renderBoard();
      this.cfdDiagram.renderCheckboxes();
      this._renderHeadcountConfigInputs();
      this._renderTaskStrategies();
      this._renderBoardConfig();
      this._initDiagrams();   // charts created once on their canvas
      this._initTabs();       // event listeners registered once
      this._initModal();      // modal listeners registered once
      this.rendered = true;
    }
    this.bind();
    this._registerConfigListeners();
    this.update(true);
    this._initialiseBacklogStrategies();
  }

  // ─── Board header + columns ────────────────────────────────────────────────

  _renderBoard() {
    const row1 = qs('.board tr:nth-child(1)');
    const row2 = qs('.board tr:nth-child(2)');
    const row3 = qs('.board tr:nth-child(3)');
    if (!row1) return;
    row1.innerHTML = '';
    row2.innerHTML = '';
    row3.innerHTML = '';

    const columns = this.simulation.board.columns;
    const firstRow = [];
    const secondRow = [];

    for (const col of columns) {
      if (col.parent) {
        if (!firstRow.includes(col.parent)) firstRow.push(col.parent);
        secondRow.push(col);
      } else {
        firstRow.push(col);
      }
    }

    for (const col of firstRow) {
      const th = document.createElement('th');
      if (col.children?.length > 0) {
        th.colSpan = col.children.length;
      } else {
        th.rowSpan = 2;
      }
      th.dataset.col = col.name;
      th.appendChild(document.createTextNode(col.boardLabel));
      const countSpan = document.createElement('span');
      countSpan.className = 'col-count';
      th.appendChild(countSpan);
      if (!col.ignoreLimit) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.dataset.model = `columns.limits.${col.name}`;
        th.append(' ', inp);
      }
      row1.appendChild(th);
    }

    for (const col of secondRow) {
      const th = document.createElement('th');
      th.dataset.col = col.name;
      th.appendChild(document.createTextNode(col.boardLabel));
      const countSpan = document.createElement('span');
      countSpan.className = 'col-count';
      th.appendChild(countSpan);
      if (!col.ignoreLimit) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.dataset.model = `columns.limits.${col.name}`;
        th.append(' ', inp);
      }
      row2.appendChild(th);
    }

    for (const col of columns) {
      const td = document.createElement('td');
      td.className = col.name;
      td.dataset.col = col.name;
      row3.appendChild(td);
    }
  }

  // ─── Team headcount inputs ─────────────────────────────────────────────────

  _renderHeadcountConfigInputs() {
    const container = qs('.who-works-where');
    if (!container) return;

    const columns = this.simulation.board.columns.filter((c) => !c.isQueue());
    const team = this.configuration.get('team');

    const header = document.createElement('tr');
    header.innerHTML = '<th></th><th>Name</th><th>Headcount</th>';
    for (const col of columns) {
      const th = document.createElement('th');
      th.textContent = col.label;
      header.appendChild(th);
    }
    header.innerHTML += '<th></th>';
    container.appendChild(header);

    for (let i = 0; i < team.length; i++) {
      container.appendChild(this._makeTeamRow(team[i], columns, i));
    }

    qs('.team-member-add')?.addEventListener('click', () => {
      const emptyMember = { name: '', count: 1, productivity: {} };
      for (const col of columns) emptyMember.productivity[col.name] = 50;
      container.appendChild(this._makeTeamRow(emptyMember, columns, container.querySelectorAll('tr').length - 1));
      this._recolorTeamIcons();
    });
  }

  _makeTeamRow(member, activeColumns, idx) {
    const tr = document.createElement('tr');
    const color = TEAM_COLORS[idx % TEAM_COLORS.length];
    tr.innerHTML = `
      <td><i class="bi bi-person-fill person" style="color:${color}"></i></td>
      <td><input type="text" value="${member.name}"></td>
      <td><input type="text" value="${member.count}"></td>
      ${activeColumns.map((c) => `<td><input type="text" value="${member.productivity[c.name] ?? 0}"></td>`).join('')}
      <td><i class="bi bi-x team-member-remove" role="button"></i></td>
    `;
    tr.querySelector('.team-member-remove').addEventListener('click', () => {
      tr.remove();
      this._recolorTeamIcons();
    });
    return tr;
  }

  _recolorTeamIcons() {
    qsa('.who-works-where .person').forEach((icon, i) => {
      icon.style.color = TEAM_COLORS[i % TEAM_COLORS.length];
    });
  }

  // ─── Task size strategies ──────────────────────────────────────────────────

  _renderTaskStrategies() {
    const container = qs('.task-size-strategies');
    if (!container) return;
    for (const col of this.simulation.board.columns) {
      if (col.isQueue()) continue;
      const frag = document.createDocumentFragment();

      const mkRow = (forOption, label, modelKey) => {
        const tr = document.createElement('tr');
        tr.dataset.forOption = forOption;
        tr.innerHTML = `<td>${label}</td><td colspan="2"><input type="text" data-model="${modelKey}"> hours</td>`;
        return tr;
      };

      frag.appendChild(mkRow('constant', col.label, `tasks.sizeStrategy.configs.constant.${col.name}`));
      const trNormMean = document.createElement('tr');
      trNormMean.dataset.forOption = 'normal';
      trNormMean.innerHTML = `<td>${col.label} mean:</td><td colspan="2"><input type="text" data-model="tasks.sizeStrategy.configs.normal.${col.name}"> hours</td>`;
      frag.appendChild(trNormMean);
      const trNormVar = document.createElement('tr');
      trNormVar.dataset.forOption = 'normal';
      trNormVar.innerHTML = `<td>${col.label} variation:</td><td colspan="2"><input type="text" data-model="tasks.sizeStrategy.configs.normal.${col.name}-variation"></td>`;
      frag.appendChild(trNormVar);
      frag.appendChild(mkRow('tshirt', col.label, `tasks.sizeStrategy.configs.tshirt.${col.name}`));
      container.appendChild(frag);
    }
  }

  // ─── Board config (sortable + save) ───────────────────────────────────────

  _renderBoardConfig() {
    const tbody = qs('.board-config tbody');
    if (!tbody) return;

    Sortable.create(tbody, { animation: 150, handle: '.drag-handle', draggable: '.sortit' });

    const columns = this.simulation.board.columns;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      const isFixed = i === 0 || i === columns.length - 1;
      tbody.appendChild(this._makeBoardConfigRow(col, isFixed));
    }

    qs('.board-config-add-column')?.addEventListener('click', () => {
      const lastRow = tbody.querySelector('tr:last-child');
      const newRow = this._makeBoardConfigRow(null, false);
      tbody.insertBefore(newRow, lastRow);
    });

    qs('.board-config-save')?.addEventListener('click', () => this._saveBoardConfig());
  }

  _makeBoardConfigRow(col, isFixed) {
    const tr = document.createElement('tr');
    if (!isFixed) tr.className = 'sortit';
    tr.innerHTML = `
      <td>${isFixed ? '' : '<i class="bi bi-list drag-handle"></i>'}</td>
      <td>${isFixed ? '' : `<input data-type="group" type="text" placeholder="Group name" value="${col?.parent?.boardLabel ?? ''}">`}</td>
      <td><input data-type="label" type="text" placeholder="Column name" value="${col?.boardLabel ?? ''}"></td>
      <td><input data-type="cfdLabel" type="text" placeholder="Long name" value="${col?.label ?? ''}"></td>
      <td>${isFixed ? '' : `<input data-type="queue" type="checkbox"${col?.isQueue() ? ' checked' : ''}>`}</td>
      <td>${isFixed ? '' : '<i class="bi bi-x board-column-remove" role="button"></i>'}</td>
    `;
    tr.querySelector('.board-column-remove')?.addEventListener('click', () => tr.remove());
    return tr;
  }

  _saveBoardConfig() {
    const newConfig = [];
    const groups = [];
    let groupIndex = 0;

    const rows = Array.from(qsa('.board-config tr:not([style*="display: none"])')).filter((r, i) => i > 0);
    for (const row of rows) {
      const column = {};
      newConfig.push(column);
      for (const input of row.querySelectorAll('input')) {
        const type = input.dataset.type;
        const value = input.type === 'checkbox' ? input.checked : input.value;
        if (type === 'group' && value !== '') {
          if (!groups.length || groups[groups.length - 1].label !== value) {
            groups.push({ label: value, children: [], name: `colgrp${groupIndex++}` });
          }
          groups[groups.length - 1].children.push(column);
        }
        column[type] = value;
      }
      if (!column.cfdLabel) column.cfdLabel = (column.group ? column.group + ' ' : '') + column.label;
      delete column.group;
    }

    const last = newConfig[newConfig.length - 1];
    last.ignoreLimit = true;
    last.queue = true;
    newConfig[0].queue = true;
    newConfig.forEach((c, i) => { c.name = `col${i}`; });

    for (const group of groups) {
      const childNames = group.children.map((c) => c.name);
      group.children = childNames;
      newConfig.push(group);
    }

    this.configuration.pauseListeners();
    this.configuration.set('columns.definitions', newConfig);
    this.configuration.set('columns.limits', {});

    const updated = [];
    for (const group of groups) {
      this.configuration.set(`columns.limits.${group.name}`, 3);
      updated.push(group.name);
      for (const childName of group.children) {
        this.configuration.set(`columns.limits.${childName}`, null);
        updated.push(childName);
      }
    }
    for (let i = 1; i < newConfig.length; i++) {
      const col = newConfig[i];
      if (!updated.includes(col.name)) {
        this.configuration.set(`columns.limits.${col.name}`, 3);
      }
    }

    const activities = this.configuration.getActiveStates();
    const team = this.configuration.get('team');
    team.forEach((member) => {
      Object.keys(member.productivity).forEach((k) => {
        if (!activities.includes(k)) delete member.productivity[k];
      });
      activities.forEach((a) => {
        if (member.productivity[a] === undefined) member.productivity[a] = 50;
      });
    });

    const clearCols = (obj) => Object.keys(obj).filter((k) => k.startsWith('col')).forEach((k) => delete obj[k]);
    const constant = this.configuration.get('tasks.sizeStrategy.configs.constant');
    const normal = this.configuration.get('tasks.sizeStrategy.configs.normal');
    const tshirt = this.configuration.get('tasks.sizeStrategy.configs.tshirt');
    clearCols(constant); clearCols(normal); clearCols(tshirt);

    let activeCount = 0;
    for (let i = 1; i < newConfig.length; i++) {
      const col = newConfig[i];
      if (col.queue === false) {
        activeCount++;
        constant[col.name] = 2;
        normal[col.name] = 2;
        normal[`${col.name}-variation`] = 1;
      }
    }
    for (let i = 1; i < newConfig.length && activeCount > 0; i++) {
      const col = newConfig[i];
      if (!col.queue) tshirt[col.name] = 100 / activeCount;
    }

    this.updateURL();
    window.location.reload();
  }

  // ─── Tabs + modal events ───────────────────────────────────────────────────

  _initDiagrams() {
    this.cfdDiagram.init();
    this.littlesDiagram.init();
    this.codDiagram.init();
    this.scatterplotDiagram.init();
  }

  _initTabs() {
    // Bottom menu tabs — dispatch 'tab-visible' to the active panel
    qsa('[data-bs-toggle="tab"]').forEach((btn) => {
      btn.addEventListener('shown.bs.tab', (e) => {
        const targetId = e.target.dataset.bsTarget;
        qs(targetId)?.dispatchEvent(new CustomEvent('tab-visible'));
      });
    });

    // Settings team tab: update team when tab is hidden
    const teamTabBtn = qs('[data-bs-target="#tab-team"]');
    teamTabBtn?.addEventListener('hide.bs.tab', () => this.updateTeam());
  }

  _initModal() {
    const modal = qs('.simulation-settings-modal');
    if (!modal) return;
    modal.addEventListener('show.bs.modal', () => this._settingsOpened());
    modal.addEventListener('hide.bs.modal', () => this._settingsClosed());
  }

  _settingsOpened() {
    this.wasRunningWhenSettingsOpened = false;
    if (this.simulation.isRunning()) {
      this.wasRunningWhenSettingsOpened = true;
      this.pause();
    }
  }

  _settingsClosed() {
    this.updateTeam();
    if (this.wasRunningWhenSettingsOpened) this.play();
  }

  // ─── Playback ─────────────────────────────────────────────────────────────

  stop() {
    this.simulation.stop();
    this.cfdDiagram.redraw();
    this.littlesDiagram.redraw();
    this.codDiagram.redraw();
    this.scatterplotDiagram.redraw();
    this.update(true);
  }

  pause() {
    this.simulation.pause();
    this.update(true);
  }

  play() {
    this.simulation.play();
  }

  // ─── Update loop ──────────────────────────────────────────────────────────

  update(force = false) {
    const now = Date.now();
    if (!force && now - this.lastUpdated < 1000 / this.fps) return;
    this.lastUpdated = now;
    this._updateTime();
    this._updateStats();
    this._updateBoard();
    this.cfdDiagram.update();
    this.littlesDiagram.update();
    this.codDiagram.update();
    this.scatterplotDiagram.update();
    this._updateTaskDetails(this.taskDetails);
  }

  _updateTime() {
    const pad = (n) => (n < 10 ? '0' + n : n);
    const t = this.simulation.time;
    const dayEl = qs('.day');
    const hourEl = qs('.hour');
    if (dayEl) dayEl.textContent = pad(Math.floor(t / (8 * 60)) + 1);
    if (hourEl) hourEl.textContent = `${pad(Math.floor(t / 60) % 8 + 9)}:${pad(t % 60)}`;
  }

  _updateStats() {
    const s = this.simulation.stats;
    const fmt = (v) => (v ? v.toFixed(1) : '-');
    const wipAvg = s.wip.getAvg();
    const ltAvg = s.leadTime.getAvg();
    const set = (sel, val) => { const el = qs(sel); if (el) el.textContent = val; };
    set('.stats-wip', fmt(wipAvg));
    set('.stats-throughput', fmt(s.throughput.getAvg()));
    set('.stats-lead-time', fmt(ltAvg));
    set('.stats-wip-lead-time', wipAvg && ltAvg ? (wipAvg / ltAvg).toFixed(1) : '-');
    set('.stats-utilisation', fmt(s.capacityUtilisation.getAvg()));
  }

  _updateBoard() {
    const board = this.simulation.board;
    // Track which task IDs are currently rendered to avoid duplication
    const renderedIds = new Set();
    const allCols = Array.from(qsa('.tasks td')).reverse();

    for (const colEl of allCols) {
      Array.from(colEl.children).forEach((taskEl) => {
        const task = taskEl._taskRef;
        if (!task) { taskEl.remove(); return; }

        // Update progress bar, people indicators, aging/blocked color and badges
        if (task.column) {
          const pct = (100 * task.size[task.column.name] / task.originalSize[task.column.name]).toFixed(1);
          const pb = taskEl.querySelector('.progress-bar');
          if (pb) pb.style.width = pct + '%';
          const ts = taskEl.querySelector('.task-status');
          if (ts) ts.innerHTML = this._statusHtml(task.peopleAssigned);
          taskEl.style.borderLeftColor = this._getAgeColor(task);
          taskEl.classList.toggle('task-blocked', !!task.blocked);
          // Sync blocked badge
          const nameEl = taskEl.querySelector('.task-name');
          if (nameEl) {
            const existing = nameEl.querySelector('.blocked-badge');
            if (task.blocked && !existing) {
              const b = document.createElement('span');
              b.className = 'blocked-badge';
              b.textContent = '🚫 BLOQUÉ';
              nameEl.prepend(b);
            } else if (!task.blocked && existing) {
              existing.remove();
            }
          }
        }

        if (!board.tasks[task.id]) {
          // Task completed / removed — discard DOM element
          taskEl.remove();
        } else if (task.column && task.column.name !== colEl.className) {
          // Task moved to another column — re-attach to the right cell
          taskEl.remove();
          const newEl = this._createTaskEl(task);
          document.querySelector(`.tasks td.${task.column.name}`)?.appendChild(newEl);
          renderedIds.add(task.id);
        } else {
          renderedIds.add(task.id);
        }
      });
    }

    // Add tasks that are in the simulation but have no DOM element yet
    for (const task of Object.values(board.tasks)) {
      if (!renderedIds.has(task.id)) {
        document.querySelector(`.tasks td.${task.column.name}`)?.appendChild(this._createTaskEl(task));
      }
    }

    // ── WIP counts + exceeded alerts ───────────────────────────────────────
    const cols = this.simulation.board.columns;
    for (const col of cols) {
      const count = col.tasks.length;
      const limit = col.limit();
      const exceeded = !col.ignoreLimit && limit !== Number.POSITIVE_INFINITY && count > limit;

      // Leaf column header (row-2 if under a group, row-1 rowspan-2 if standalone)
      const th = document.querySelector(`.board th[data-col="${col.name}"]`);
      if (th) {
        const countEl = th.querySelector('.col-count');
        if (countEl) countEl.textContent = count > 0 ? ` ${count}` : '';
        th.classList.toggle('wip-exceeded', exceeded);
      }
      // Task cell background
      const td = document.querySelector(`.tasks td[data-col="${col.name}"]`);
      if (td) td.classList.toggle('wip-exceeded', exceeded);
    }

    // Group headers: aggregate count + alert
    const parentCols = new Set(cols.filter((c) => c.parent).map((c) => c.parent));
    for (const grp of parentCols) {
      const total  = grp.children.reduce((s, c) => s + c.tasks.length, 0);
      const limit  = grp.limit();
      const exceeded = limit !== Number.POSITIVE_INFINITY && total > limit;
      const th = document.querySelector(`.board th[data-col="${grp.name}"]`);
      if (th) {
        const countEl = th.querySelector('.col-count');
        if (countEl) countEl.textContent = total > 0 ? ` ${total}` : '';
        th.classList.toggle('wip-exceeded', exceeded);
      }
    }
  }

  _createTaskEl(task) {
    const div = document.createElement('div');
    const expClass     = task.expedite ? ' task-expedite' : '';
    const blockedClass = task.blocked  ? ' task-blocked'  : '';
    div.className = `task ${task.id}${this.animate ? ' task-animation' : ''}${expClass}${blockedClass}`;
    div.style.borderLeftColor = this._getAgeColor(task);
    const badge = task.expedite ? '<span class="expedite-badge">⚡ URGENT</span>'
                : task.blocked  ? '<span class="blocked-badge">🚫 BLOQUÉ</span>'
                : '';
    div.innerHTML = `
      <div class="task-name">${badge}${task.label}</div>
      <div class="task-footer">
        <div class="task-status">${this._statusHtml(task.peopleAssigned)}</div>
        <div class="progress"><div class="progress-bar" style="width:100%"></div></div>
      </div>
    `;
    div._taskRef = task;
    div.addEventListener('mouseover', (e) => this._taskMouseover(e, div));
    div.addEventListener('mouseleave', () => this._taskMouseleave());
    return div;
  }

  /** Aging color for task's left border — based on time spent in current column */
  _getAgeColor(task) {
    if (task.blocked)  return '#7c3aed';  // bloquée  = violet
    if (task.expedite) return '#ff1744';  // urgente  = rouge néon, pas d'aging
    if (!task.column || task.arrivalTime[task.column.name] === undefined) {
      return TEAM_COLORS[0]; // default blue
    }
    const age = this.simulation.time - task.arrivalTime[task.column.name];
    const day = 8 * 60; // 480 min = 1 working day
    if (age >= 3 * day) return '#ef4444'; // red   — 3+ days
    if (age >= 2 * day) return '#f97316'; // orange — 2–3 days
    if (age >= day)     return '#f59e0b'; // amber  — 1–2 days
    return TEAM_COLORS[0];               // blue   — < 1 day
  }

  _statusHtml(peopleAssigned) {
    if (!peopleAssigned.length) return '<i class="bi bi-hourglass waiting"></i>';
    return peopleAssigned
      .map((p) => `<i class="bi bi-person-fill person" style="color:${TEAM_COLORS[p.typeIndex % TEAM_COLORS.length]}"></i>`)
      .join('');
  }

  // ─── Task tooltip ──────────────────────────────────────────────────────────

  _taskMouseover(e, taskEl) {
    const task = taskEl._taskRef;
    this.taskDetails = task;
    const tooltip = qs('.task-details');
    if (!tooltip) return;
    const rect = taskEl.getBoundingClientRect();
    const parentRect = taskEl.offsetParent?.getBoundingClientRect() ?? { top: 0, left: 0 };
    tooltip.style.position = 'absolute';
    tooltip.style.top = (rect.top - parentRect.top) + 'px';
    tooltip.style.left = (rect.left - parentRect.left) + 'px';
    tooltip.style.minWidth = taskEl.offsetWidth + 'px';
    tooltip.style.display = 'block';
    this._updateTaskDetails(task);
  }

  _taskMouseleave() {
    this.taskDetails = null;
    const tooltip = qs('.task-details');
    if (tooltip) tooltip.style.display = 'none';
  }

  _updateTaskDetails(task) {
    if (!task) return;
    const tooltip = qs('.task-details');
    if (!tooltip) return;
    const taskEl = qs(`.${task.id}`);
    if (!taskEl) { tooltip.style.display = 'none'; this.taskDetails = null; return; }

    const nameEl = tooltip.querySelector('[data-task-detail=name]');
    const sinceEl = tooltip.querySelector('[data-task-detail=since]');
    if (nameEl) nameEl.textContent = task.label;
    if (sinceEl) {
      const t = task.created;
      sinceEl.textContent = `D: ${Math.floor(t / 60 / 8) + 1}, t: ${Math.floor(t / 60 % 8 + 9)}:${(t % 60 < 10 ? '0' : '') + (t % 60)}`;
    }

    const workEl = tooltip.querySelector('.task-details-work');
    if (workEl) {
      workEl.innerHTML = '';
      this.configuration.getActiveStates().forEach((activity) => {
        const p = document.createElement('p');
        p.textContent = `${this.simulation.board.getColumnByName(activity).label}: ${Math.max(0, task.size[activity]).toFixed(0)}/${task.originalSize[activity].toFixed(0)}`;
        workEl.appendChild(p);
      });
    }

    const peopleEl = tooltip.querySelector('.task-details-people');
    if (peopleEl) {
      peopleEl.innerHTML = task.peopleAssigned.length ? '<p>People assigned:</p>' : '';
      task.peopleAssigned.forEach((person) => {
        const p = document.createElement('p');
        const pct = person.tasksWorkingOn.length > 1 ? ` (${(100 / person.tasksWorkingOn.length).toFixed(0)}%)` : '';
        p.innerHTML = `<i class="bi bi-person-fill" style="color:${TEAM_COLORS[person.typeIndex]}"></i> ${person.name}${pct}`;
        peopleEl.appendChild(p);
      });
    }
  }

  // ─── data-model binding ────────────────────────────────────────────────────

  bind() {
    const inputs = Array.from(qsa('[data-model]')).filter((el) => !el._binded);
    for (const input of inputs) {
      const key = input.dataset.model;
      if (input.type === 'checkbox') {
        input.checked = !!this.configuration.get(key);
      } else {
        const val = this.configuration.get(key);
        input.value = val !== null && val !== undefined ? val : '';
      }
      input.addEventListener('change', (e) => {
        let newValue = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        if (typeof newValue === 'string' && !isNaN(parseFloat(newValue))) {
          newValue = parseFloat(newValue);
        }
        this.configuration.set(e.target.dataset.model, newValue);
        this.updateURL();
      });
      input._binded = true;
    }
  }

  // ─── Team config ───────────────────────────────────────────────────────────

  updateTeam() {
    const newTeamConfig = this._getTeamFromInputs();
    this.configuration.set('team', newTeamConfig);
    this.updateURL();
  }

  _getTeamFromInputs() {
    const activities = this.configuration.getActiveStates();
    const result = [];
    qsa('.who-works-where tr:not(:first-child)').forEach((tr) => {
      const member = { productivity: {} };
      tr.querySelectorAll('input').forEach((input, i) => {
        if (i === 0) member.name = input.value;
        else if (i === 1) member.count = parseInt(input.value) || 0;
        else member.productivity[activities[i - 2]] = parseInt(input.value) || 0;
      });
      result.push(member);
    });
    return result;
  }

  // ─── Config listeners ──────────────────────────────────────────────────────

  _registerConfigListeners() {
    this.configuration.afterChange('stats.noOfDaysForMovingAverage', () => {
      this.littlesDiagram.redraw();
      this._updateStats();
    });
    this.configuration.onChange('tasks.arrivalStrategy.current', (v) => this._arrivalStrategyChanged(v));
    this.configuration.onChange('tasks.sizeStrategy.current', (v) => this._sizeStrategyChanged(v));
  }

  _arrivalStrategyChanged(val) {
    qsa('.backlog-settings-temporal [data-for-option]').forEach((el) => {
      el.style.display = el.dataset.forOption === val ? '' : 'none';
    });
  }

  _sizeStrategyChanged(val) {
    qsa('.backlog-settings-task-size [data-for-option]').forEach((el) => {
      el.style.display = el.dataset.forOption === val ? '' : 'none';
    });
  }

  _initialiseBacklogStrategies() {
    this._arrivalStrategyChanged(this.configuration.get('tasks.arrivalStrategy.current'));
    this._sizeStrategyChanged(this.configuration.get('tasks.sizeStrategy.current'));
  }

  // ─── Scenario loading ──────────────────────────────────────────────────────

  loadScenario(scenarioConfig, scenarioName) {
    // 1. Pause simulation
    this.simulation.pause();

    // 2. Replace all top-level config keys with scenario values
    this.configuration.pauseListeners();
    this.configuration.cache = {};
    for (const [key, val] of Object.entries(scenarioConfig)) {
      this.configuration.data[key] = val;
    }
    this.configuration.activateListeners();

    // 3. Refresh already-bound data-model inputs with new config values
    qsa('[data-model]').forEach((input) => {
      const val = this.configuration.get(input.dataset.model);
      if (input.type === 'checkbox') input.checked = !!val;
      else input.value = val !== null && val !== undefined ? val : '';
    });

    // 4. Rebuild team headcount UI (team composition may differ)
    this._renderHeadcountConfigInputs();

    // 5. Show/hide relevant strategy rows
    this._arrivalStrategyChanged(this.configuration.get('tasks.arrivalStrategy.current'));
    this._sizeStrategyChanged(this.configuration.get('tasks.sizeStrategy.current'));

    // 6. Reset simulation (rebuilds board + team from new config, calls gui.init())
    this.stop();

    // 7. Toast feedback
    this._showScenarioToast(`✅ Scénario chargé : ${scenarioName}`);
  }

  _showScenarioToast(message) {
    const existing = document.querySelector('.scenario-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'scenario-toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    // Trigger reflow then animate in
    requestAnimationFrame(() => toast.classList.add('scenario-toast--visible'));
    setTimeout(() => {
      toast.classList.remove('scenario-toast--visible');
      setTimeout(() => toast.remove(), 400);
    }, 2800);
  }

  // ─── URL ───────────────────────────────────────────────────────────────────

  updateURL() {
    let url = '' + window.location;
    url = url.replace(/simulation-config=[a-zA-Z=0-9+/]*/, '');
    if (!url.includes('#')) url += '#';
    url += 'simulation-config=' + btoa(JSON.stringify(this.configuration.data));
    history.replaceState(null, '', url);
  }
}
