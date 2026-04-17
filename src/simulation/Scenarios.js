// ─── Shared column definitions (identical board for all scenarios) ────────────
const COLS = [
  {name: 'col0', queue: true,  label: 'Backlog',    cfdLabel: 'Backlog'},
  {name: 'col1', queue: false, label: 'Doing',      cfdLabel: 'Analysis'},
  {name: 'col2', queue: true,  label: 'Done',       cfdLabel: 'Analysis Done'},
  {name: 'col3', queue: false, label: 'Doing',      cfdLabel: 'Development'},
  {name: 'col4', queue: true,  label: 'Done',       cfdLabel: 'Development Done'},
  {name: 'col5', queue: false, label: 'Doing',      cfdLabel: 'QA'},
  {name: 'col6', queue: true,  label: 'Done',       cfdLabel: 'QA Done'},
  {name: 'col7', queue: false, label: 'Deployment', cfdLabel: 'Deployment'},
  {name: 'col8', queue: true,  label: 'Done',       cfdLabel: 'Done', ignoreLimit: true},
  {name: 'colgrp0', label: 'Analysis',    children: ['col1', 'col2']},
  {name: 'colgrp1', label: 'Development', children: ['col3', 'col4']},
  {name: 'colgrp2', label: 'QA',          children: ['col5', 'col6']},
];

// ─── Shared task size configs ─────────────────────────────────────────────────
const SIZE_CONFIGS = {
  constant: { col1: 2, col3: 7, col5: 4, col7: 1 },
  normal:   { col1: 2, col3: 7, col5: 4, col7: 1,
    'col1-variation': 2, 'col3-variation': 4, 'col5-variation': 3, 'col7-variation': 2 },
  tshirt: {
    col1: 14, col3: 50, col5: 28, col7: 8,
    'small-probability': 45, 'medium-probability': 30,
    'large-probability': 20, 'xlarge-probability': 5,
    'small-effort': 3, 'medium-effort': 10, 'large-effort': 25, 'xlarge-effort': 75,
  },
};

// ─── Default arrival configs (reused across scenarios, values overridden) ─────
function arrivalConfigs(constantDemand = 5.5, batchSize = 1) {
  return {
    scrum: { length: 10, tasks: 55, 'include-existing': false },
    'constant-push': { demand: constantDemand },
    'random-push':   { demand: constantDemand, 'batch-size': batchSize },
  };
}

// ─── Builder ──────────────────────────────────────────────────────────────────
function mkScenario({ id, name, emoji, tagLabel, tagColor, desc, team, limits,
  arrivalCurrent, arrivalConfigs: aConf, maxTasksOnOnePerson = 2 }) {
  return {
    id, name, emoji, tagLabel, tagColor, desc,
    config: {
      version: 6,
      maxTasksOnOnePerson,
      maxPeopleOnOneTask: 2,
      warmupTime: 1,
      value: { mean: 0, variation: 1000, start: 0, duration: 10 },
      stats: { noOfDaysForMovingAverage: 5 },
      columns: { prioritisationStrategy: 'fifo', definitions: COLS, limits },
      team,
      tasks: {
        arrivalStrategy: { current: arrivalCurrent, configs: aConf },
        sizeStrategy:    { current: 'constant', configs: SIZE_CONFIGS },
      },
    },
  };
}

