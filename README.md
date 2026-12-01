# Kanban Flow Simulator

Watch a Kanban system misbehave before your team does.

A browser simulator: set the WIP limits, the skills of the team and the way work arrives, press play, and read what happens on a cumulative flow diagram, a lead time scatterplot and the Little’s law charts. Built for trainers, Scrum Masters and agile coaches who want people to see flow instead of hearing about it.

**[▶ Try it online](https://coach-agile.com/simulateur-kanban/)**: no install, no account.

## What you can show with it

Six ready-made scenarios (labels are in French in the interface):

| Scenario | What it demonstrates |
|---|---|
| Flux fluide | Calibrated WIP limits and light cross-skilling: the healthy baseline |
| WIP illimité | No WIP limits, everyone juggling tasks: lead time explodes |
| Goulot en QA | Too few testers for the developers: the queue piles up (theory of constraints) |
| Héros indispensable | One expert holds analysis and QA: an invisible bottleneck stalls the system |
| Demande > Capacité | The team is too small for the demand: the backlog grows forever |
| Grands lots | Work arrives in big irregular batches: WIP spikes and lead time stretches |

Everything is adjustable from the settings panel: backlog and prioritisation, value and cost of delay, pull rules, team members and their productivity per column, board columns and limits.

Charts: cumulative flow diagram, WIP / lead time / throughput / utilisation, lead time scatterplot, cost of delay.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site in dist/, relative paths, host it anywhere
```

Stack: vanilla ES modules, Vite, Bootstrap 5, Chart.js, SortableJS.

## Repository layout

- `src/`: the application (simulation engine in `src/simulation/`, interface in `src/ui/`).
- `js/`, `libs/`, `fonts/`, `kanban-flow.js`, `kanban-flow.css`: the original sources from before the migration, kept for reference. The app does not load them. The third-party libraries in `libs/` keep their own licenses.

## Contributing

Issues and pull requests are welcome. Good places to start:

- a new scenario in `src/simulation/Scenarios.js` (a flow problem you have met in a real team);
- an English / French switch for the interface;
- unit tests for the simulation engine.

## Credits and license

This project is based on the Kanban Flow Simulator by mgajdzik (`github.com/mgajdzik/flow`, MIT License, no longer online). This version migrates it to ES modules and Vite, replaces the charting layer and adds the scenarios.

MIT License, see [LICENSE](LICENSE).

---

🇫🇷 Simulateur Kanban gratuit et open source, en ligne sur [coach-agile.com](https://coach-agile.com/simulateur-kanban/). Maintenu par [Robin Béraud-Sudreau](https://github.com/RobinBeraud), coach agile et formateur ([Corporate Mavericks](https://corporatemavericks.com)).
