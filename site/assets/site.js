const page = document.body;
const suffix = document.documentElement.lang === "ko" ? "-ko.html" : ".html";
const languageLink = document.querySelector(".languages a[hreflang]");
const translatedPage = languageLink.getAttribute("href");

// Keep cached and freshly published lists consistent during content updates.
function arrangePublicationYears() {
  const groups=[...document.querySelectorAll('.paper-group[data-group="first"], .paper-group[data-group="co"]')];
  let number=groups.reduce((n,group)=>n+group.querySelectorAll('.paper').length,0);
  for(const group of groups){
    const list=group.querySelector('ol');
    const papers=[...list.querySelectorAll('.paper')];
    for(const paper of papers)paper.dataset.citationYear ||= paper.querySelector('.paper-year')?.textContent.trim() || '';
    const year=paper=>paper.dataset.citationYear;
    papers.sort((a,b)=>Number(year(b))-Number(year(a)));
    papers.forEach((paper,i)=>{
      const yearStart=i===0||year(paper)!==year(papers[i-1]);
      paper.classList.toggle('year-start',yearStart);
      paper.querySelectorAll('.paper-year, .paper-year-heading').forEach(label=>label.remove());
      if(yearStart){
        const heading=document.createElement('div');
        heading.className='paper-year-heading';
        heading.textContent=year(paper);
        paper.prepend(heading);
      }
      paper.querySelector('.paper-number').textContent='['+number--+']';
      list.append(paper);
    });
  }
}
arrangePublicationYears();

function syncLanguage(view = "all") {
  const hash = location.hash.slice(1);
  const section = document.getElementById(hash) ? hash : "";
  const target = new URL(translatedPage, location.href);
  if (view === "all") target.searchParams.delete("view"); else target.searchParams.set("view", view);
  target.hash = section;
  languageLink.setAttribute("href", target.href);
}

function openOldBookmark() {
  const hash = location.hash;
  if (page.classList.contains("page-home")) {
    if (hash === "#profile") {
      location.replace("#about");
      return;
    }
    const old = {
      "#research": ["research", ""], "#publications": ["publications", ""],
      "#presentations": ["presentations", ""], "#awards": ["awards", ""],
      "#metastability": ["research", "#phase-boundary"], "#maraging": ["research", "#maraging-design"],
      "#diffraction": ["research", "#partial-diffraction"]
    };
    if (old[hash]) {
      const [route, section] = old[hash];
      location.replace(route + suffix + section);
    }
  } else if (page.classList.contains("page-profile") && (hash === "#awards" || hash === "#fellowship")) {
    location.replace("awards" + suffix + (hash === "#awards" ? "#scientific" : hash));
  }
}

