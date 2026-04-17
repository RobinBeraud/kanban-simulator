import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.min.css';
import './styles/main.css';
import * as bootstrap from 'bootstrap';
import { Simulation } from './simulation/Simulation.js';

// Make Bootstrap available globally (used by modal/tab via data-bs-* attributes)
window.bootstrap = bootstrap;

function parseConfigFromHash() {
  const hash = window.location.hash;
  const match = hash.match(/simulation-config=([a-zA-Z0-9+/=]+)/);
  if (!match) return null;
  try {
    return JSON.parse(atob(match[1]));
  } catch {
    console.warn('Could not parse simulation config from URL hash');
    return null;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const externalConfig = parseConfigFromHash();
  new Simulation(externalConfig);
});
