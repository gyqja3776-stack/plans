const selectedRegion = document.querySelector(".selected-region");
const planRegion = document.querySelector(".plan-region");
const regionInput = document.querySelector("#selected-region-input");
const planForm = document.querySelector(".plan-form");
const planOutput = document.querySelector(".plan-output");
const plansTableBody = document.querySelector("#plans-table-body");
const currentMapLink = document.querySelector(".plans-card .map-link");
const adminToggle = document.querySelector(".admin-toggle");
const controls = Array.from(document.querySelectorAll("[data-region]"));

const storageKey = "shibalPlans.savedPlans";
const adminCode = "admin";
let currentRegion = "";
let savedPlans = loadPlans();
let isAdmin = false;

function getNaverMapUrl(regionName) {
  return `https://map.naver.com/p/search/${encodeURIComponent(regionName)}`;
}

function loadPlans() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || [];
  } catch {
    return [];
  }
}

function savePlans() {
  localStorage.setItem(storageKey, JSON.stringify(savedPlans));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderPlansTable() {
  if (savedPlans.length === 0) {
    plansTableBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="6">저장된 약속이 아직 없어.</td>
      </tr>
    `;
    return;
  }

  plansTableBody.innerHTML = savedPlans
    .map((plan) => {
      const dateText = `${escapeHtml(plan.startDate)} ~ ${escapeHtml(plan.endDate)}`;
      const mapUrl = getNaverMapUrl(plan.region);
      const detailText = plan.details ? escapeHtml(plan.details) : "내용 없음";

      return `
        <tr data-plan-id="${plan.id}">
          <td data-label="지역">${escapeHtml(plan.region)}</td>
          <td data-label="날짜">${dateText}</td>
          <td data-label="계획자">${escapeHtml(plan.planner)}</td>
          <td data-label="내용"><div class="plan-detail">${detailText}</div></td>
          <td data-label="지도"><a href="${mapUrl}" target="_blank" rel="noreferrer">열기</a></td>
          <td class="admin-only" data-label="관리">
            <button class="delete-plan" type="button" data-delete-id="${plan.id}">삭제</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function selectRegion(regionName) {
  currentRegion = regionName;
  regionInput.value = regionName;

  controls.forEach((control) => {
    control.classList.toggle("is-selected", control.dataset.region === regionName);
  });

  const mapUrl = getNaverMapUrl(regionName);
  currentMapLink.href = mapUrl;
  currentMapLink.classList.remove("is-disabled");
  currentMapLink.removeAttribute("aria-disabled");

  selectedRegion.innerHTML = `<strong>${regionName}</strong> selected. <a href="${mapUrl}" target="_blank" rel="noreferrer">네이버 지도에서 열기</a>`;
  planRegion.innerHTML = `<strong>${regionName}</strong> 약속을 작성 중이야.`;
  planOutput.textContent = "";
  document.querySelector("#plan-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

controls.forEach((control) => {
  control.addEventListener("click", () => {
    selectRegion(control.dataset.region);
  });
});

adminToggle.addEventListener("click", () => {
  if (isAdmin) {
    isAdmin = false;
    document.body.classList.remove("is-admin");
    adminToggle.classList.remove("is-active");
    adminToggle.textContent = "관리자";
    return;
  }

  const code = window.prompt("관리자 코드를 입력해줘.");

  if (code !== adminCode) {
    planOutput.textContent = "관리자 코드가 맞지 않아.";
    return;
  }

  isAdmin = true;
  document.body.classList.add("is-admin");
  adminToggle.classList.add("is-active");
  adminToggle.textContent = "관리자 ON";
  planOutput.textContent = "관리자 모드가 켜졌어.";
});

plansTableBody.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");

  if (!deleteButton || !isAdmin) {
    return;
  }

  const planId = Number(deleteButton.dataset.deleteId);
  savedPlans = savedPlans.filter((plan) => plan.id !== planId);
  savePlans();
  renderPlansTable();
  planOutput.textContent = "약속을 삭제했어.";
});

planForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(planForm);
  const startDate = formData.get("startDate");
  const endDate = formData.get("endDate");
  const planner = formData.get("planner").trim();
  const details = formData.get("details").trim();

  if (!currentRegion) {
    planOutput.textContent = "지역을 먼저 선택해줘.";
    return;
  }

  if (startDate > endDate) {
    planOutput.textContent = "도착일은 출발일보다 빠를 수 없어.";
    return;
  }

  const plan = {
    id: Date.now(),
    region: currentRegion,
    startDate,
    endDate,
    planner,
    details,
  };

  savedPlans = [plan, ...savedPlans];
  savePlans();
  renderPlansTable();

  planOutput.innerHTML = `<strong>${planner}</strong>님이 만든 <strong>${currentRegion}</strong> 약속이 저장됐어. (${startDate} ~ ${endDate})`;
});

planForm.addEventListener("reset", () => {
  planOutput.textContent = "";
});

renderPlansTable();
