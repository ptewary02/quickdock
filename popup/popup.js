(() => {
  "use strict";

  const STORAGE_KEY = "quickdock_data";
  const SECTION_ORDER = ["profile", "project", "other"];
  const SECTION_TITLES = {
    profile: "Profiles & Resume",
    project: "Projects",
    other: "Other Links"
  };

  const PRESETS = [
    { key: "linkedin", label: "LinkedIn", category: "profile", placeholder: "https://linkedin.com/in/your-id" },
    { key: "github", label: "GitHub", category: "profile", placeholder: "https://github.com/your-username" },
    { key: "resume", label: "Resume (PDF)", category: "profile", placeholder: "https://drive.google.com/file/d/..." },
    { key: "portfolio", label: "Portfolio", category: "profile", placeholder: "https://yourname.dev" },
    { key: "email", label: "Email", category: "other", placeholder: "you@example.com" },
    { key: "leetcode", label: "LeetCode", category: "other", placeholder: "https://leetcode.com/u/your-id" },
    { key: "project", label: "Project", category: "project", placeholder: "https://github.com/you/project" }
  ];

  // Minimal safe SVG path definitions (all static, never user-supplied).
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PLATFORM_ICONS = {
    linkedin: (svg) => {
      svg.appendChild(svgEl("rect", { x: "3", y: "3", width: "18", height: "18", rx: "3" }));
      svg.appendChild(svgEl("path", { d: "M8 11v5M8 8v.01M12 16v-5M16 16v-3a2 2 0 0 0-4 0" }));
    },
    github: (svg) => {
      svg.appendChild(
        svgEl("path", {
          d: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"
        })
      );
      svg.appendChild(svgEl("path", { d: "M9 18c-4.51 2-5-2-7-2" }));
    },
    resume: (svg) => {
      svg.appendChild(svgEl("path", { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" }));
      svg.appendChild(svgEl("path", { d: "M14 2v6h6M8 13h8M8 17h5" }));
    },
    portfolio: (svg) => {
      svg.appendChild(svgEl("circle", { cx: "12", cy: "12", r: "9" }));
      svg.appendChild(svgEl("path", { d: "M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" }));
    },
    email: (svg) => {
      svg.appendChild(svgEl("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }));
      svg.appendChild(svgEl("path", { d: "m3 7 9 6 9-6" }));
    },
    leetcode: (svg) => {
      svg.appendChild(svgEl("path", { d: "m16 18 6-6-6-6M8 6l-6 6 6 6" }));
    },
    project: (svg) => {
      svg.appendChild(svgEl("path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }));
    },
    other: (svg) => {
      svg.appendChild(svgEl("path", { d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" }));
      svg.appendChild(svgEl("path", { d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" }));
    }
  };

  const ACTION_ICONS = {
    copy: (svg) => {
      svg.appendChild(svgEl("rect", { x: "9", y: "9", width: "13", height: "13", rx: "2" }));
      svg.appendChild(svgEl("path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }));
    },
    check: (svg) => {
      svg.appendChild(svgEl("path", { d: "M20 6 9 17l-5-5" }));
    },
    fill: (svg) => {
      svg.appendChild(svgEl("path", { d: "M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" }));
    },
    open: (svg) => {
      svg.appendChild(svgEl("path", { d: "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }));
    },
    edit: (svg) => {
      svg.appendChild(svgEl("path", { d: "M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" }));
    },
    trash: (svg) => {
      svg.appendChild(svgEl("path", { d: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" }));
    }
  };

  const state = {
    links: [],
    search: "",
    draggedId: null,
    toastTimer: null,
    undoPayload: null,
    clearArmedTimer: null,
    storageMode: "sync"
  };

  // DOM References
  const el = {
    linkCount: document.getElementById("linkCount"),
    settingsBtn: document.getElementById("settingsBtn"),
    addLinkBtn: document.getElementById("addLinkBtn"),
    searchWrap: document.getElementById("searchWrap"),
    searchInput: document.getElementById("searchInput"),
    emptyState: document.getElementById("emptyState"),
    emptyQuickChips: document.getElementById("emptyQuickChips"),
    emptyAddBtn: document.getElementById("emptyAddBtn"),
    noResults: document.getElementById("noResults"),
    noResultsQuery: document.getElementById("noResultsQuery"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    sections: document.getElementById("sections"),
    footer: document.getElementById("footer"),
    copyBundleBtn: document.getElementById("copyBundleBtn"),
    // Link modal
    linkModalBackdrop: document.getElementById("linkModalBackdrop"),
    linkModalTitle: document.getElementById("linkModalTitle"),
    closeLinkModalBtn: document.getElementById("closeLinkModalBtn"),
    cancelLinkModalBtn: document.getElementById("cancelLinkModalBtn"),
    linkForm: document.getElementById("linkForm"),
    editLinkId: document.getElementById("editLinkId"),
    modalPresets: document.getElementById("modalPresets"),
    modalPresetChips: document.getElementById("modalPresetChips"),
    linkLabel: document.getElementById("linkLabel"),
    linkUrl: document.getElementById("linkUrl"),
    linkUrlError: document.getElementById("linkUrlError"),
    linkNote: document.getElementById("linkNote"),
    saveLinkBtn: document.getElementById("saveLinkBtn"),
    // Settings modal
    settingsModalBackdrop: document.getElementById("settingsModalBackdrop"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    exportBtn: document.getElementById("exportBtn"),
    importBtn: document.getElementById("importBtn"),
    importFileInput: document.getElementById("importFileInput"),
    clearAllBtn: document.getElementById("clearAllBtn"),
    storageMeta: document.getElementById("storageMeta"),
    // Toast
    toast: document.getElementById("toast"),
    toastText: document.getElementById("toastText"),
    toastActionBtn: document.getElementById("toastActionBtn")
  };

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }

  function buildSvgIcon(iconFn, className = "icon") {
    const svg = svgEl("svg", {
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      class: className
    });
    iconFn(svg);
    return svg;
  }

  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `qd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Storage adapter: chrome.storage.sync -> chrome.storage.local -> window.localStorage.
   */
  const hasChromeStorage =
    typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

  async function loadData() {
    if (hasChromeStorage) {
      let syncObj = null;
      let localObj = null;

      try {
        const res = await chrome.storage.sync.get(STORAGE_KEY);
        if (res && res[STORAGE_KEY]) syncObj = res[STORAGE_KEY];
      } catch {
        // Ignore sync read error.
      }
      try {
        const res = await chrome.storage.local.get(STORAGE_KEY);
        if (res && res[STORAGE_KEY]) localObj = res[STORAGE_KEY];
      } catch {
        // Ignore local read error.
      }

      if (syncObj && localObj) {
        const useLocal = (localObj.updatedAt || 0) > (syncObj.updatedAt || 0);
        state.storageMode = useLocal ? "Chrome Local" : "Chrome Sync";
        return normalizeStoredData(useLocal ? localObj : syncObj);
      }
      if (syncObj) {
        state.storageMode = "Chrome Sync";
        return normalizeStoredData(syncObj);
      }
      if (localObj) {
        state.storageMode = "Chrome Local";
        return normalizeStoredData(localObj);
      }

      state.storageMode = "Chrome Sync";
      return { links: [] };
    }

    state.storageMode = "Browser Local";
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return normalizeStoredData(JSON.parse(raw));
      }
    } catch {
      // Ignore malformed JSON.
    }
    return { links: [] };
  }

  async function saveData() {
    const payload = {
      links: state.links,
      updatedAt: Date.now()
    };

    if (hasChromeStorage) {
      try {
        await chrome.storage.sync.set({ [STORAGE_KEY]: payload });
        state.storageMode = "Chrome Sync";
        return;
      } catch {
        // Sync quota exceeded or unavailable; fall back to local storage.
        await chrome.storage.local.set({ [STORAGE_KEY]: payload });
        state.storageMode = "Chrome Local";
        return;
      }
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      state.storageMode = "Browser Local";
    } catch {
      // Ignore storage quota errors in fallback mode.
    }
  }

  function normalizeStoredData(raw) {
    const links = Array.isArray(raw?.links)
      ? raw.links
          .filter((item) => item && typeof item.url === "string" && item.url.trim())
          .map((item) => ({
            id: typeof item.id === "string" && item.id ? item.id : createId(),
            label: String(item.label || item.url).trim().slice(0, 60),
            url: String(item.url).trim(),
            category: SECTION_ORDER.includes(item.category) ? item.category : "other",
            note: typeof item.note === "string" ? item.note.trim().slice(0, 80) : ""
          }))
      : [];
    return { links };
  }

  /**
   * Detect visual icon category from label, URL, and section.
   */
  function detectPlatform(item) {
    const label = (item.label || "").toLowerCase();
    const url = (item.url || "").toLowerCase();

    if (url.includes("linkedin.com") || label.includes("linkedin")) return "linkedin";
    if (url.includes("github.com") || label.includes("github")) return "github";
    if (
      label.includes("resume") ||
      label.includes("cv") ||
      url.endsWith(".pdf") ||
      url.includes("drive.google.com") ||
      url.includes("docs.google.com")
    ) {
      return "resume";
    }
    if (
      url.includes("leetcode.com") ||
      url.includes("hackerrank.com") ||
      url.includes("codeforces.com") ||
      label.includes("leetcode")
    ) {
      return "leetcode";
    }
    if (url.startsWith("mailto:") || label.includes("email") || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.url)) {
      return "email";
    }
    if (label.includes("portfolio") || label.includes("website") || label.includes("personal")) {
      return "portfolio";
    }
    if (item.category === "project") return "project";
    return "other";
  }

  /**
   * Clean URL for display while keeping the real stored value untouched on copy/fill.
   */
  function formatDisplayUrl(value) {
    return value
      .replace(/^https?:\/\/(www\.)?/i, "")
      .replace(/^mailto:/i, "")
      .replace(/\/$/, "");
  }

  /**
   * Normalize user input URL: auto-add https:// for domain-like values, keep emails/IDs intact.
   */
  function normalizeInputValue(raw) {
    const value = raw.trim();
    if (!value) return "";
    if (/^(https?|mailto|tel):/i.test(value)) return value;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return value;
    // Domain-like (e.g. linkedin.com/in/foo, github.com/bar, my-site.dev)
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(value) && !/\s/.test(value)) {
      return `https://${value}`;
    }
    return value;
  }

  /**
   * Determine if a saved value can safely be opened in a new browser tab.
   */
  function getOpenableUrl(value) {
    if (/^https?:\/\//i.test(value)) return value;
    if (/^mailto:/i.test(value)) return value;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
    return null;
  }

  /**
   * Toast helper with optional Undo action.
   */
  function showToast(message, options = {}) {
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }

    el.toastText.textContent = message;
    if (options.actionLabel && typeof options.onAction === "function") {
      el.toastActionBtn.textContent = options.actionLabel;
      el.toastActionBtn.hidden = false;
      el.toastActionBtn.onclick = () => {
        options.onAction();
        hideToast();
      };
    } else {
      el.toastActionBtn.hidden = true;
      el.toastActionBtn.onclick = null;
    }

    el.toast.hidden = false;
    state.toastTimer = setTimeout(hideToast, options.duration || 2200);
  }

  function hideToast() {
    el.toast.hidden = true;
    state.toastTimer = null;
    state.undoPayload = null;
  }

  /**
   * Copy text to clipboard reliably inside Chrome popups and browsers.
   */
  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below.
      }
    }

    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  /**
   * Function injected into the active tab when clicking the Fill button.
   * Must remain self-contained (no closure references).
   */
  function pageInjectValue(value) {
    const target = document.activeElement;
    if (!target) return { ok: false, reason: "no-focus" };

    const isTextInput =
      target.tagName === "TEXTAREA" ||
      (target.tagName === "INPUT" &&
        !["checkbox", "radio", "button", "submit", "reset", "file", "hidden", "color", "range"].includes(
          (target.type || "").toLowerCase()
        ));

    if (isTextInput) {
      const proto =
        target.tagName === "TEXTAREA"
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;

      const start = typeof target.selectionStart === "number" ? target.selectionStart : target.value.length;
      const end = typeof target.selectionEnd === "number" ? target.selectionEnd : target.value.length;
      const next =
        target.value.length > 0
          ? target.value.slice(0, start) + value + target.value.slice(end)
          : value;

      if (setter) {
        setter.call(target, next);
      } else {
        target.value = next;
      }

      const caret = start + value.length;
      try {
        target.setSelectionRange(caret, caret);
      } catch {
        // Ignore input types that disallow selection range.
      }

      target.dispatchEvent(new Event("input", { bubbles: true }));
      target.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true };
    }

    if (target.isContentEditable) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        const node = document.createTextNode(value);
        range.insertNode(node);
        range.setStartAfter(node);
        range.setEndAfter(node);
        selection.removeAllRanges();
        selection.addRange(range);
        target.dispatchEvent(new Event("input", { bubbles: true }));
        return { ok: true };
      }
      target.textContent = (target.textContent || "") + value;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      return { ok: true };
    }

    return { ok: false, reason: "not-editable" };
  }

  /**
   * Attempt to fill the currently focused input on the active tab.
   * Falls back to copying to clipboard if no editable input is focused.
   */
  async function handleFill(item, rowEl) {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.scripting) {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
          const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: false },
            func: pageInjectValue,
            args: [item.url]
          });
          if (results && results[0]?.result?.ok) {
            flashCopiedRow(rowEl);
            showToast(`Filled ${item.label}`);
            return;
          }
        }
      } catch {
        // Restricted URL (chrome://, Chrome Web Store, etc.) — fall back to copy.
      }
    }

    const copied = await copyText(item.url);
    if (copied) {
      flashCopiedRow(rowEl);
      showToast(`No input focused — copied ${item.label}`);
    } else {
      showToast("Focus a field first or copy manually");
    }
  }

  async function handleCopy(item, rowEl) {
    const ok = await copyText(item.url);
    if (ok) {
      flashCopiedRow(rowEl);
      showToast(`Copied ${item.label}`);
    } else {
      showToast("Could not copy to clipboard");
    }
  }

  function flashCopiedRow(rowEl) {
    if (!rowEl) return;
    rowEl.classList.remove("copied");
    // Trigger reflow to restart brief confirmation highlight if clicked twice.
    void rowEl.offsetWidth;
    rowEl.classList.add("copied");

    const copyBtn = rowEl.querySelector(".row-btn.is-copy");
    if (copyBtn) {
      copyBtn.replaceChildren(buildSvgIcon(ACTION_ICONS.check));
    }

    setTimeout(() => {
      rowEl.classList.remove("copied");
      if (copyBtn) {
        copyBtn.replaceChildren(buildSvgIcon(ACTION_ICONS.copy));
      }
    }, 950);
  }

  function handleOpen(item) {
    const url = getOpenableUrl(item.url);
    if (!url) {
      showToast("Not a web URL — copied instead");
      copyText(item.url);
      return;
    }

    if (typeof chrome !== "undefined" && chrome.tabs && typeof chrome.tabs.create === "function") {
      chrome.tabs.create({ url });
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  async function handleDelete(item) {
    const index = state.links.findIndex((l) => l.id === item.id);
    if (index === -1) return;

    state.links.splice(index, 1);
    await saveData();
    render();

    showToast(`Removed ${item.label}`, {
      actionLabel: "Undo",
      duration: 3800,
      onAction: async () => {
        state.links.splice(Math.min(index, state.links.length), 0, item);
        await saveData();
        render();
        showToast(`Restored ${item.label}`);
      }
    });
  }

  /**
   * Build preset quick-add chips.
   */
  function renderPresetChips() {
    el.emptyQuickChips.replaceChildren();
    el.modalPresetChips.replaceChildren();

    PRESETS.slice(0, 6).forEach((preset) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "preset-chip";
      chip.textContent = `+ ${preset.label}`;
      chip.addEventListener("click", () => openAddModal({ preset }));
      el.emptyQuickChips.appendChild(chip);
    });

    PRESETS.forEach((preset) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "preset-chip";
      chip.textContent = preset.label;
      chip.addEventListener("click", () => {
        el.linkLabel.value = preset.label;
        el.linkUrl.placeholder = preset.placeholder;
        setCategoryRadio(preset.category);
        el.linkUrl.focus();
      });
      el.modalPresetChips.appendChild(chip);
    });
  }

  function setCategoryRadio(category) {
    const radio = document.querySelector(`input[name="category"][value="${category}"]`);
    if (radio) radio.checked = true;
  }

  function getSelectedCategory() {
    const checked = document.querySelector('input[name="category"]:checked');
    return checked ? checked.value : "profile";
  }

  /**
   * Render main popup UI.
   */
  function render() {
    const total = state.links.length;
    el.linkCount.textContent = String(total);
    el.storageMeta.textContent = `QuickDock v1.0.0 · Stored via ${state.storageMode}`;

    const hasLinks = total > 0;
    el.searchWrap.hidden = !hasLinks;
    el.emptyState.hidden = hasLinks;
    el.footer.hidden = !hasLinks;

    if (!hasLinks) {
      el.sections.replaceChildren();
      el.noResults.hidden = true;
      return;
    }

    const query = state.search.trim().toLowerCase();
    const filtered = query
      ? state.links.filter(
          (item) =>
            item.label.toLowerCase().includes(query) ||
            item.url.toLowerCase().includes(query) ||
            (item.note && item.note.toLowerCase().includes(query))
        )
      : state.links;

    if (filtered.length === 0) {
      el.sections.replaceChildren();
      el.noResultsQuery.textContent = state.search.trim();
      el.noResults.hidden = false;
      return;
    }

    el.noResults.hidden = true;

    const fragment = document.createDocumentFragment();
    SECTION_ORDER.forEach((category) => {
      const items = filtered.filter((item) => item.category === category);
      if (items.length === 0) return;

      const sectionEl = document.createElement("section");
      sectionEl.className = "link-section";

      const headerEl = document.createElement("div");
      headerEl.className = "section-header";

      const titleEl = document.createElement("h2");
      titleEl.className = "section-title";
      titleEl.textContent = SECTION_TITLES[category];

      const metaEl = document.createElement("div");
      metaEl.className = "section-meta";

      const miniAddBtn = document.createElement("button");
      miniAddBtn.type = "button";
      miniAddBtn.className = "section-add-mini";
      miniAddBtn.textContent = "+ Add";
      miniAddBtn.addEventListener("click", () => openAddModal({ category }));

      metaEl.appendChild(miniAddBtn);
      headerEl.appendChild(titleEl);
      headerEl.appendChild(metaEl);

      const listEl = document.createElement("div");
      listEl.className = "link-list";

      items.forEach((item) => {
        listEl.appendChild(createLinkRow(item, !query));
      });

      sectionEl.appendChild(headerEl);
      sectionEl.appendChild(listEl);
      fragment.appendChild(sectionEl);
    });

    el.sections.replaceChildren(fragment);

    // Enable "Copy core bundle" only when profile links exist (or fallback to copying all).
    const profileCount = state.links.filter((l) => l.category === "profile").length;
    const bundleLabel = el.copyBundleBtn.querySelector("span");
    if (bundleLabel) {
      bundleLabel.textContent = profileCount > 0 ? "Copy core bundle" : "Copy all links";
    }
  }

  function createLinkRow(item, allowDrag) {
    const platform = detectPlatform(item);

    const row = document.createElement("div");
    row.className = "link-row";
    row.dataset.id = item.id;
    row.dataset.category = item.category;
    row.tabIndex = 0;
    row.title = `Click to copy ${item.label}`;
    row.draggable = allowDrag;

    // Platform badge
    const badge = document.createElement("div");
    badge.className = `platform-badge is-${platform}`;
    const iconFn = PLATFORM_ICONS[platform] || PLATFORM_ICONS.other;
    badge.appendChild(buildSvgIcon(iconFn, ""));

    // Info column
    const info = document.createElement("div");
    info.className = "link-info";

    const titleLine = document.createElement("div");
    titleLine.className = "link-title-line";

    const labelSpan = document.createElement("span");
    labelSpan.className = "link-label";
    labelSpan.textContent = item.label;
    titleLine.appendChild(labelSpan);

    if (item.note) {
      const noteSpan = document.createElement("span");
      noteSpan.className = "link-note";
      noteSpan.textContent = item.note;
      titleLine.appendChild(noteSpan);
    }

    const urlSpan = document.createElement("span");
    urlSpan.className = "link-url";
    urlSpan.textContent = formatDisplayUrl(item.url);

    info.appendChild(titleLine);
    info.appendChild(urlSpan);

    // Actions column
    const actions = document.createElement("div");
    actions.className = "link-actions";

    const secondary = document.createElement("div");
    secondary.className = "row-secondary";

    const editBtn = createRowBtn("edit", "Edit link", () => openEditModal(item));
    const deleteBtn = createRowBtn("trash", "Remove link", () => handleDelete(item), "is-delete");
    secondary.appendChild(editBtn);
    secondary.appendChild(deleteBtn);

    const openBtn = getOpenableUrl(item.url)
      ? createRowBtn("open", "Open in new tab", () => handleOpen(item))
      : null;

    const fillBtn = createRowBtn("fill", "Insert into focused input field", () => handleFill(item, row), "is-fill");
    const copyBtn = createRowBtn("copy", "Copy to clipboard", () => handleCopy(item, row), "is-copy");

    actions.appendChild(secondary);
    if (openBtn) actions.appendChild(openBtn);
    actions.appendChild(fillBtn);
    actions.appendChild(copyBtn);

    row.appendChild(badge);
    row.appendChild(info);
    row.appendChild(actions);

    // Clicking the row copies immediately.
    row.addEventListener("click", (e) => {
      if (e.target.closest(".row-btn")) return;
      handleCopy(item, row);
    });

    row.addEventListener("keydown", (e) => {
      if (e.target !== row) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleCopy(item, row);
      }
    });

    // Drag-and-drop reorder within the same section
    if (allowDrag) {
      row.addEventListener("dragstart", (e) => {
        state.draggedId = item.id;
        row.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.id);
      });

      row.addEventListener("dragend", () => {
        state.draggedId = null;
        document.querySelectorAll(".link-row").forEach((r) => {
          r.classList.remove("dragging", "drag-over-top", "drag-over-bottom");
        });
      });

      row.addEventListener("dragover", (e) => {
        if (!state.draggedId || state.draggedId === item.id) return;
        const draggedItem = state.links.find((l) => l.id === state.draggedId);
        if (!draggedItem || draggedItem.category !== item.category) return;

        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        const rect = row.getBoundingClientRect();
        const isTop = e.clientY < rect.top + rect.height / 2;
        row.classList.toggle("drag-over-top", isTop);
        row.classList.toggle("drag-over-bottom", !isTop);
      });

      row.addEventListener("dragleave", () => {
        row.classList.remove("drag-over-top", "drag-over-bottom");
      });

      row.addEventListener("drop", async (e) => {
        e.preventDefault();
        const draggedId = state.draggedId;
        const isTop = row.classList.contains("drag-over-top");
        row.classList.remove("drag-over-top", "drag-over-bottom");

        if (!draggedId || draggedId === item.id) return;
        const fromIdx = state.links.findIndex((l) => l.id === draggedId);
        const targetIdx = state.links.findIndex((l) => l.id === item.id);
        if (fromIdx === -1 || targetIdx === -1) return;
        if (state.links[fromIdx].category !== state.links[targetIdx].category) return;

        const [moved] = state.links.splice(fromIdx, 1);
        const adjustedTarget = state.links.findIndex((l) => l.id === item.id);
        const insertAt = isTop ? adjustedTarget : adjustedTarget + 1;
        state.links.splice(insertAt, 0, moved);

        await saveData();
        render();
      });
    }

    return row;
  }

  function createRowBtn(iconKey, title, onClick, extraClass = "") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `row-btn ${extraClass}`.trim();
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.appendChild(buildSvgIcon(ACTION_ICONS[iconKey]));
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  /**
   * Add / Edit Modal
   */
  function openAddModal({ preset = null, category = "profile" } = {}) {
    el.editLinkId.value = "";
    el.linkModalTitle.textContent = "Add link";
    el.saveLinkBtn.textContent = "Save link";
    el.modalPresets.hidden = false;

    el.linkLabel.value = preset ? preset.label : "";
    el.linkUrl.value = "";
    el.linkUrl.placeholder = preset ? preset.placeholder : "https://linkedin.com/in/your-id";
    el.linkNote.value = "";
    setCategoryRadio(preset ? preset.category : category);
    clearFormError();

    el.linkModalBackdrop.hidden = false;
    if (preset) {
      el.linkUrl.focus();
    } else {
      el.linkLabel.focus();
    }
  }

  function openEditModal(item) {
    el.editLinkId.value = item.id;
    el.linkModalTitle.textContent = "Edit link";
    el.saveLinkBtn.textContent = "Save changes";
    el.modalPresets.hidden = true;

    el.linkLabel.value = item.label;
    el.linkUrl.value = item.url;
    el.linkNote.value = item.note || "";
    setCategoryRadio(item.category);
    clearFormError();

    el.linkModalBackdrop.hidden = false;
    el.linkLabel.focus();
  }

  function closeLinkModal() {
    el.linkModalBackdrop.hidden = true;
    clearFormError();
  }

  function clearFormError() {
    el.linkUrlError.hidden = true;
    el.linkUrlError.textContent = "";
    el.linkUrl.classList.remove("invalid");
  }

  async function handleSaveForm(e) {
    e.preventDefault();
    clearFormError();

    const editId = el.editLinkId.value.trim();
    const rawUrl = el.linkUrl.value.trim();
    const normalizedUrl = normalizeInputValue(rawUrl);

    if (!normalizedUrl) {
      el.linkUrlError.textContent = "Please enter a link, email, or ID.";
      el.linkUrlError.hidden = false;
      el.linkUrl.classList.add("invalid");
      el.linkUrl.focus();
      return;
    }

    const rawLabel = el.linkLabel.value.trim();
    const category = getSelectedCategory();
    const note = el.linkNote.value.trim().slice(0, 80);

    // Derive a friendly fallback label if left blank.
    const label = (rawLabel || deriveLabel(normalizedUrl)).slice(0, 60);

    if (editId) {
      const idx = state.links.findIndex((l) => l.id === editId);
      if (idx !== -1) {
        state.links[idx] = { ...state.links[idx], label, url: normalizedUrl, category, note };
      }
      await saveData();
      closeLinkModal();
      render();
      showToast(`Updated ${label}`);
      return;
    }

    const newItem = {
      id: createId(),
      label,
      url: normalizedUrl,
      category,
      note
    };

    // Place new profiles/projects neatly at the end of their section.
    state.links.push(newItem);
    await saveData();
    closeLinkModal();
    render();
    showToast(`Added ${label}`);
  }

  function deriveLabel(url) {
    if (url.includes("linkedin.com")) return "LinkedIn";
    if (url.includes("github.com")) return "GitHub";
    if (url.includes("drive.google.com") || url.endsWith(".pdf")) return "Resume";
    if (url.includes("leetcode.com")) return "LeetCode";
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url)) return "Email";
    try {
      const parsed = new URL(url);
      return parsed.hostname.replace(/^www\./, "");
    } catch {
      return url.slice(0, 32);
    }
  }

  /**
   * Settings Modal & Backup
   */
  function openSettingsModal() {
    resetClearButton();
    el.settingsModalBackdrop.hidden = false;
  }

  function closeSettingsModal() {
    resetClearButton();
    el.settingsModalBackdrop.hidden = true;
  }

  function resetClearButton() {
    if (state.clearArmedTimer) {
      clearTimeout(state.clearArmedTimer);
      state.clearArmedTimer = null;
    }
    el.clearAllBtn.classList.remove("armed");
    el.clearAllBtn.textContent = "Clear all";
  }

  function handleExportJson() {
    const payload = {
      app: "QuickDock",
      version: "1.0.0",
      exportedAt: new Date().toISOString(),
      links: state.links
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quickdock-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Exported backup JSON");
  }

  async function handleImportFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = normalizeStoredData(
        Array.isArray(parsed) ? { links: parsed } : parsed
      );
      if (imported.links.length === 0) {
        showToast("No valid links found in file");
        return;
      }

      // Merge uniquely by normalized URL + label so existing items aren't duplicated.
      const existingKeys = new Set(state.links.map((l) => `${l.label.toLowerCase()}|${l.url.toLowerCase()}`));
      let addedCount = 0;
      imported.links.forEach((item) => {
        const key = `${item.label.toLowerCase()}|${item.url.toLowerCase()}`;
        if (!existingKeys.has(key)) {
          state.links.push({ ...item, id: createId() });
          existingKeys.add(key);
          addedCount += 1;
        }
      });

      await saveData();
      render();
      closeSettingsModal();
      showToast(addedCount > 0 ? `Imported ${addedCount} link${addedCount === 1 ? "" : "s"}` : "All links already present");
    } catch {
      showToast("Invalid JSON backup file");
    } finally {
      el.importFileInput.value = "";
    }
  }

  async function handleCopyBundle() {
    const profileLinks = state.links.filter((l) => l.category === "profile");
    const list = profileLinks.length > 0 ? profileLinks : state.links;
    const text = list.map((l) => `${l.label}: ${l.url}`).join("\n");
    const ok = await copyText(text);
    if (ok) {
      showToast(`Copied ${list.length} link${list.length === 1 ? "" : "s"}`);
    }
  }

  /**
   * Wire up events
   */
  function bindEvents() {
    el.addLinkBtn.addEventListener("click", () => openAddModal());
    el.emptyAddBtn.addEventListener("click", () => openAddModal());
    el.closeLinkModalBtn.addEventListener("click", closeLinkModal);
    el.cancelLinkModalBtn.addEventListener("click", closeLinkModal);
    el.linkForm.addEventListener("submit", handleSaveForm);

    el.linkModalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.linkModalBackdrop) closeLinkModal();
    });

    el.settingsBtn.addEventListener("click", openSettingsModal);
    el.closeSettingsBtn.addEventListener("click", closeSettingsModal);
    el.settingsModalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.settingsModalBackdrop) closeSettingsModal();
    });

    el.searchInput.addEventListener("input", () => {
      state.search = el.searchInput.value;
      render();
    });

    el.clearSearchBtn.addEventListener("click", () => {
      state.search = "";
      el.searchInput.value = "";
      render();
      el.searchInput.focus();
    });

    el.copyBundleBtn.addEventListener("click", handleCopyBundle);

    el.exportBtn.addEventListener("click", handleExportJson);
    el.importBtn.addEventListener("click", () => el.importFileInput.click());
    el.importFileInput.addEventListener("change", (e) => handleImportFile(e.target.files[0]));

    el.clearAllBtn.addEventListener("click", async () => {
      if (!el.clearAllBtn.classList.contains("armed")) {
        el.clearAllBtn.classList.add("armed");
        el.clearAllBtn.textContent = "Confirm clear";
        state.clearArmedTimer = setTimeout(resetClearButton, 3500);
        return;
      }
      resetClearButton();
      state.links = [];
      await saveData();
      closeSettingsModal();
      render();
      showToast("Cleared all saved links");
    });

    // Global keyboard shortcuts inside popup
    document.addEventListener("keydown", (e) => {
      const modalOpen = !el.linkModalBackdrop.hidden || !el.settingsModalBackdrop.hidden;
      const inInput = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "");

      if (e.key === "Escape") {
        if (!el.linkModalBackdrop.hidden) {
          closeLinkModal();
        } else if (!el.settingsModalBackdrop.hidden) {
          closeSettingsModal();
        } else if (state.search) {
          state.search = "";
          el.searchInput.value = "";
          render();
        }
        return;
      }

      if (!modalOpen && !inInput && e.key === "/" && state.links.length > 0) {
        e.preventDefault();
        el.searchInput.focus();
      } else if (!modalOpen && !inInput && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        openAddModal();
      }
    });
  }

  async function init() {
    renderPresetChips();
    bindEvents();

    const data = await loadData();
    state.links = data.links;

    render();
  }

  init();
})();
