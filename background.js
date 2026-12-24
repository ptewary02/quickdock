const STORAGE_KEY = "quickdock_data";
const MENU_ROOT_ID = "quickdock-root";
const MENU_ITEM_PREFIX = "quickdock-item:";

/**
 * Load saved QuickDock data from sync storage, falling back to local storage.
 */
async function loadLinks() {
  let syncObj = null;
  let localObj = null;

  try {
    const syncData = await chrome.storage.sync.get(STORAGE_KEY);
    if (syncData && syncData[STORAGE_KEY] && Array.isArray(syncData[STORAGE_KEY].links)) {
      syncObj = syncData[STORAGE_KEY];
    }
  } catch {
    // Ignore sync read errors.
  }

  try {
    const localData = await chrome.storage.local.get(STORAGE_KEY);
    if (localData && localData[STORAGE_KEY] && Array.isArray(localData[STORAGE_KEY].links)) {
      localObj = localData[STORAGE_KEY];
    }
  } catch {
    // Ignore local read errors.
  }

  if (syncObj && localObj) {
    return (localObj.updatedAt || 0) > (syncObj.updatedAt || 0) ? localObj.links : syncObj.links;
  }
  if (syncObj) return syncObj.links;
  if (localObj) return localObj.links;
  return [];
}

/**
 * Insert text into the currently focused editable field in the page.
 * Uses native value setters so React/Vue/Angular forms pick up the change.
 */
function insertValueIntoActiveField(value) {
  const el = document.activeElement;
  if (!el) return { ok: false, reason: "no-focus" };

  const isTextInput =
    el.tagName === "TEXTAREA" ||
    (el.tagName === "INPUT" &&
      !["checkbox", "radio", "button", "submit", "reset", "file", "hidden", "color", "range"].includes(
        (el.type || "").toLowerCase()
      ));

  if (isTextInput) {
    const proto =
      el.tagName === "TEXTAREA"
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;

    const start = typeof el.selectionStart === "number" ? el.selectionStart : el.value.length;
    const end = typeof el.selectionEnd === "number" ? el.selectionEnd : el.value.length;

    // Replace selected text or entire empty/placeholder field cleanly.
    const nextValue =
      start !== end
        ? el.value.slice(0, start) + value + el.value.slice(end)
        : el.value
          ? el.value.slice(0, start) + value + el.value.slice(end)
          : value;

    if (setter) {
      setter.call(el, nextValue);
    } else {
      el.value = nextValue;
    }

    const caret = start + value.length;
    try {
      el.setSelectionRange(caret, caret);
    } catch {
      // Some input types (e.g. email/url) disallow setSelectionRange.
    }

    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return { ok: true };
  }

  if (el.isContentEditable) {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const textNode = document.createTextNode(value);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection.removeAllRanges();
      selection.addRange(range);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return { ok: true };
    }
    el.textContent = (el.textContent || "") + value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return { ok: true };
  }

  return { ok: false, reason: "not-editable" };
}

let menuRebuildChain = Promise.resolve();

/**
 * Rebuild the right-click context menu for editable fields.
 */
function rebuildContextMenus() {
  menuRebuildChain = menuRebuildChain
    .then(async () => {
      const links = await loadLinks();

      await new Promise((resolve) => {
        chrome.contextMenus.removeAll(() => {
          void chrome.runtime.lastError;
          resolve();
        });
      });

      chrome.contextMenus.create(
        {
          id: MENU_ROOT_ID,
          title: "QuickDock — Insert link",
          contexts: ["editable"]
        },
        () => void chrome.runtime.lastError
      );

      if (links.length === 0) {
        chrome.contextMenus.create(
          {
            id: "quickdock-empty",
            parentId: MENU_ROOT_ID,
            title: "No links saved yet (open popup to add)",
            contexts: ["editable"],
            enabled: false
          },
          () => void chrome.runtime.lastError
        );
        return;
      }

      const order = ["profile", "project", "other"];
      const grouped = order
        .map((cat) => links.filter((item) => (item.category || "other") === cat))
        .filter((group) => group.length > 0);

      grouped.forEach((group, groupIndex) => {
        if (groupIndex > 0) {
          chrome.contextMenus.create(
            {
              id: `quickdock-sep-${groupIndex}`,
              parentId: MENU_ROOT_ID,
              type: "separator",
              contexts: ["editable"]
            },
            () => void chrome.runtime.lastError
          );
        }

        group.forEach((item) => {
          const label = item.label || item.url;
          chrome.contextMenus.create(
            {
              id: `${MENU_ITEM_PREFIX}${item.id}`,
              parentId: MENU_ROOT_ID,
              title: label,
              contexts: ["editable"]
            },
            () => void chrome.runtime.lastError
          );
        });
      });
    })
    .catch(() => {});

  return menuRebuildChain;
}

chrome.runtime.onInstalled.addListener(() => {
  rebuildContextMenus();
});

chrome.runtime.onStartup.addListener(() => {
  rebuildContextMenus();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if ((areaName === "sync" || areaName === "local") && changes[STORAGE_KEY]) {
    rebuildContextMenus();
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const menuId = String(info.menuItemId || "");
  if (!menuId.startsWith(MENU_ITEM_PREFIX) || !tab?.id) return;

  const linkId = menuId.slice(MENU_ITEM_PREFIX.length);
  const links = await loadLinks();
  const target = links.find((item) => item.id === linkId);
  if (!target || !target.url) return;

  try {
    const injectTarget = { tabId: tab.id };
    if (typeof info.frameId === "number") {
      injectTarget.frameIds = [info.frameId];
    }

    await chrome.scripting.executeScript({
      target: injectTarget,
      func: insertValueIntoActiveField,
      args: [target.url]
    });
  } catch (err) {
    console.warn("QuickDock: could not insert link on this page.", err);
  }
});
