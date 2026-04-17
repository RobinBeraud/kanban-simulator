// Pool of realistic French technical task names
const TASK_NAMES = [
  // Analyse & conception
  'Analyser besoins auth',     'Rédiger spécs API',         'Étude faisabilité cache',
  'Atelier DDD domaine',       'Modéliser base données',    'Cartographier flux données',
  'Définir contrats API',      'Analyser logs erreurs',     'Cadrer module factures',
  'Documenter architecture',   'Spike Redis vs Memcached',  'Revue dette technique',
  // Développement — features
  'Implémenter login OAuth',   'Créer endpoint /users',     'Migrer vers PostgreSQL',
  'Intégrer passerelle paiement', 'Développer export CSV',  'Coder dashboard admin',
  'Ajouter pagination API',    'Implémenter file messages', 'Créer service notification',
  'Gérer upload fichiers S3',  'Écrire worker async',       'Synchroniser calendrier',
  'Générer PDF factures',      'Ajouter recherche full-text', 'Connecter SSO SAML',
  'Implémenter panier achat',  'Module gestion des droits', 'Intégrer webhook Stripe',
  // Développement — corrections
  'Corriger bug timeout session', 'Réparer calcul TVA',     'Fixer race condition Redis',
  'Résoudre memory leak Node', 'Corriger tri colonne date', 'Déboguer webhook Stripe',
  'Corriger CORS preflight',   'Réparer import CSV',        'Fixer pagination offset',
  'Corriger regex validation', 'Résoudre conflit migration','Réparer refresh token',
  // Refactoring & dette
  'Refactoriser module auth',  'Extraire service email',    'Config en variables env',
  'Supprimer code dupliqué',   'Normaliser gestion erreurs','Migrer vers TypeScript',
  'Découpler services',        'Nettoyer dépendances npm',  'Réorganiser arborescence',
  // Performance & sécurité
  'Optimiser requêtes N+1',    'Indexer colonnes SQL',      'Activer compression gzip',
  'Mettre en cache requêtes',  'Réduire bundle webpack',    'Lazy-loading composants',
  'Ajouter rate limiting',     'Chiffrer données sensibles','Patcher dépendance CVE',
  'Configurer HTTPS strict',   'Activer CSP headers',       'Audit permissions RBAC',
  // Tests
  'Tests unitaires module auth','Tests intégration API',   'Tests e2e parcours achat',
  'Couvrir module paiement',   'Tests de performance',      'Tests régression facturation',
  'Tester cas limites import', 'Tests snapshot composants', 'Tests contrat API',
  // Déploiement & ops
  'Déployer en staging',       'Mettre à jour Kubernetes',  'Configurer pipeline CI/CD',
  'Provisionner base prod',    'Déployer feature flag',     'Monitorer déploiement',
  'Migrer données production', 'Installer SonarQube',       'Configurer alertes Datadog',
  'Intégrer OpenTelemetry',    'Mise à jour librairies',    'Archiver logs anciens',
];

export class Task {
  constructor(taskId, time, size, warmupTime, value) {
    this.id = 'Task' + taskId;
    this.label = TASK_NAMES[(taskId - 1) % TASK_NAMES.length];
    this.created = time;
    this.size = { ...size };
    this.originalSize = { ...size };
    this.column = null;
    this.peopleAssigned = [];
    this.arrivalTime = {};
    this.value = value;
    this.value.task = this;
    this.touchCounter = 0;
    this.lastTouchedTime = -1;
    this.warmupTime = warmupTime;
    this.peopleWarmingUp = {};
    this.expedite = false;    // tâche urgente : priorité absolue
    this.blocked = false;     // tâche bloquée : personne ne peut travailler dessus
    this.blockedUntil = null; // temps simulé de déblocage automatique
  }

  finished(column) {
    if (!column) column = this.column;
    return this.size[column.name] <= 0 || !this.size[column.name];
  }

  getRemainingWork() {
    let sizeSummed = 0;
    Object.keys(this.size).forEach(key => {
      sizeSummed += Math.max(0, this.size[key]);
    });
    return sizeSummed;
  }

  work(amount, time, person) {
    if (time !== this.lastTouchedTime) {
      this.touchCounter++;
      this.lastTouchedTime = time;
      Object.keys(this.peopleWarmingUp).forEach(warmingUpPerson => {
        let contains = false;
        for (let i = 0; i < this.peopleAssigned.length; i++) {
          if (this.peopleAssigned[i].id == warmingUpPerson) {
            contains = true;
            break;
          }
        }
        if (!contains) delete this.peopleWarmingUp[warmingUpPerson];
      });
    }
    let warmingCount = this.peopleWarmingUp[person.id];
    if (warmingCount === undefined) warmingCount = this.warmupTime;
    if (warmingCount > 0) {
      this.peopleWarmingUp[person.id] = warmingCount -= amount;
    } else {
      this.size[this.column.name] -= amount;
    }
  }

  unassignPeople() {
    this.peopleAssigned.forEach(person => {
      person.tasksWorkingOn.splice(person.tasksWorkingOn.indexOf(this), 1);
    });
    this.peopleAssigned = [];
  }

  getLeadTime() {
    return this.arrivalTime[this.column.name] - this.created;
  }

  getTouchCount() {
    return this.touchCounter;
  }
}
