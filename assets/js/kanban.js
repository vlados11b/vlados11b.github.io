const STORAGE_KEY = "vladospro_skill_kanban_v1";

const STATUSES = {
  PLANNED: "Planuojama",
  LEARNING: "Mokomasi",
  DONE: "Atlikta"
};

/**
 * Pradinis įgūdžių masyvas (7 įgūdžiai, kiekvieno XP tarp 20–80, bendra visų įgūdžių suma = 435 XP,
 * o startinė „Atlikta“ įgūdžių XP suma = 365 XP -> 4 lygis, rangas „Profesionalas“).
 */
const INITIAL_SKILLS = [
  { id: "html-css", title: "HTML5 & CSS3", status: STATUSES.DONE, xp: 80 },
  { id: "js-node", title: "JavaScript & Node.js", status: STATUSES.DONE, xp: 75 },
  { id: "linux-admin", title: "Linux administravimas", status: STATUSES.DONE, xp: 70 },
  { id: "python-auto", title: "Python automatizavimas", status: STATUSES.DONE, xp: 60 },
  { id: "plc-scada", title: "PLC & SCADA pagrindai", status: STATUSES.DONE, xp: 80 },
  { id: "docker-cicd", title: "Docker & CI/CD", status: STATUSES.LEARNING, xp: 40 },
  { id: "modbus-mqtt", title: "Modbus / MQTT IoT", status: STATUSES.PLANNED, xp: 30 }
];

let skills = [];

/**
 * Nustato lygį, rangą ir progreso ribas pagal patirties taškus (XP):
 * 1 lygis: 0–49 XP -> Pradedantysis
 * 2 lygis: 50–149 XP -> Praktikantas
 * 3 lygis: 150–299 XP -> Specialistas
 * 4 lygis: >=300 XP -> Profesionalas
 */
function getLevelInfo(xp) {
  if (xp < 50) {
    return {
      level: 1,
      rank: "Pradedantysis",
      minXp: 0,
      maxXp: 50,
      isMaxLevel: false
    };
  }
  if (xp < 150) {
    return {
      level: 2,
      rank: "Praktikantas",
      minXp: 50,
      maxXp: 150,
      isMaxLevel: false
    };
  }
  if (xp < 300) {
    return {
      level: 3,
      rank: "Specialistas",
      minXp: 150,
      maxXp: 300,
      isMaxLevel: false
    };
  }
  return {
    level: 4,
    rank: "Profesionalas",
    minXp: 300,
    maxXp: 300,
    isMaxLevel: true
  };
}

/**
 * Užkrauna įgūdžių būsenas iš naršyklės Local Storage arba naudoja pradines masyvo reikšmes.
 */
function loadSkillsState() {
  const defaultSkills = INITIAL_SKILLS.map((item) => ({ ...item }));

  try {
    const rawSaved = localStorage.getItem(STORAGE_KEY);
    if (!rawSaved) {
      return defaultSkills;
    }

    const parsedSaved = JSON.parse(rawSaved);
    if (!Array.isArray(parsedSaved)) {
      return defaultSkills;
    }

    const statusMap = new Map(
      parsedSaved.map((item) => [item.id, item.status])
    );
    const validStatuses = new Set(Object.values(STATUSES));

    return defaultSkills.map((skill) => {
      const savedStatus = statusMap.get(skill.id);
      return {
        ...skill,
        status: validStatuses.has(savedStatus) ? savedStatus : skill.status
      };
    });
  } catch (error) {
    return defaultSkills;
  }
}

/**
 * Išsaugo dabartines įgūdžių būsenas į Local Storage.
 */
