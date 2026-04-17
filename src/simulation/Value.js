export class Value {
  constructor(start, durationInDays, valuePerDay) {
    this.start = start;
    this.end = this.start + durationInDays * 8 * 60;
    this.valuePerDay = valuePerDay;
    this.task = null; // set externally after construction
  }

  costOfDelay(now, avgLeadTime) {
    let effort;
    if (this.task.column.isFirstColumn()) {
      effort = avgLeadTime * 8 * 60 || this.task.getRemainingWork();
    } else {
      effort = this.task.getRemainingWork();
    }
    if (now + effort > this.start && now + effort < this.end) {
      return this.valuePerDay;
    }
    return 0;
  }

  remainingValue(now) {
    return Math.max(0, Math.floor((this.end - Math.max(now, this.start)) / 8)) * this.valuePerDay;
  }

  currentDailyValue(now) {
    if (now > this.start && now < this.end) {
      return this.valuePerDay;
    }
    return 0;
  }

  totalValue() {
    return Math.floor((this.end - this.start) / 8) * this.valuePerDay;
  }
}
