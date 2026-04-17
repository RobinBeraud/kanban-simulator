let personIndex = 1;

export class Person {
  constructor(name, productivity, typeIndex) {
    this.tasksWorkingOn = [];
    this.productivityPerHour = 60;
    this.productivity = productivity;
    this.name = name;
    this.typeIndex = typeIndex;
    this.id = personIndex++;
  }

  assignTo(task) {
    this.tasksWorkingOn.push(task);
    task.peopleAssigned.push(this);
  }

  unassignFromAll() {
    for (let i = 0; i < this.tasksWorkingOn.length; i++) {
      const task = this.tasksWorkingOn[i];
      task.peopleAssigned.splice(task.peopleAssigned.indexOf(this), 1);
    }
    this.tasksWorkingOn = [];
  }

  work(ticksPerHour, time) {
    if (this.tasksWorkingOn.length === 0) return;
    const workPerTask = this.productivityPerHour / this.tasksWorkingOn.length / ticksPerHour;
    this.tasksWorkingOn.forEach(task => {
      task.work(workPerTask * (this.productivity[task.column.name] / 100), time, this);
      if (task.finished()) task.unassignPeople();
    });
  }

  isAllowedToWorkIn(columnName) {
    return this.productivity[columnName] > 0;
  }
}
