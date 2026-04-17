import { Chart } from 'chart.js/auto';
import { qs } from './dom.js';

const COLORS = ['#ec4899', '#10b981', '#f59e0b', '#3b82f6'];

export class DiagramCOD {
  constructor(simulation) {
    this.simulation = simulation;
    this.chart = null;
    this.lastUpdatedDay = 0;
  }

  init() {
    const canvas = qs('.chart-canvas-cod');
    if (!canvas) return;

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [
          { label: 'Cost Of Delay/d',  data: [], yAxisID: 'y',  borderColor: COLORS[0], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'Value Delivered/d', data: [], yAxisID: 'y',  borderColor: COLORS[1], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'Value Dropped/d',  data: [], yAxisID: 'y',  borderColor: COLORS[2], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'WIP',              data: [], yAxisID: 'y2', borderColor: COLORS[3], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            ticks: {
              callback: (val) => (val % 8 === 0 ? `D:${val / 8 + 1}` : ''),
            },
            title: { display: true, text: 'Day' },
          },
          y: {
            position: 'left',
            min: 0,
            title: { display: true, text: 'Value' },
          },
          y2: {
            position: 'right',
            min: 0,
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'WIP' },
          },
        },
        plugins: {
          legend: { position: 'top', align: 'start' },
          tooltip: {
            callbacks: {
              title: (items) => `Day: ${Math.floor(items[0].parsed.x / 8) + 1}`,
              label: (item) => {
                if (isNaN(item.parsed.y)) return null;
                return `${item.dataset.label}: ${item.parsed.y.toFixed(1)}`;
              },
            },
          },
        },
      },
    });

    const tabPanel = qs('.simulation-cod-tab');
    if (tabPanel) {
      tabPanel.addEventListener('tab-visible', () => this.update());
    }
  }

  update() {
    if (!this.chart) return;
    const tabPanel = qs('.simulation-cod-tab');
    if (tabPanel && !tabPanel.classList.contains('active')) return;

    const time = this.simulation.time;
    const stats = this.simulation.stats;
    const currentDay = Math.floor(time / (60 * 8));
    if (currentDay <= this.lastUpdatedDay) return;
    this.lastUpdatedDay = currentDay;

    this.chart.data.datasets[0].data = stats.costOfDelay.getAvgHistory();
    this.chart.data.datasets[1].data = stats.valueDelivered.getAvgHistory();
    this.chart.data.datasets[2].data = stats.valueDropped.getAvgHistory();
    this.chart.data.datasets[3].data = stats.wip.getAvgHistory();
    this.chart.update('none');
  }

  redraw() {
    this.lastUpdatedDay = -1;
    this.update();
  }
}
