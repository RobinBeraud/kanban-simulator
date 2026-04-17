import { Person } from './Person.js';

export class Team {
  constructor(configuration) {
    this.members = [];
    this.membersSortedBySkill = [];
    this.configuration = configuration;
    this.configuration.onChange('team', (newConfig, path, oldConfig) => this.updateTeam(newConfig, path, oldConfig));
  }

  initTeam() {
    this.recreateTeam(this.configuration.get('team'));
  }

  doWork(ticksPerHour, time) {
    this.members.forEach(person => person.work(ticksPerHour, time));
  }

  getNotWorking() {
    return this.members.filter(person => person.tasksWorkingOn.length === 0);
  }

  getPeopleAssignedToAtLeastOneTaskAndLessThan(lessThan) {
    return this.members
      .filter(person =>
        person.tasksWorkingOn.length > 0 &&
        person.tasksWorkingOn.length < lessThan &&
        person.tasksWorkingOn[0].peopleAssigned.length === 1
      )
      .sort((a, b) => a.tasksWorkingOn.length - b.tasksWorkingOn.length);
  }

  recreateTeam(newConfig) {
    for (let i = 0; i < this.members.length; i++) {
      this.members[i].unassignFromAll();
    }
    this.members = [];
    for (let i = 0; i < newConfig.length; i++) {
      for (let j = 0; j < newConfig[i].count; j++) {
        this.members.push(new Person(newConfig[i].name, newConfig[i].productivity, i));
      }
    }
    this.recreateMembersSortedBySkill();
  }

  updateTeamNamesAndCount(newConfig) {
    newConfig.forEach((memberType, index) => {
      const membersOfType = this.members.filter(member => member.typeIndex === index);
      membersOfType.forEach(member => { member.name = memberType.name; });

      if (membersOfType.length < memberType.count) {
        for (let i = 0; i < memberType.count - membersOfType.length; i++) {
          this.members.push(new Person(memberType.name, memberType.productivity, index));
        }
      } else if (membersOfType.length > memberType.count) {
        for (let i = 0; i < membersOfType.length - memberType.count; i++) {
          this.members.splice(this.members.indexOf(membersOfType[i]), 1);
          membersOfType[i].unassignFromAll();
        }
      }
    });
    this.recreateMembersSortedBySkill();
  }

  // NOTE: do not modify this algorithm — it is the core assignment ranking logic
  recreateMembersSortedBySkill() {
    this.membersSortedBySkill = [];
    const membersGroupedAndSorted = [];
    const activities = this.configuration.getActiveStates();
    for (let i = 0; i < activities.length; i++) {
      const activity = activities[i];
      const membersWithSomeProductivity = this.members.filter(person => person.productivity[activity] > 0);
      membersWithSomeProductivity.sort((a, b) => b.productivity[activity] - a.productivity[activity]);
      membersGroupedAndSorted.push(membersWithSomeProductivity);
    }
    let personWithHighestSkill;
    do {
      personWithHighestSkill = null;
      let skillGroupIndex = null;
      membersGroupedAndSorted.forEach((skillGroup, index) => {
        if (skillGroup.length === 0) return;
        const personFromGroup = skillGroup[0];
        const activity = activities[index];
        if (personWithHighestSkill === null) {
          personWithHighestSkill = personFromGroup;
          skillGroupIndex = index;
        } else {
          if (personFromGroup.productivity[activity] >= personWithHighestSkill.productivity[activities[skillGroupIndex]]) {
            personWithHighestSkill = personFromGroup;
            skillGroupIndex = index;
          }
        }
      });
      if (personWithHighestSkill) {
        this.membersSortedBySkill.push({
          person: personWithHighestSkill,
          activity: activities[skillGroupIndex],
          activityIndex: skillGroupIndex,
        });
        membersGroupedAndSorted[skillGroupIndex].shift();
      }
    } while (personWithHighestSkill !== null);
  }

  updateTeam(newConfig, path, oldConfig) {
    if (!equalProductivities(newConfig, oldConfig)) {
      this.recreateTeam(newConfig);
    } else {
      this.updateTeamNamesAndCount(newConfig);
    }
  }
}

function equalProductivities(config1, config2) {
  if (config1.length !== config2.length) return false;
  return config1.every((memberType, index) => {
    const keys = Object.keys(memberType.productivity);
    return keys.every(key => memberType.productivity[key] === config2[index].productivity[key]);
  });
}
