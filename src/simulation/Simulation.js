import { Configuration } from './Configuration.js';
import { Board }         from './Board.js';
import { Team }          from './Team.js';
import { Stats }         from './Stats.js';
import { Task }          from './Task.js';
import { Value }         from './Value.js';
import { normalRandom }  from '../utils/math.js';
import { GUI }           from '../ui/GUI.js';

export class Simulation {
  constructor(externalConfig) {
    this.configuration = new Configuration(externalConfig);

    this.hourLengthInSeconds = 1;
    this.ticksPerHour = 12;
    this.time = 0;
    this.taskCounter = 1;
    this.timeoutHandler = null;
    this.gui = new GUI(this, this.configuration);
    this.board = null;
    this.stats = null;
    this.team = null;

    this.initBasics();
  }

  initBasics() {
    this.configuration.clearListeners();
    this.time = 0;
    this.taskCounter = 1;
    this.team  = new Team(this.configuration);
    this.board = new Board(this.ticksPerHour, this);
    this.stats = new Stats(this, this.configuration);
    this.team.initTeam();
    this.gui.init();
  }

  play() {
    if (!this.timeoutHandler) {
      this.timeoutHandler = setTimeout(
        () => this.tick(),
        this.hourLengthInSeconds * 1000 / this.ticksPerHour
      );
    }
  }

  stop() {
    clearTimeout(this.timeoutHandler);
    this.timeoutHandler = null;
    this.initBasics();
  }

  pause() {
    clearTimeout(this.timeoutHandler);
    this.timeoutHandler = null;
  }

  isRunning() {
    return this.timeoutHandler !== null;
  }

  tick() {
    this.timeoutHandler = null;
    this._doOneTick();
    this.gui.update();
    this.play();
  }

  /** One simulation step (5 min), no UI refresh, no scheduling */
  _doOneTick() {
    this.addNewTasks();
    this.board.reprioritiseTasks(this.prioritisationStrategies[this.configuration.get('columns.prioritisationStrategy')]);
    // Expedite tasks always jump to the front of their column
    for (const col of this.board.columns) {
      const exp = col.tasks.filter((t) => t.expedite);
      if (exp.length > 0) {
        const normal = col.tasks.filter((t) => !t.expedite);
        col.tasks.splice(0, col.tasks.length, ...exp, ...normal);
      }
    }
    this.board.removeTasksOverLimitFromBacklog();

    // Auto-unblock tasks that have reached their blockedUntil time
    for (const col of this.board.columns) {
      for (const task of col.tasks) {
        if (task.blocked && this.time >= task.blockedUntil) {
          task.blocked = false;
          task.blockedUntil = null;
        }
      }
    }
    // Unassign people from still-blocked tasks so they can work elsewhere
    for (const col of this.board.columns) {
      for (const task of col.tasks) {
        if (task.blocked) task.unassignPeople();
      }
    }

    this.doWork();
    this.moveTasks(this.board.columns);
    this.assignTeamMembersToTasks();
    this.stats.recalculateStats(this);
    this.removeDoneTasks();
    this.time += 60 / this.ticksPerHour;
  }

  /** Inject one expedite (urgent) task directly into the backlog */
  injectExpediteTask() {
    const sizeStrategy = this.configuration.get('tasks.sizeStrategy.current');
    const task = this.taskSizeStrategies[sizeStrategy]();
    task.expedite = true;
    this.board.addTask(task);
    this.gui.update(true);
  }

  /** Block a random active task for 3–4 simulated working days */
  blockRandomTask() {
    // Eligible: not in backlog (col 0), not in done (last col), not already blocked
    const cols = this.board.columns;
    const eligible = cols
      .slice(1, cols.length - 1)
      .flatMap((col) => col.tasks)
      .filter((t) => !t.blocked);
    if (!eligible.length) return;
    const task = eligible[Math.floor(Math.random() * eligible.length)];
    task.blocked = true;
    // 3–4 working days = 3×480 to 4×480 simulation minutes
    const minBlock = 3 * 480;
    const maxBlock = 4 * 480;
    task.blockedUntil = this.time + minBlock + Math.random() * (maxBlock - minBlock);
    task.unassignPeople();
    this.gui.update(true);
  }

