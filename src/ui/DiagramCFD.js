import { Chart } from 'chart.js/auto';
import { qs, qsa } from './dom.js';

const CFD_COLORS_BG     = ['rgba(192,192,192,0.6)', 'rgba(102,205,170,0.6)', 'rgba(135,206,250,0.6)', 'rgba(255,182,193,0.6)', 'rgba(211,211,211,0.6)', 'rgba(240,128,128,0.6)', 'rgba(173,216,230,0.6)', 'rgba(222,184,135,0.6)', 'rgba(250,235,215,0.6)'];
const CFD_COLORS_BORDER = ['#c0c0c0', '#66cdaa', '#87cefa', '#ffb6c1', '#d3d3d3', '#f08080', '#add8e6', '#deb887', '#faebd7'];

export class DiagramCFD {
  constructor(simulation) {
    this.simulation = simulation;
    this.chart = null;
    this.lastUpdatedDay = -1;
    this._model = []; // [{name, columnsToSum, groupIndex}]
  }

  init() {
    const canvas = qs('.chart-canvas-cfd');
    if (!canvas) return;

    this.chart = new Chart(canvas, {
      type: 'line',
      data: { datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            ticks: { callback: (val) => Math.floor(val) + 1 },
            title: { display: true, text: 'Day' },
          },
          y: { stacked: true, min: 0 },
        },
        plugins: {
          legend: { position: 'top', align: 'start' },
          tooltip: {
            callbacks: {
              title: (items) => `Day: ${Math.floor(items[0].parsed.x) + 1}`,
              label: (item) => `${item.dataset.label}: ${item.parsed.y}`,
            },
          },
        },
      },
    });

    // Listen for tab-visible event
    const tabPanel = qs('.simulation-cfd-tab');
    if (tabPanel) {
      tabPanel.addEventListener('tab-visible', () => {
        this.updateConfiguration();
        this.update();
      });
    }
  }

  renderCheckboxes() {
    const container = qs('.simulation-cfd-settings-checkboxes');
    if (!container) return;
    container.innerHTML = '';

    let previousParent = null;
    this.simulation.board.columns.forEach((column, i) => {
      const div = document.createElement('div');
      div.style.padding = '2px 0';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.style.marginRight = '5px';

      if (column.index === 0) {
        cb.disabled = true;
        cb.checked = true;
      } else if (!column.parent || column.parent !== previousParent) {
        previousParent = column.parent;
        cb.checked = true;
      } else {
        cb.checked = false;
      }

      cb.addEventListener('change', () => this.updateConfiguration());
      div.appendChild(cb);
      div.appendChild(document.createTextNode(column.label));
      div.addEventListener('click', (e) => {
        const checkbox = div.querySelector('input[type=checkbox]');
        if (!checkbox || e.target === checkbox) return;
        checkbox.checked = !checkbox.checked;
        this.updateConfiguration();
      });
      container.appendChild(div);
    });

    this.updateConfiguration();
  }

  updateConfiguration() {
    if (!this.chart) return;
    const checkboxes = qsa(".simulation-cfd-settings-checkboxes input[type='checkbox']");
    const groups = [];
    let group = [];

    for (let i = 0; i < checkboxes.length; i++) {
      if (checkboxes[i].checked) {
        group = [];
        groups.push(group);
      }
      group.push({ el: checkboxes[i].parentElement, column: this.simulation.board.columns[i] });
    }

    // Color the checkbox labels
    groups.forEach((grp, gi) => {
      grp.forEach(item => {
        item.el.style.backgroundColor = CFD_COLORS_BG[gi] || 'transparent';
      });
    });

    // Build model (reversed for stacking order)
    this._model = [];
    for (let i = 0; i < groups.length; i++) {
      const columnsToSum = groups[i].map(item => item.column);
      const activeColumns = columnsToSum.filter(c => !c.isQueue());
      let name = columnsToSum[0].label;
      if (activeColumns.length === 1) name = activeColumns[0].label;
      if (activeColumns.length > 1)  name = activeColumns.map(c => c.label).join(' ');
      this._model.push({ name: name.trim(), columnsToSum, groupIndex: i });
    }

    // Rebuild datasets (reversed for correct CFD visual stacking)
    this.chart.data.datasets = [...this._model].reverse().map((m, ri) => {
      const gi = this._model.length - 1 - ri;
      return {
        label: m.name,
        data: [],
        fill: true,
        backgroundColor: CFD_COLORS_BG[gi] || 'rgba(200,200,200,0.4)',
        borderColor: CFD_COLORS_BORDER[gi] || '#aaa',
        tension: 0,
        parsing: false,
      };
    });

    this.lastUpdatedDay = -1;
    this.update();
  }

  update() {
    if (!this.chart) return;
    const tabPanel = qs('.simulation-cfd-tab');
    if (tabPanel && !tabPanel.classList.contains('active')) return;

    const time = this.simulation.time;
    const stats = this.simulation.stats;
    const currentDay = Math.floor(time / (60 * 8));
    if (currentDay <= this.lastUpdatedDay) return;
    this.lastUpdatedDay = currentDay;

    const reversedModel = [...this._model].reverse();
    reversedModel.forEach((m, ri) => {
      const dataset = this.chart.data.datasets[ri];
      const startIdx = dataset.data.length;
      const refData = stats.cfdData[m.columnsToSum[0].name];
      for (let j = startIdx; j < refData.length; j++) {
        let sum = 0;
        m.columnsToSum.forEach(col => {
          const colData = stats.cfdData[col.name];
          if (colData[j]) sum += colData[j].y;
        });
        dataset.data.push({ x: refData[j].x, y: sum });
      }
    });

    this.chart.update('none');
  }

  redraw() {
    this.lastUpdatedDay = -1;
    this.updateConfiguration();
    this.update();
  }
}
