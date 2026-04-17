export class Column {
  constructor(definition, simulation) {
    this.name = definition.name;
    this.tasks = [];
    this.children = [];
    this.parent = null;
    this.ignoreLimit = definition.ignoreLimit;
    this.queue = definition.queue;
    this.simulation = simulation;
    this.label = definition.cfdLabel;
    this.boardLabel = definition.label;
    this.index = -1;
    this.configuration = simulation.configuration;
  }

  getNotAssignedTasks() {
    return this.tasks.filter(task => task.peopleAssigned.length === 0 && !task.finished() && !task.blocked);
  }

  getMostMultitaskedTasks() {
    const result = this.tasks.filter(task =>
      task.peopleAssigned.length === 1 &&
      task.peopleAssigned[0].tasksWorkingOn.length > 1 &&
      !task.finished() &&
      !task.blocked
    );
    result.sort((a, b) => b.peopleAssigned[0].tasksWorkingOn.length - a.peopleAssigned[0].tasksWorkingOn.length);
    return result;
  }

  getTasksToSwarm() {
    const result = this.tasks.filter(task =>
      task.peopleAssigned.length >= 1 &&
      task.peopleAssigned[0].tasksWorkingOn.length === 1 &&
      !task.finished() &&
      !task.blocked
    );
    result.sort((a, b) => a.peopleAssigned.length - b.peopleAssigned.length);
    return result;
  }

  isQueue() {
    return this.queue === true;
  }

  addTask(task) {
    this.tasks.push(task);
    task.column = this;
    task.arrivalTime[this.name] = this.simulation.time;
  }

  moveTaskTo(task, nextColumn) {
    this.tasks.splice(this.tasks.indexOf(task), 1);
    task.column = nextColumn;
    if (nextColumn) {
      nextColumn.tasks.push(task);
      task.arrivalTime[nextColumn.name] = this.simulation.time;
    }
  }

  availableSpace(task) {
    if (this.ignoreLimit) return true;
    const limit = this.limit();
    let numberOfTasks = this.tasks.length;
    if (this.children.length > 0) {
      const indexOfTasksColumn = this.children.indexOf(task.column);
      if (indexOfTasksColumn < 0) {
        this.children.forEach(subColumn => {
          if (!subColumn.ignoreLimit) numberOfTasks += subColumn.tasks.length;
        });
      }
    }
    return limit - numberOfTasks > 0 && (!this.parent || this.parent.availableSpace(task));
  }

  limit() {
    let limit = this.configuration.get('columns.limits.' + this.name);
    if (typeof limit === 'string') limit = parseInt(limit);
    return !limit ? Number.POSITIVE_INFINITY : Math.abs(limit);
  }

  isFirstColumn() {
    return this.index === 0;
  }
}