  /** Pause and advance exactly 1 simulated hour (12 ticks = 60 min) */
  stepHour() {
    this.pause();
    for (let i = 0; i < this.ticksPerHour; i++) this._doOneTick();
    this.gui.update(true);
  }

  // ─── Task arrival strategies ─────────────────────────────────────────────

  get taskArrivalStrategies() {
    return {
      scrum: (createTaskFunction) => {
        const length = this.configuration.get('tasks.arrivalStrategy.configs.scrum.length');
        let tasks = this.configuration.get('tasks.arrivalStrategy.configs.scrum.tasks');
        const includeExisting = this.configuration.get('tasks.arrivalStrategy.configs.scrum.include-existing');
        if (includeExisting) tasks = tasks - this.board.getCurrentWip();
        if (this.time / (60 * 8) % length === 0) {
          for (let i = 0; i < tasks; i++) this.board.addTask(createTaskFunction());
        }
      },
      'up-to-limit': (createTaskFunction) => {
        let limit = this.board.columns[0].limit();
        if (limit === Number.POSITIVE_INFINITY) limit = 1;
        for (let i = this.board.columns[0].tasks.length; i < limit; i++) {
          this.board.addTask(createTaskFunction());
        }
      },
      'constant-push': (createTaskFunction) => {
        const demand = this.configuration.get('tasks.arrivalStrategy.configs.constant-push.demand');
        const ticksPerDay = 8 * this.ticksPerHour;
        const distanceInTicks = ticksPerDay / demand;
        const tickDuration = 60 / this.ticksPerHour;
        const currentTick = this.time / tickDuration;
        const deltaIndex = currentTick - Math.floor(currentTick / distanceInTicks) * distanceInTicks;
        const spawnTasks = deltaIndex < 1;
        if (spawnTasks) {
          let noOfTasksToSpawn = 1;
          if (demand > ticksPerDay) {
            noOfTasksToSpawn += Math.floor(demand / ticksPerDay) - 1;
            const distanceInTicks2 = ticksPerDay / (demand % ticksPerDay);
            const deltaIndex2 = currentTick - Math.floor(currentTick / distanceInTicks2) * distanceInTicks2;
            noOfTasksToSpawn += deltaIndex2 < 1 ? 1 : 0;
          }
          for (let i = 0; i < noOfTasksToSpawn; i++) this.board.addTask(createTaskFunction());
        }
      },
      'random-push': (createTaskFunction) => {
        const demand = this.configuration.get('tasks.arrivalStrategy.configs.random-push.demand');
        const batchSize = this.configuration.get('tasks.arrivalStrategy.configs.random-push.batch-size');
        const ticksPerDay = 8 * this.ticksPerHour;
        const probabilityOfSpawningNow = demand / ticksPerDay / batchSize;
        if (Math.random() < probabilityOfSpawningNow) {
          const effectiveBatchSize = Math.max(demand / ticksPerDay, batchSize);
          const noOfTasksToSpawn = Math.max(0, Math.round(normalRandom(effectiveBatchSize, effectiveBatchSize / 3, true)));
          for (let i = 0; i < noOfTasksToSpawn; i++) this.board.addTask(createTaskFunction());
        }
      },
    };
  }

  // ─── Task size strategies ─────────────────────────────────────────────────

