import { Column } from './Column.js';

export class Board {
  constructor(ticksPerHour, simulation) {
    this.columns = null;
    this.tasks = {};
    this.ticksPerHour = ticksPerHour;
    this.droppedTasks = [];
    this.simulation = simulation;
    this.createColumns();
  }

  reprioritiseTasks(sortTasksFun) {
    for (let i = 0; i < this.columns.length - 2; i++) {
      sortTasksFun(this.columns[i].tasks);
    }
  }

  lastColumn() {
    return this.columns[this.columns.length - 1];
  }

  addTask(task) {
    this.columns[0].addTask(task);
    this.tasks[task.id] = task;
  }

  cleanDoneAndDropped() {
    const lastColumn = this.lastColumn();
    lastColumn.tasks.forEach(task => {
      task.column = null;
      delete this.tasks[task.id];
    });
    lastColumn.tasks = [];
    this.droppedTasks = [];
  }

  getCurrentWip() {
    return Object.keys(this.tasks).length - this.getDoneTasksCount();
  }

  getColumnByName(columnName) {
    return this.columns.find(col => col.name === columnName);
  }

  getDoneTasksCount(start, end) {
    return this.getDoneTasks(start, end).length;
  }

  getDoneTasks(start, end) {
    const tasks = this.lastColumn().tasks;
    const columnName = this.lastColumn().name;
    if (!start || !end) return tasks.slice();
    const result = [];
    for (let i = 0; i < tasks.length; i++) {
      const timeFinished = tasks[i].arrivalTime[columnName];
      if (timeFinished > start && timeFinished <= end) result.push(tasks[i]);
    }
    return result;
  }

  getCostOfDelay() {
    let cod = 0;
    this.columns.slice(0, this.columns.length - 1).forEach(column => {
      column.tasks.forEach(task => {
        cod += task.value.costOfDelay(this.simulation.time);
      });
    });
    return cod;
  }

  removeTasksOverLimitFromBacklog() {
    const limit = this.columns[0].limit();
    const freshlyRemovedTasks = this.columns[0].tasks.splice(limit, this.columns[0].tasks.length);
    this.droppedTasks = this.droppedTasks.concat(freshlyRemovedTasks);
    freshlyRemovedTasks.forEach(task => {
      task.column = null;
      delete this.tasks[task.id];
    });
  }

  getNotAssignedTasks() {
    const result = [];
    this.columns.forEach(column => {
      if (!column.isQueue()) result.push(column.getNotAssignedTasks());
    });
    return result;
  }

  getMostMultitaskedTasks() {
    const result = [];
    this.columns.forEach(column => {
      if (!column.isQueue()) result.push(column.getMostMultitaskedTasks());
    });
    return result;
  }

  getTasksToSwarm() {
    const result = [];
    this.columns.forEach(column => {
      if (!column.isQueue()) result.push(column.getTasksToSwarm());
    });
    return result;
  }

  createColumns() {
    const definitions = this.simulation.configuration.get('columns.definitions');
    const parentDefinitions = definitions.filter(el => el.children && el.children.length > 0);
    const childrenDefinitions = definitions.filter(el => !el.children || el.children.length === 0);
    const parentColumns = this.createParentColumns(parentDefinitions);
    this.columns = this.createColumnInstances(childrenDefinitions, parentDefinitions, parentColumns);
  }

  createParentColumns(parentDefinitions) {
    const result = {};
    for (let i = 0; i < parentDefinitions.length; i++) {
      const definition = parentDefinitions[i];
      result[definition.name] = new Column(definition, this.simulation);
    }
    return result;
  }

  createColumnInstances(childrenDefinitions, parentDefinitions, parentColumns) {
    const result = [];
    for (let i = 0; i < childrenDefinitions.length; i++) {
      const definition = childrenDefinitions[i];
      const column = new Column(definition, this.simulation);
      column.index = i;
      for (let j = 0; j < parentDefinitions.length; j++) {
        if (parentDefinitions[j].children.indexOf(definition.name) !== -1) {
          column.parent = parentColumns[parentDefinitions[j].name];
          parentColumns[parentDefinitions[j].name].children.push(column);
        }
      }
      result.push(column);
    }
    return result;
  }
}
