import { qs, qsa } from './dom.js';
import { SCENARIOS } from '../simulation/Scenarios.js';

export class Controls {
  constructor(simulation, gui) {
    this.simulation = simulation;
    this.gui = gui;
    this.showAllBoard = false;

    this._initSlider();
    this._initButtons();
    this._initScenarios();
  }

  _initSlider() {
    const slider = qs('.timescale');
    if (!slider) return;
    // Use native range input (min=50, max=100000 with log scale approximated via value mapping)
    // We store actual 50–100000 range in the input; CSS will handle display
    slider.min = 1;
    slider.max = 200;
    slider.value = 100;
    slider.addEventListener('input', () => this._adjustTempo(this._sliderToSpeed(slider.value)));
  }

  /** Map linear range 1–200 to logarithmic speed 50–100000 */
  _sliderToSpeed(val) {
    const min = Math.log(50);
    const max = Math.log(100000);
    return Math.round(Math.exp(min + (max - min) * (val - 1) / 199));
  }

  _adjustTempo(sliderValue) {
    this.simulation.hourLengthInSeconds = 100 / sliderValue;

    // Reschedule the pending tick immediately so the new speed takes effect now
    if (this.simulation.isRunning()) {
      this.simulation.pause();
      this.simulation.play();
    }

    if (this.simulation.hourLengthInSeconds < 0.3) {
      if (this.gui.animate) this._turnOffAnimations();
      this.gui.animate = false;
    } else {
      if (!this.gui.animate) this._turnOnAnimations();
      this.gui.animate = true;
    }
  }

  _turnOffAnimations() {
    qsa('.task').forEach((t) => t.classList.remove('task-animation'));
  }

  _turnOnAnimations() {
    qsa('.task').forEach((t) => t.classList.add('task-animation'));
  }

  _initButtons() {
    qs('.stop')?.addEventListener('click', () => this.gui.stop());
    qs('.pause')?.addEventListener('click', () => this.gui.pause());
    qs('.play')?.addEventListener('click', () => this.gui.play());
    qs('.step')?.addEventListener('click', () => this.simulation.stepHour());
    qs('.expedite-inject')?.addEventListener('click', () => this.simulation.injectExpediteTask());
    qs('.block-inject')?.addEventListener('click', () => this.simulation.blockRandomTask());
    qs('.show')?.addEventListener('click', () => {
      const wrapper = qs('.board-wrapper');
      if (!wrapper) return;
      this.showAllBoard = !this.showAllBoard;
      wrapper.style.maxHeight = this.showAllBoard ? '800px' : '300px';
    });
  }

  _initScenarios() {
    const grid = qs('.scenarios-grid');
    if (!grid) return;

    // Render one card per scenario
    for (const s of SCENARIOS) {
      const card = document.createElement('div');
      card.className = `scenario-card scenario-card--${s.tagColor}`;
      card.innerHTML = `
        <div class="scenario-card-header">
          <span class="scenario-emoji">${s.emoji}</span>
          <span class="scenario-tag scenario-tag--${s.tagColor}">${s.tagLabel}</span>
        </div>
        <h6 class="scenario-name">${s.name}</h6>
        <p class="scenario-desc">${s.desc}</p>
        <button class="btn btn-sm scenario-load-btn btn-outline-${s.tagColor}" data-scenario-id="${s.id}">
          Charger ce scénario
        </button>`;
      grid.appendChild(card);
    }

    // Handle clicks
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('.scenario-load-btn');
      if (!btn) return;
      const id = btn.dataset.scenarioId;
      const scenario = SCENARIOS.find((s) => s.id === id);
      if (scenario) this.gui.loadScenario(scenario.config, scenario.name);
    });
  }
}