// ─── Scenario catalogue ───────────────────────────────────────────────────────
export const SCENARIOS = [

  mkScenario({
    id: 'healthy',
    name: 'Flux fluide',
    emoji: '🟢',
    tagLabel: 'Référence',
    tagColor: 'success',
    desc: 'WIP limits calibrés, légère polyvalence, une tâche par personne. Le cas de référence pour observer un flux sain.',
    maxTasksOnOnePerson: 1,
    team: [
      {name: 'Analyst',   productivity: {col1: 100, col3: 20,  col5: 0,   col7: 0  }, count: 2},
      {name: 'Developer', productivity: {col1: 0,   col3: 100, col5: 30,  col7: 0  }, count: 5},
      {name: 'Tester',    productivity: {col1: 0,   col3: 0,   col5: 100, col7: 0  }, count: 3},
      {name: 'DevOps',    productivity: {col1: 0,   col3: 0,   col5: 0,   col7: 100}, count: 1},
    ],
    limits: { col0: null, col1: null, col2: null, colgrp0: 4,
              col3: null, col4: null, colgrp1: 7,
              col5: null, col6: null, colgrp2: 4, col7: 3 },
    arrivalCurrent: 'up-to-limit',
    arrivalConfigs: arrivalConfigs(5.5),
  }),

  mkScenario({
    id: 'no-wip',
    name: 'WIP illimité',
    emoji: '🔴',
    tagLabel: 'Anti-pattern',
    tagColor: 'danger',
    desc: 'Aucune limite WIP. Chacun jongle entre de nombreuses tâches. Observez l\'explosion du lead time et de la congestion.',
    maxTasksOnOnePerson: 5,
    team: [
      {name: 'Analyst',   productivity: {col1: 100, col3: 0,   col5: 0,   col7: 0  }, count: 2},
      {name: 'Developer', productivity: {col1: 0,   col3: 100, col5: 0,   col7: 0  }, count: 5},
      {name: 'Tester',    productivity: {col1: 0,   col3: 0,   col5: 100, col7: 0  }, count: 3},
      {name: 'DevOps',    productivity: {col1: 0,   col3: 0,   col5: 0,   col7: 100}, count: 1},
    ],
    limits: { col0: null, col1: null, col2: null, colgrp0: 999,
              col3: null, col4: null, colgrp1: 999,
              col5: null, col6: null, colgrp2: 999, col7: 999 },
    arrivalCurrent: 'constant-push',
    arrivalConfigs: arrivalConfigs(8),
  }),

  mkScenario({
    id: 'qa-bottleneck',
    name: 'Goulot en QA',
    emoji: '🟡',
    tagLabel: 'Goulot d\'étranglement',
    tagColor: 'warning',
    desc: 'L\'équipe QA est sous-dimensionnée face aux développeurs. La file d\'attente s\'accumule. Théorie des contraintes.',
    team: [
      {name: 'Analyst',   productivity: {col1: 100, col3: 0,   col5: 0,   col7: 0  }, count: 3},
      {name: 'Developer', productivity: {col1: 0,   col3: 100, col5: 0,   col7: 0  }, count: 6},
      {name: 'Tester',    productivity: {col1: 0,   col3: 0,   col5: 100, col7: 0  }, count: 1},
      {name: 'DevOps',    productivity: {col1: 0,   col3: 0,   col5: 0,   col7: 100}, count: 1},
    ],
    limits: { col0: null, col1: null, col2: null, colgrp0: 5,
              col3: null, col4: null, colgrp1: 5,
              col5: null, col6: null, colgrp2: 3, col7: 5 },
    arrivalCurrent: 'up-to-limit',
    arrivalConfigs: arrivalConfigs(5.5),
  }),

  mkScenario({
    id: 'hero',
    name: 'Héros indispensable',
    emoji: '🦸',
    tagLabel: 'Point de défaillance unique',
    tagColor: 'danger',
    desc: 'Un seul expert maîtrise l\'analyse et le QA. Sa surcharge crée un goulot invisible qui paralyse tout le système.',
    maxTasksOnOnePerson: 3,
    team: [
      {name: 'Héros',     productivity: {col1: 100, col3: 50,  col5: 100, col7: 100}, count: 1},
      {name: 'Developer', productivity: {col1: 0,   col3: 100, col5: 0,   col7: 0  }, count: 4},
    ],
    limits: { col0: null, col1: null, col2: null, colgrp0: 5,
              col3: null, col4: null, colgrp1: 5,
              col5: null, col6: null, colgrp2: 3, col7: 3 },
    arrivalCurrent: 'constant-push',
    arrivalConfigs: arrivalConfigs(4),
  }),

  mkScenario({
    id: 'understaffed',
    name: 'Demande > Capacité',
    emoji: '📈',
    tagLabel: 'Sous-staffé',
    tagColor: 'warning',
    desc: 'L\'équipe est trop petite pour la demande. Le backlog croît sans fin. La loi de Little rendue visible.',
    team: [
      {name: 'Analyst',   productivity: {col1: 100, col3: 0,   col5: 0,   col7: 0  }, count: 1},
      {name: 'Developer', productivity: {col1: 0,   col3: 100, col5: 0,   col7: 0  }, count: 2},
      {name: 'Tester',    productivity: {col1: 0,   col3: 0,   col5: 100, col7: 0  }, count: 1},
      {name: 'DevOps',    productivity: {col1: 0,   col3: 0,   col5: 0,   col7: 100}, count: 1},
    ],
    limits: { col0: null, col1: null, col2: null, colgrp0: 3,
              col3: null, col4: null, colgrp1: 3,
              col5: null, col6: null, colgrp2: 2, col7: 2 },
    arrivalCurrent: 'constant-push',
    arrivalConfigs: arrivalConfigs(8),
  }),

  mkScenario({
    id: 'batches',
    name: 'Grands lots',
    emoji: '📦',
    tagLabel: 'Loi de Little',
    tagColor: 'secondary',
    desc: 'Les tâches arrivent par gros lots irréguliers. Observez les pics de WIP et l\'allongement du lead time.',
    team: [
      {name: 'Analyst',   productivity: {col1: 100, col3: 0,   col5: 0,   col7: 0  }, count: 2},
      {name: 'Developer', productivity: {col1: 0,   col3: 100, col5: 0,   col7: 0  }, count: 5},
      {name: 'Tester',    productivity: {col1: 0,   col3: 0,   col5: 100, col7: 0  }, count: 3},
      {name: 'DevOps',    productivity: {col1: 0,   col3: 0,   col5: 0,   col7: 100}, count: 1},
    ],
    limits: { col0: null, col1: null, col2: null, colgrp0: 5,
              col3: null, col4: null, colgrp1: 5,
              col5: null, col6: null, colgrp2: 3, col7: 5 },
    arrivalCurrent: 'random-push',
    arrivalConfigs: arrivalConfigs(5.5, 10),
  }),
];
