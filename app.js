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
const supabaseConfig = window.SHIBAL_SUPABASE || {};
const hasSupabase =
  supabaseConfig.url &&
  supabaseConfig.anonKey &&
  !supabaseConfig.url.includes("YOUR_SUPABASE") &&
  !supabaseConfig.anonKey.includes("YOUR_SUPABASE");

let currentRegion = "";
let savedPlans = [];
let isAdmin = false;

function getNaverMapUrl(regionName) {
  return `https://map.naver.com/p/search/${encodeURIComponent(regionName)}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizePlan(plan) {
  return {
    id: plan.id,
    region: plan.region,
    startDate: plan.startDate || plan.start_date,
    endDate: plan.endDate || plan.end_date,
    planner: plan.planner,
    details: plan.details || "",
    placeName: plan.placeName || plan.place_name || "",
    placeUrl: plan.placeUrl || plan.place_url || "",
  };
}

function getLocalPlans() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || [];
  } catch {
    return [];
  }
}

function saveLocalPlans() {
  localStorage.setItem(storageKey, JSON.stringify(savedPlans));
}

async function supabaseRequest(path, options = {}) {
  const response = await fetch(`${supabaseConfig.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: supabaseConfig.anonKey,
      Authorization: `Bearer ${supabaseConfig.anonKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Supabase ${response.status}: ${message || response.statusText}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

async function loadPlans() {
  if (!hasSupabase) {
    savedPlans = getLocalPlans().map(normalizePlan);
    renderPlansTable();
    planOutput.textContent = "Supabase 설정 전이라 이 브라우저에만 임시 저장돼.";
    return;
  }

  try {
    const data = await supabaseRequest("plans?select=*&order=created_at.desc");
    savedPlans = data.map(normalizePlan);
    renderPlansTable();
  } catch (error) {
    console.error(error);
    savedPlans = [];
    renderPlansTable();
    planOutput.textContent = `약속 목록을 불러오지 못했어. ${error.message}`;
  }
}

async function createPlan(plan) {
  if (!hasSupabase) {
    savedPlans = [plan, ...savedPlans];
    saveLocalPlans();
    return plan;
  }

  const rows = await supabaseRequest("plans", {
    method: "POST",
    headers: {
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      region: plan.region,
      start_date: plan.startDate,
      end_date: plan.endDate,
      planner: plan.planner,
      details: plan.details,
      place_name: plan.placeName,
      place_url: plan.placeUrl,
    }),
  });

  return normalizePlan(rows[0]);
}

async function deletePlan(planId) {
  if (!hasSupabase) {
    savedPlans = savedPlans.filter((plan) => String(plan.id) !== String(planId));
    saveLocalPlans();
    return;
  }

  await supabaseRequest(`plans?id=eq.${encodeURIComponent(planId)}`, {
    method: "DELETE",
  });
}

function renderPlansTable() {
  if (savedPlans.length === 0) {
    plansTableBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">저장된 약속이 아직 없어.</td>
      </tr>
    `;
    return;
  }

  plansTableBody.innerHTML = savedPlans
    .map((rawPlan) => {
      const plan = normalizePlan(rawPlan);
      const dateText = `${escapeHtml(plan.startDate)} ~ ${escapeHtml(plan.endDate)}`;
      const mapUrl = getNaverMapUrl(plan.region);
      const detailText = plan.details ? escapeHtml(plan.details) : "내용 없음";
      const placePreview =
        plan.placeUrl || plan.placeName
          ? `
            <a class="place-preview" href="${escapeHtml(plan.placeUrl || mapUrl)}" target="_blank" rel="noreferrer">
              <span class="place-preview-kicker">Naver Place</span>
              <strong>${escapeHtml(plan.placeName || "장소 링크")}</strong>
              <span>${escapeHtml(plan.placeUrl ? "플레이스 열기" : "지역 지도에서 찾기")}</span>
            </a>
          `
          : `<span class="muted-cell">없음</span>`;

      return `
        <tr data-plan-id="${escapeHtml(plan.id)}">
          <td data-label="지역">${escapeHtml(plan.region)}</td>
          <td data-label="날짜">${dateText}</td>
          <td data-label="계획자">${escapeHtml(plan.planner)}</td>
          <td data-label="내용"><div class="plan-detail">${detailText}</div></td>
          <td data-label="장소">${placePreview}</td>
          <td data-label="지도"><a href="${mapUrl}" target="_blank" rel="noreferrer">열기</a></td>
          <td class="admin-only" data-label="관리">
            <button class="delete-plan" type="button" data-delete-id="${escapeHtml(plan.id)}">삭제</button>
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

plansTableBody.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");

  if (!deleteButton || !isAdmin) {
    return;
  }

  const planId = deleteButton.dataset.deleteId;

  try {
    await deletePlan(planId);
    savedPlans = savedPlans.filter((plan) => String(plan.id) !== String(planId));
    renderPlansTable();
    planOutput.textContent = "약속을 삭제했어.";
  } catch (error) {
    console.error(error);
    planOutput.textContent = `약속을 삭제하지 못했어. ${error.message}`;
  }
});

planForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(planForm);
  const startDate = formData.get("startDate");
  const endDate = formData.get("endDate");
  const planner = formData.get("planner").trim();
  const details = formData.get("details").trim();
  const placeName = formData.get("placeName").trim();
  const placeUrl = formData.get("placeUrl").trim();

  if (!currentRegion) {
    planOutput.textContent = "지역을 먼저 선택해줘.";
    return;
  }

  if (startDate > endDate) {
    planOutput.textContent = "도착일은 출발일보다 빠를 수 없어.";
    return;
  }

  const plan = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now(),
    region: currentRegion,
    startDate,
    endDate,
    planner,
    details,
    placeName,
    placeUrl,
  };

  try {
    const createdPlan = await createPlan(plan);
    savedPlans = [createdPlan, ...savedPlans.filter((item) => item.id !== createdPlan.id)];
    renderPlansTable();
    planOutput.innerHTML = `<strong>${escapeHtml(planner)}</strong>님이 만든 <strong>${escapeHtml(currentRegion)}</strong> 약속이 저장됐어. (${escapeHtml(startDate)} ~ ${escapeHtml(endDate)})`;
    planForm.reset();
  } catch (error) {
    console.error(error);
    planOutput.textContent = `약속을 저장하지 못했어. ${error.message}`;
  }
});

planForm.addEventListener("reset", () => {
  planOutput.textContent = "";
});

loadPlans();
