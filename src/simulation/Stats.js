import { arrayAverage } from '../utils/math.js';

class DataSet {
  constructor(stats, interval, avgMultiplier, eventsAsArrays) {
    this.events = [];
    this.avg = null;
    this.avgHistory = [];
    this.interval = interval || 1;
    this.avgMultiplier = avgMultiplier || 1;
    this.stats = stats;
    this.updateHistoryFrom = 0;
    this.eventsAsArrays = eventsAsArrays;
  }

  getAvg(index, forceRecalculate) {
    index = index === undefined ? this.events.length - 1 : index;
    if (forceRecalculate || !this.avg) {
      let subArray = this.events.slice(
        Math.max(0, index - (this.stats.dataPointsToRemember / this.interval)),
        index
      );
      if (this.eventsAsArrays) subArray = [].concat.apply([], subArray);
      this.avg = arrayAverage(subArray) * this.avgMultiplier;
    }
    return this.avg;
  }

  getAvgHistory() {
    for (let i = this.updateHistoryFrom; i < this.events.length; i++) {
      this.avgHistory.push({ x: i * this.interval, y: this.getAvg(i, true) });
    }
    this.updateHistoryFrom = this.events.length;
    return this.avgHistory;
  }

  recalculateAvg() {
    this.avgHistory = [];
    this.updateHistoryFrom = 0;
  }

  addEvent(event) {
    this.events.push(event);
    this.avg = null;
  }
}

export class Stats {
  constructor(simulation, configuration) {
    this.configuration = configuration;
    this.dataPointsToRemember = 8 * this.configuration.get('stats.noOfDaysForMovingAverage');
    this.cfdData = {};

    this.wip                = new DataSet(this);
    this.throughput         = new DataSet(this, 1, 8);
    this.availablePeople    = new DataSet(this);
    this.busyPeople         = new DataSet(this);
    this.capacityUtilisation= new DataSet(this);
    this.leadTime           = new DataSet(this, 1, 1 / (8 * 60), true);
    this.touchTimePercent   = new DataSet(this, 1, 1, true);
    this.costOfDelay        = new DataSet(this, 8);
    this.valueDelivered     = new DataSet(this, 8);
    this.valueDropped       = new DataSet(this, 8);

    this.leadTimesHistory = [];
    this.notWorkingCountSummed = 0;
    this.busyCountSummed = 0;
    this.currentWip = 0;

    for (let i = 0; i < simulation.board.columns.length; i++) {
      this.cfdData[simulation.board.columns[i].name] = [];
    }

    this.configuration.onChange('stats.noOfDaysForMovingAverage', (newVal) => this.changeNoOfDaysForCountingAverages(newVal));
  }

  changeNoOfDaysForCountingAverages(newNoOfDays) {
    newNoOfDays = parseInt(newNoOfDays);
    if (Number.isNaN(newNoOfDays) || newNoOfDays <= 0) return;
    this.dataPointsToRemember = newNoOfDays * 8;
    this.wip.recalculateAvg();
    this.throughput.recalculateAvg();
    this.capacityUtilisation.recalculateAvg();
    this.leadTime.recalculateAvg();
    this.touchTimePercent.recalculateAvg();
    this.costOfDelay.recalculateAvg();
    this.valueDelivered.recalculateAvg();
    this.valueDropped.recalculateAvg();
  }

  recalculateStats(simulation) {
    this.calculateAvailablePeople(simulation);
    this.calculateWip(simulation);
    if (simulation.time % 60 !== 0) return;

    this.updateCfdData(simulation.board, simulation.time);

    const lastColumn = simulation.board.lastColumn();
    const leadTimes = [];
    const touchTimes = [];
    lastColumn.tasks.forEach(task => {
      const leadTime = task.getLeadTime();
      const touchTime = task.getTouchCount() * (60 / simulation.ticksPerHour);
      leadTimes.push(leadTime);
      touchTimes.push(100 * touchTime / leadTime);
    });
    this.leadTime.addEvent(leadTimes);
    this.touchTimePercent.addEvent(touchTimes);

    this.wip.addEvent(this.currentWip / simulation.ticksPerHour);
    this.currentWip = 0;
    this.throughput.addEvent(simulation.board.getDoneTasksCount(simulation.time - 60, simulation.time));

    this.availablePeople.addEvent(this.notWorkingCountSummed / simulation.ticksPerHour);
    this.busyPeople.addEvent(this.busyCountSummed / simulation.ticksPerHour);
    const lastPos = this.busyPeople.events.length - 1;
    this.capacityUtilisation.addEvent(
      100 * this.busyPeople.events[lastPos] / (this.busyPeople.events[lastPos] + this.availablePeople.events[lastPos])
    );
    this.notWorkingCountSummed = 0;
    this.busyCountSummed = 0;

    if (simulation.time % (60 * 8) === 0) {
      this.costOfDelay.addEvent(simulation.board.getCostOfDelay());
      const tasksDone = simulation.board.getDoneTasks();
      let valueDelivered = 0;
      for (let i = 0; i < tasksDone.length; i++) {
        valueDelivered += tasksDone[i].value.remainingValue(simulation.time);
      }
      this.valueDelivered.addEvent(valueDelivered);

      const tasksDropped = simulation.board.droppedTasks;
      let valueDroppedSummed = 0;
      for (let i = 0; i < tasksDropped.length; i++) {
        valueDroppedSummed += tasksDropped[i].value.totalValue();
      }
      this.valueDropped.addEvent(valueDroppedSummed);
    }

    this.updateHistory(simulation);
  }

  calculateAvailablePeople(simulation) {
    const notWorkingCount = simulation.team.getNotWorking().length;
    const teamSize = simulation.team.members.length;
    this.notWorkingCountSummed += notWorkingCount;
    this.busyCountSummed += teamSize - notWorkingCount;
  }

  calculateWip(simulation) {
    this.currentWip += simulation.board.getCurrentWip();
  }

  updateHistory(simulation) {
    const tasks = simulation.board.getDoneTasks(simulation.time - 60, simulation.time);
    for (let i = 0; i < tasks.length; i++) {
      this.leadTimesHistory.push({ x: simulation.time, y: tasks[i].getLeadTime() / 60 / 8 });
    }
  }

  updateCfdData(board, time) {
    if (time % (60 * 8) !== 0) return;
    const day = time / 60 / 8;
    for (let i = 0; i < board.columns.length - 1; i++) {
      this.cfdData[board.columns[i].name].push({ x: day, y: board.columns[i].tasks.length });
    }
    const lastColumnName = board.columns[board.columns.length - 1].name;
    const lastColumn = this.cfdData[lastColumnName];
    const lastDoneCount = lastColumn[lastColumn.length - 1] ? lastColumn[lastColumn.length - 1].y : 0;
    lastColumn.push({ x: day, y: board.columns[board.columns.length - 1].tasks.length + lastDoneCount });
  }
}