function saveSkillsState() {
  try {
    const payload = skills.map(({ id, status }) => ({ id, status }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    // Ignoruojame saugyklos klaidas ribotose naršyklės sesijose
  }
}

/**
 * Apskaičiuoja XP sumą (tik „Atlikta“ būsenos), lygį, rangą, progreso % ir statistiką.
 */
function calculateProgressMetrics() {
  const totalSkills = skills.length;
  const doneSkillsList = skills.filter((skill) => skill.status === STATUSES.DONE);
  const doneSkillsCount = doneSkillsList.length;

  const totalXp = doneSkillsList.reduce((sum, skill) => sum + Number(skill.xp || 0), 0);
  const levelInfo = getLevelInfo(totalXp);

  let progressPercent = 100;
  let progressLabel = `Maksimalus lygis (${levelInfo.level} lygis, ≥300 XP)`;

  if (!levelInfo.isMaxLevel) {
    const span = levelInfo.maxXp - levelInfo.minXp;
    const currentInLevel = totalXp - levelInfo.minXp;
    progressPercent = Math.max(0, Math.min(100, Math.round((currentInLevel / span) * 100)));
    progressLabel = `${progressPercent}% iki ${levelInfo.level + 1} lygio (${totalXp} / ${levelInfo.maxXp} XP)`;
  }

  const donePercent = totalSkills > 0
    ? Math.round((doneSkillsCount / totalSkills) * 100)
    : 0;

  return {
    totalXp,
    level: levelInfo.level,
    rank: levelInfo.rank,
    progressPercent,
    progressLabel,
    totalSkills,
    doneSkillsCount,
    donePercent
  };
}

/**
 * Atnaujina patirties taškų progreso juostą.
 */
function renderProgressBar(metrics) {
  const fillEl = document.getElementById("xp-progress-fill");
  const textEl = document.getElementById("xp-progress-text");
  const trackEl = fillEl ? fillEl.parentElement : null;

  if (fillEl) {
    fillEl.style.width = `${metrics.progressPercent}%`;
  }
  if (trackEl) {
    trackEl.setAttribute("aria-valuenow", String(metrics.progressPercent));
  }
  if (textEl) {
    textEl.textContent = metrics.progressLabel;
  }
}

/**
 * Atnaujina XP, lygio, rango ir įgūdžių pažangos statistikos sritis.
 */
function renderStatistics(metrics) {
  const xpEl = document.getElementById("xp-value");
  const levelEl = document.getElementById("level-value");
  const rankEl = document.getElementById("rank-value");
  const summaryXpEl = document.getElementById("summary-xp");
  const summaryTotalEl = document.getElementById("summary-total");
  const statTotalEl = document.getElementById("stat-total-skills");
  const statDoneEl = document.getElementById("stat-done-skills");
  const statPercentEl = document.getElementById("stat-done-percent");

  if (xpEl) xpEl.textContent = `${metrics.totalXp} XP`;
  if (levelEl) levelEl.textContent = `${metrics.level} lygis`;
  if (rankEl) rankEl.textContent = metrics.rank;
  if (summaryXpEl) summaryXpEl.textContent = `${metrics.totalXp} XP`;
  if (summaryTotalEl) summaryTotalEl.textContent = String(metrics.totalSkills);
  if (statTotalEl) statTotalEl.textContent = String(metrics.totalSkills);
  if (statDoneEl) statDoneEl.textContent = String(metrics.doneSkillsCount);
  if (statPercentEl) statPercentEl.textContent = `${metrics.donePercent}%`;
}

/**
 * Sukuria vienos įgūdžio kortelės DOM elementą.
 */
function createSkillCardElement(skill) {
  const card = document.createElement("article");
  card.className = "skill-card";
  card.dataset.skillId = skill.id;

  const topRow = document.createElement("div");
  topRow.className = "skill-card-top";

  const titleEl = document.createElement("h4");
  titleEl.className = "skill-title";
  titleEl.textContent = skill.title;

  const xpBadge = document.createElement("span");
  xpBadge.className = "skill-xp";
  xpBadge.textContent = `${skill.xp} XP`;

  topRow.appendChild(titleEl);
  topRow.appendChild(xpBadge);

  const controlsRow = document.createElement("div");
  controlsRow.className = "skill-card-controls";

  const labelEl = document.createElement("label");
  labelEl.className = "skill-status";
  labelEl.setAttribute("for", `status-${skill.id}`);
  labelEl.textContent = "Būsena:";

  const selectEl = document.createElement("select");
  selectEl.id = `status-${skill.id}`;
  selectEl.className = "skill-status-select";
  selectEl.setAttribute("aria-label", `${skill.title} būsena`);

  Object.values(STATUSES).forEach((statusOption) => {
    const optionEl = document.createElement("option");
    optionEl.value = statusOption;
    optionEl.textContent = statusOption;
    if (skill.status === statusOption) {
      optionEl.selected = true;
    }
    selectEl.appendChild(optionEl);
  });

  selectEl.addEventListener("change", (event) => {
    handleStatusChange(skill.id, event.target.value);
  });

  controlsRow.appendChild(labelEl);
  controlsRow.appendChild(selectEl);

  card.appendChild(topRow);
  card.appendChild(controlsRow);

  return card;
}

/**
 * Dinamiškai atvaizduoja įgūdžių korteles pagal būsenas („Planuojama“, „Mokomasi“, „Atlikta“)
 * ir atnaujina stulpelių skaitiklius.
 */
function renderKanbanBoard() {
  const lists = {
    [STATUSES.PLANNED]: document.getElementById("planned-list"),
    [STATUSES.LEARNING]: document.getElementById("learning-list"),
    [STATUSES.DONE]: document.getElementById("done-list")
  };

  const counts = {
    [STATUSES.PLANNED]: document.getElementById("count-planned"),
    [STATUSES.LEARNING]: document.getElementById("count-learning"),
    [STATUSES.DONE]: document.getElementById("count-done")
  };

  Object.values(lists).forEach((listEl) => {
    if (listEl) listEl.innerHTML = "";
  });

  const groupedCounts = {
    [STATUSES.PLANNED]: 0,
    [STATUSES.LEARNING]: 0,
    [STATUSES.DONE]: 0
  };

  skills.forEach((skill) => {
    const targetList = lists[skill.status] || lists[STATUSES.PLANNED];
    if (targetList) {
      targetList.appendChild(createSkillCardElement(skill));
    }
    if (Object.prototype.hasOwnProperty.call(groupedCounts, skill.status)) {
      groupedCounts[skill.status] += 1;
    } else {
      groupedCounts[STATUSES.PLANNED] += 1;
    }
  });

  if (counts[STATUSES.PLANNED]) counts[STATUSES.PLANNED].textContent = String(groupedCounts[STATUSES.PLANNED]);
  if (counts[STATUSES.LEARNING]) counts[STATUSES.LEARNING].textContent = String(groupedCounts[STATUSES.LEARNING]);
  if (counts[STATUSES.DONE]) counts[STATUSES.DONE].textContent = String(groupedCounts[STATUSES.DONE]);
}

/**
 * Sinchronizuoja visą modulį: lentą, statistiką, progreso juostą ir Local Storage.
 */
function updateModuleUI() {
  renderKanbanBoard();
  const metrics = calculateProgressMetrics();
  renderStatistics(metrics);
  renderProgressBar(metrics);
  saveSkillsState();
}

/**
 * Apdoroja įgūdžio būsenos keitimą be puslapio perkrovimo.
 */
function handleStatusChange(skillId, newStatus) {
  const targetSkill = skills.find((item) => item.id === skillId);
  if (!targetSkill) return;

  targetSkill.status = newStatus;
  updateModuleUI();
}

/**
 * Atstato pradines įgūdžių būsenas ir išvalo Local Storage įrašą.
 */
function resetKanbanState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    // Ignoruojame saugyklos klaidas
  }
  skills = INITIAL_SKILLS.map((item) => ({ ...item }));
  updateModuleUI();
}

document.addEventListener("DOMContentLoaded", () => {
  skills = loadSkillsState();
  renderKanbanBoard();

  const metrics = calculateProgressMetrics();
  renderStatistics(metrics);
  renderProgressBar(metrics);
  saveSkillsState();

  const resetBtn = document.getElementById("reset-kanban-btn");
  if (resetBtn) {
    resetBtn.addEventListener("click", resetKanbanState);
  }
});