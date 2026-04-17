import { Chart } from 'chart.js/auto';
import { qs } from './dom.js';

const COLORS = ['#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899'];

export class DiagramLittles {
  constructor(simulation) {
    this.simulation = simulation;
    this.chart = null;
    this.lastUpdatedDay = -1;
  }

  init() {
    const canvas = qs('.chart-canvas-littles');
    if (!canvas) return;

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [
          { label: 'WIP',                  data: [], yAxisID: 'y',  borderColor: COLORS[0], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'Throughput',           data: [], yAxisID: 'y',  borderColor: COLORS[1], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'Lead Time',            data: [], yAxisID: 'y',  borderColor: COLORS[2], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'Flow Efficiency',      data: [], yAxisID: 'y2', borderColor: COLORS[3], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
          { label: 'Capacity Utilisation', data: [], yAxisID: 'y2', borderColor: COLORS[4], backgroundColor: 'transparent', tension: 0, parsing: false, pointRadius: 2 },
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
              callback: (val) => `D:${Math.floor(val / 8) + 1} h:${Math.floor(val % 8) + 9}`,
            },
            title: { display: true, text: 'Time' },
          },
          y: {
            position: 'left',
            min: 0,
            title: { display: true, text: 'Count / Days' },
          },
          y2: {
            position: 'right',
            min: 0,
            max: 100,
            grid: { drawOnChartArea: false },
            title: { display: true, text: '%' },
          },
        },
        plugins: {
          legend: { position: 'top', align: 'start' },
          tooltip: {
            callbacks: {
              title: (items) => {
                const x = items[0].parsed.x;
                return `Day: ${Math.floor(x / 8) + 1}, hour: ${Math.floor(x % 8) + 9}`;
              },
              label: (item) => {
                if (isNaN(item.parsed.y)) return null;
                return `${item.dataset.label}: ${item.parsed.y.toFixed(1)}`;
              },
            },
          },
        },
      },
    });

    const tabPanel = qs('.simulation-littles-tab');
    if (tabPanel) {
      tabPanel.addEventListener('tab-visible', () => this.update());
    }
  }

  update() {
    if (!this.chart) return;
    const tabPanel = qs('.simulation-littles-tab');
    if (tabPanel && !tabPanel.classList.contains('active')) return;

    const time = this.simulation.time;
    const stats = this.simulation.stats;
    const currentDay = Math.floor(time / (60 * 8));
    if (currentDay <= this.lastUpdatedDay) return;
    this.lastUpdatedDay = currentDay;

    this.chart.data.datasets[0].data = stats.wip.getAvgHistory();
    this.chart.data.datasets[1].data = stats.throughput.getAvgHistory();
    this.chart.data.datasets[2].data = stats.leadTime.getAvgHistory();
    this.chart.data.datasets[3].data = stats.touchTimePercent.getAvgHistory();
    this.chart.data.datasets[4].data = stats.capacityUtilisation.getAvgHistory();
    this.chart.update('none');
  }

  redraw() {
    this.lastUpdatedDay = -1;
    this.update();
  }
}