  get taskSizeStrategies() {
    return {
      constant: () => {
        const conf = this.configuration.get('tasks.sizeStrategy.configs.constant');
        const taskConfig = {};
        this.configuration.getActiveStates().forEach(el => { taskConfig[el] = conf[el] * 60; });
        return this.createTask(taskConfig);
      },
      normal: () => {
        const conf = this.configuration.get('tasks.sizeStrategy.configs.normal');
        const taskConfig = {};
        this.configuration.getActiveStates().forEach(el => {
          taskConfig[el] = normalRandom(conf[el], conf[el + '-variation']) * 60;
        });
        return this.createTask(taskConfig);
      },
      tshirt: () => {
        const conf = this.configuration.get('tasks.sizeStrategy.configs.tshirt');
        const smallP  = parseFloat(conf['small-probability']);
        const mediumP = parseFloat(conf['medium-probability']);
        const largeP  = parseFloat(conf['large-probability']);
        const xlargeP = parseFloat(conf['xlarge-probability']);
        const rnd = Math.random() * (smallP + mediumP + largeP + xlargeP);
        let size = 'small';
        if (rnd > smallP)                   size = 'medium';
        if (rnd > smallP + mediumP)         size = 'large';
        if (rnd > smallP + mediumP + largeP) size = 'xlarge';
        const totalSize = parseFloat(conf[size + '-effort']);
        const activeStates = this.configuration.getActiveStates();
        const taskConfig = {};
        let sum = 0;
        activeStates.forEach(el => { sum += conf[el]; });
        activeStates.forEach(el => {
          const percentage = parseFloat(conf[el]);
          const effort = 60 * totalSize * percentage / sum;
          taskConfig[el] = normalRandom(effort, effort / 2);
        });
        return this.createTask(taskConfig);
      },
    };
  }

  createTask(taskConfig) {
    const warmupTime  = this.configuration.get('warmupTime') * 60;
    const valueMean   = this.configuration.get('value.mean');
    const valueVariation = this.configuration.get('value.variation');
    const start       = this.time + this.configuration.get('value.start') * 8 * 60;
    const durationInDays = this.configuration.get('value.duration');
    const value = new Value(start, durationInDays, normalRandom(valueMean, valueVariation, false));
    return new Task(
      this.taskCounter++, this.time, taskConfig,
      normalRandom(warmupTime, warmupTime / 2, false), value
    );
  }

  // ─── Prioritisation strategies ────────────────────────────────────────────

  get prioritisationStrategies() {
    return {
      fifo: (_tasksList) => {},
      value: (tasksList) => {
        tasksList.sort((a, b) => b.value.totalValue() - a.value.totalValue());
      },
      cd3: (tasksList) => {
        tasksList.sort((a, b) =>
          b.value.costOfDelay(this.time, this.stats.leadTime.getAvg()) / b.getRemainingWork() -
          a.value.costOfDelay(this.time, this.stats.leadTime.getAvg()) / a.getRemainingWork()
        );
      },
    };
  }

  // ─── Simulation steps ─────────────────────────────────────────────────────

  addNewTasks() {
    const sizeStrategy    = this.configuration.get('tasks.sizeStrategy.current');
    const arrivalStrategy = this.configuration.get('tasks.arrivalStrategy.current');
    this.taskArrivalStrategies[arrivalStrategy](this.taskSizeStrategies[sizeStrategy]);
  }