function setUpResearchTabs(list) {
  const tabs = Array.from(list.querySelectorAll("a[aria-controls]"));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
  const entryTab = tabs.find(tab => tab.hasAttribute("aria-current")) || tabs[0];
  const entryPath = location.pathname;
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", list.closest("nav").getAttribute("aria-label"));
  tabs.forEach((tab, index) => {
    tab.setAttribute("role", "tab");
    tab.removeAttribute("aria-current");
    const panel = panels[index];
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  });

  function show(active, target) {
    tabs.forEach((tab, index) => {
      const selected = tab === active;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
    const section = target && target.id !== active.getAttribute("aria-controls") ? "#" + target.id : "";
    languageLink.setAttribute("href", active.dataset.alternate + section);
  }

  function restoreLocation() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target && target.closest(".research-area");
    const byPath = tabs.find(tab => tab.pathname === location.pathname);
    const fallback = location.pathname === entryPath ? entryTab : tabs[0];
    const active = panel ? tabs[panels.indexOf(panel)] : byPath || fallback;
    show(active, panel ? target : null);
    // A bookmarked study may have been in a hidden panel when the browser first looked for it.
    if (panel && target !== panel) target.scrollIntoView();
  }

  function activate(tab) {
    if (tab.getAttribute("aria-selected") === "true") return;
    const next = location.protocol === "file:" ? "#" + tab.getAttribute("aria-controls") : tab.href;
    history.pushState(null, "", next);
    show(tab, null);
  }

  list.addEventListener("click", event => {
    const tab = event.target.closest("a[role='tab']");
    if (!tab || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    activate(tab);
  });
  list.addEventListener("keydown", event => {
    const index = tabs.indexOf(event.target);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    let next;
    switch (event.key) {
      case "ArrowLeft": next = tabs[(index + tabs.length - 1) % tabs.length]; break;
      case "ArrowRight": next = tabs[(index + 1) % tabs.length]; break;
      case "Home": next = tabs[0]; break;
      case "End": next = tabs[tabs.length - 1]; break;
      case " ": next = tabs[index]; break;
      default: return;
    }
    event.preventDefault();
    next.focus({preventScroll: true});
    activate(next);
  });
  window.addEventListener("popstate", restoreLocation);
  window.addEventListener("hashchange", restoreLocation);
  restoreLocation();
}

function setUpFilter(select) {
  const groups = Array.from(document.querySelectorAll("[data-group]"));
  const valid = new Set(Array.from(select.options, option => option.value));

  function displayLocation() {
    const url = new URL(location.href);
    const localView = /^#view-(all|first|co|review)$/.exec(url.hash);
    const requested = localView ? localView[1] : url.searchParams.get("view");
    if (requested === "selected") {
      location.replace((document.documentElement.lang === "ko" ? "ko" : "index") + ".html#selected-publications");
      return;
    }
    const view = valid.has(requested) ? requested : "all";
    select.value = view;
    for (const group of groups) group.hidden = view !== "all" && group.dataset.group !== view;
    syncLanguage(view);
  }

  select.addEventListener("change", () => {
    const view = select.value;
    if (location.protocol === "file:") {
      history.pushState(null, "", "#view-" + view);
    } else {
      const url = new URL(location.href);
      if (view === "all") url.searchParams.delete("view");
      else url.searchParams.set("view", view);
      url.hash = "";
      history.pushState(null, "", url);
    }
    displayLocation();
  });
  select.parentElement.hidden = false;
  window.addEventListener("popstate", displayLocation);
  window.addEventListener("hashchange", displayLocation);
  displayLocation();
}

function setUpPresentationFilter(select) {
  const entries = Array.from(document.querySelectorAll("[data-presentation-type]"));
  const years = Array.from(document.querySelectorAll(".presentation-year"));
  const valid = new Set(Array.from(select.options, option => option.value));

  function displayLocation() {
    const url = new URL(location.href);
    const localType = /^#type-(all|invited|oral|poster)$/.exec(url.hash);
    const requested = localType ? localType[1] : url.searchParams.get("type");
    const type = valid.has(requested) ? requested : "all";
    select.value = type;
    entries.forEach(entry => { entry.hidden = type !== "all" && entry.dataset.presentationType !== type; });
    years.forEach(year => { year.hidden = !year.querySelector("li:not([hidden])"); });
    const anchor = !localType && document.getElementById(url.hash.slice(1)) ? url.hash : "";
    const target = new URL(translatedPage, location.href);
    if (type === "all") target.searchParams.delete("type"); else target.searchParams.set("type", type);
    target.hash = anchor;
    languageLink.setAttribute("href", target.href);
  }

  select.addEventListener("change", () => {
    if (location.protocol === "file:") {
      history.pushState(null, "", "#type-" + select.value);
    } else {
      const url = new URL(location.href);
      if (select.value === "all") url.searchParams.delete("type");
      else url.searchParams.set("type", select.value);
      url.hash = "";
      history.pushState(null, "", url);
    }
    displayLocation();
  });
  select.parentElement.hidden = false;
  window.addEventListener("popstate", displayLocation);
  window.addEventListener("hashchange", displayLocation);
  displayLocation();
}

function setUpFigureViewer(dialog) {
  if (!dialog || typeof dialog.showModal !== "function") return;
  page.classList.add("figures-zoomable");
  const stage = dialog.querySelector(".figure-stage");
  const sizeButton = dialog.querySelector(".figure-size");
  const closeButton = dialog.querySelector(".figure-close");
  const title = dialog.querySelector("h2");
  let opener;

  function setActualSize(actual) {
    stage.classList.toggle("is-native", actual);
    sizeButton.setAttribute("aria-pressed", String(actual));
    stage.scrollTo(0, 0);
  }

  function updateSizeButton() {
    const image = stage.firstElementChild;
    if (!dialog.open || !image || !image.naturalWidth) return;
    if (stage.classList.contains("is-native")) return;
    sizeButton.hidden = image.clientWidth >= image.naturalWidth && image.clientHeight >= image.naturalHeight;
  }

  function openFigure(link) {
    opener = link;
    const source = link.querySelector("img");
    const image = source.cloneNode();
    image.loading = "eager";
    image.addEventListener("load", updateSizeButton, {once: true});
    stage.replaceChildren(image);
    title.textContent = link.dataset.imageTitle || source.alt;
    sizeButton.hidden = true;
    setActualSize(false);
    dialog.showModal();
    updateSizeButton();
  }

  document.querySelectorAll("[data-image-viewer]").forEach(link => link.setAttribute("aria-haspopup", "dialog"));
  document.addEventListener("click", event => {
    const control = event.target.closest("[data-image-viewer]");
    if (!control || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    openFigure(control);
  });
  sizeButton.addEventListener("click", () => setActualSize(sizeButton.getAttribute("aria-pressed") !== "true"));
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => opener.focus({preventScroll: true}));
  window.addEventListener("resize", updateSizeButton);
  window.addEventListener("popstate", () => { if (dialog.open) dialog.close(); });
}

function setUpPortraitSwitch(button) {
  if (!button) return;
  const front = button.querySelector('.portrait-primary');
  const back = button.querySelector('.portrait-alternate');
  button.addEventListener('click', () => {
    const flipped = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(flipped));
    button.setAttribute('aria-label', flipped ? button.dataset.showFront : button.dataset.showBack);
    front.setAttribute('aria-hidden', String(flipped));
    back.setAttribute('aria-hidden', String(!flipped));
  });
}

openOldBookmark();
setUpPortraitSwitch(document.querySelector('[data-portrait-switch]'));
const authorFilter = document.getElementById("author-filter");
const presentationFilter = document.getElementById("presentation-filter");
const researchTabs = document.querySelector("[data-research-tabs]");
if (authorFilter) {
  setUpFilter(authorFilter);
} else if (presentationFilter) {
  setUpPresentationFilter(presentationFilter);
} else if (researchTabs) {
  setUpResearchTabs(researchTabs);
} else {
  syncLanguage();
  window.addEventListener("hashchange", () => {
    openOldBookmark();
    syncLanguage();
  });
}
setUpFigureViewer(document.querySelector(".figure-dialog"));
