import { Chart } from 'chart.js/auto';
import { qs } from './dom.js';

export class DiagramScatterplot {
  constructor(simulation) {
    this.simulation = simulation;
    this.chart = null;
    this.lastUpdatedDay = 0;
  }

  init() {
    const canvas = qs('.chart-canvas-scatterplot');
    if (!canvas) return;

    this.chart = new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Lead Time',
            data: [],
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.5)',
            pointRadius: 4,
            showLine: false,
            parsing: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'nearest', intersect: true },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            ticks: {
              callback: (val) =>
                `D:${Math.floor(val / 60 / 8) + 1} h:${Math.floor((val / 60) % 8 + 9)}`,
            },
            title: { display: true, text: 'Time' },
          },
          y: {
            min: 0,
            title: { display: true, text: 'Lead Time (days)' },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => {
                const x = item.parsed.x;
                const day = Math.floor(x / 60 / 8) + 1;
                const hour = Math.floor((x / 60) % 8 + 9);
                return `Day ${day} h:${hour} — Lead Time: ${item.parsed.y.toFixed(1)}d`;
              },
            },
          },
        },
      },
    });

    const tabPanel = qs('.simulation-scatterplot-tab');
    if (tabPanel) {
      tabPanel.addEventListener('tab-visible', () => this.update());
    }
  }

  update() {
    if (!this.chart) return;
    const tabPanel = qs('.simulation-scatterplot-tab');
    if (tabPanel && !tabPanel.classList.contains('active')) return;

    const time = this.simulation.time;
    const currentDay = Math.floor(time / (60 * 8));
    if (currentDay <= this.lastUpdatedDay) return;
    this.lastUpdatedDay = currentDay;

    this.chart.data.datasets[0].data = this.simulation.stats.leadTimesHistory;
    this.chart.update('none');
  }

  redraw() {
    this.lastUpdatedDay = -1;
    this.update();
  }
}