  moveTasks(columns) {
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < columns.length; i++) {
        const column = columns[i];
        for (let j = 0; j < column.tasks.length; j++) {
          const task = column.tasks[j];
          if (task.finished()) {
            const nextColumn = this.findNextColumn(task, columns);
            if (nextColumn !== column) {
              changed = true;
              column.moveTaskTo(task, nextColumn);
            }
          }
        }
      }
    }
  }

  removeDoneTasks() {
    if (this.time % (60 * 8) === 0) this.board.cleanDoneAndDropped();
  }

  findNextColumn(task, columns) {
    let column = task.column;
    let index = column.index;
    // Expedite tasks respect WIP limits — they get priority but can still get blocked
    while (column && task.finished(column) &&
           (!columns[index + 1] || columns[index + 1].availableSpace(task))) {
      column = columns[++index];
    }
    if (!column) column = columns[columns.length - 1];
    return column;
  }

  assignTeamMembersToTasks() {
    const unassignedTasks = this.board.getNotAssignedTasks();
    this.assignNonWorkingToUnassignedTasks(unassignedTasks);
    this.assignWorkingToUnassignedTasksIfPossible(unassignedTasks);
    this.assignNonWorkingToMultitaskedTasks();
    this.swarmNonWorking();
  }

  assignNonWorkingToUnassignedTasks(unassignedTasks) {
    this.team.membersSortedBySkill.forEach(personAndActivity => {
      if (personAndActivity.person.tasksWorkingOn.length !== 0) return;
      const task = unassignedTasks[personAndActivity.activityIndex].shift();
      if (task) personAndActivity.person.assignTo(task);
    });
  }

  assignWorkingToUnassignedTasksIfPossible(unassignedTasks) {
    const maxTasksOnOnePerson = this.configuration.get('maxTasksOnOnePerson');
    let workingMembers = this.team.getPeopleAssignedToAtLeastOneTaskAndLessThan(maxTasksOnOnePerson);
    while (workingMembers.length > 0) {
      const currentTaskCount = workingMembers[0].tasksWorkingOn.length;
      this.team.membersSortedBySkill.forEach(personAndActivity => {
        if (personAndActivity.person.tasksWorkingOn.length !== currentTaskCount) return;
        if (personAndActivity.person.tasksWorkingOn[0].peopleAssigned.length > 1) return;
        const task = unassignedTasks[personAndActivity.activityIndex].shift();
        if (task) personAndActivity.person.assignTo(task);
      });
      workingMembers = workingMembers.filter(person =>
        person.tasksWorkingOn.length !== currentTaskCount &&
        person.tasksWorkingOn.length < maxTasksOnOnePerson
      );
    }
  }

  assignNonWorkingToMultitaskedTasks() {
    const multitaskedTasks = this.board.getMostMultitaskedTasks();
    this.team.membersSortedBySkill.forEach(personAndActivity => {
      if (personAndActivity.person.tasksWorkingOn.length !== 0) return;
      const task = multitaskedTasks[personAndActivity.activityIndex].shift();
      if (task) {
        task.unassignPeople();
        personAndActivity.person.assignTo(task);
      }
    });
  }

  swarmNonWorking() {
    const maxPeopleOnOneTask = this.configuration.get('maxPeopleOnOneTask');
    let tasksToSwarm = this.board.getTasksToSwarm();
    while (tasksToSwarm.reduce((sum, el) => sum + el.length, 0) > 0) {
      const lowestCount = Math.min(...tasksToSwarm.map(el =>
        el.length > 0 ? el[0].peopleAssigned.length : Number.POSITIVE_INFINITY
      ));
      if (lowestCount >= maxPeopleOnOneTask) break;
      const filteredTasksToSwarm = tasksToSwarm.map(tasksInColumn =>
        tasksInColumn.filter(task => task.peopleAssigned.length === lowestCount)
      );
      this.team.membersSortedBySkill.forEach(personAndActivity => {
        if (personAndActivity.person.tasksWorkingOn.length !== 0) return;
        const tasksInColumn = filteredTasksToSwarm[personAndActivity.activityIndex];
        for (let i = 0; i < tasksInColumn.length; i++) {
          const task = tasksInColumn[i];
          if (task.peopleAssigned.indexOf(personAndActivity.person) < 0) {
            personAndActivity.person.assignTo(task);
            tasksInColumn.splice(tasksInColumn.indexOf(task), 1);
            return;
          }
        }
      });
      filteredTasksToSwarm.forEach((tasksInColumn, index) => {
        tasksInColumn.forEach(task => {
          tasksToSwarm[index].splice(tasksToSwarm[index].indexOf(task), 1);
        });
      });
    }
  }

  doWork() {
    this.team.doWork(this.ticksPerHour, this.time);
  }
}
