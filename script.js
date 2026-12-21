"use strict";

// 1. Eski brauzerlar uchun Popover API polyfill (faqat kerak bo'lganda)
if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
  const script = document.createElement("script");
  script.src = "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js";
  document.head.append(script);
}

// 2. Moslashuvchan navigatsiya (Navbar) + skroll header fallback + aria-expanded
(() => {
  const header = document.querySelector(".site-header");
  const inner = header?.querySelector(".header-inner");
  const nav = header?.querySelector(".site-nav");
  const menuBtn = header?.querySelector(".menu-button");
  const menu = document.getElementById("site-menu");
  if (!header || !inner || !nav || !menu || !menuBtn) return;

  let prevHeaderWidth = 0;

  const updateNavLayout = () => {
    const currentWidth = header.clientWidth;
    const isCurrentlyWide = header.classList.contains("is-wide");

    if (!isCurrentlyWide && currentWidth <= prevHeaderWidth && prevHeaderWidth !== 0) {
      prevHeaderWidth = currentWidth;
      return;
    }
    prevHeaderWidth = currentWidth;

    const wasOpen = menu.matches(":popover-open");
    header.classList.add("is-measuring", "is-wide");
    menu.removeAttribute("popover");

    const logo = nav.querySelector(".site-logo");
    const leftLast = menu.querySelectorAll(".nav-group-left");
    const rightFirst = menu.querySelector(".nav-group-right");
    const leftEndEl = leftLast.length ? leftLast[leftLast.length - 1] : null;
    let noOverlap = true;

    if (logo && leftEndEl && rightFirst) {
      const logoRect = logo.getBoundingClientRect();
      const leftRect = leftEndEl.getBoundingClientRect();
      const rightRect = rightFirst.getBoundingClientRect();
      noOverlap = leftRect.right + 20 <= logoRect.left && logoRect.right + 20 <= rightRect.left;
    }

    const fitsInline = nav.scrollWidth <= nav.clientWidth && noOverlap;
    header.classList.toggle("is-wide", fitsInline);

    if (fitsInline) {
      menuBtn.removeAttribute("aria-expanded");
    } else {
      menu.setAttribute("popover", "auto");
      menuBtn.setAttribute("aria-expanded", String(wasOpen));
      if (wasOpen && typeof menu.showPopover === "function") {
        menu.showPopover();
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  };

  menu.addEventListener("toggle", (event) => {
    if (!header.classList.contains("is-wide")) {
      menuBtn.setAttribute("aria-expanded", String(event.newState === "open"));
    }
  });

  menu.addEventListener("click", (event) => {
    if (event.target.closest("a") && !header.classList.contains("is-wide")) {
      if (typeof menu.hidePopover === "function" && menu.matches(":popover-open")) {
        menu.hidePopover();
      }
    }
  });

  let rafId = 0;
  const scheduleUpdate = () => {
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(updateNavLayout);
  };

  const observer = new ResizeObserver(scheduleUpdate);
  observer.observe(header);
  observer.observe(menu);
  updateNavLayout();

  // Scroll-driven header uchun eski brauzer fallback
  if (!CSS.supports("(animation-timeline: scroll()) and (animation-range: 0% 100%)")) {
    const syncScrollHeader = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 40);
    };
    window.addEventListener("scroll", syncScrollHeader, { passive: true });
    syncScrollHeader();
  }
})();

// 3. Hero o'ng burchakdagi kategoriya preview kartochkasi (Next > tugmasi)
(() => {
  const nextBtn = document.getElementById("preview-next-btn");
  const counterEl = document.getElementById("preview-counter");
  const deptNameEl = document.getElementById("preview-dept-name");
  const deptTitles = Array.from(document.querySelectorAll(".dept-card h3")).map((el) =>
    el.textContent.trim()
  );
  if (!nextBtn || !counterEl || !deptNameEl || !deptTitles.length) return;

  let index = 0;

  const renderPreview = () => {
    const num = String(index + 1).padStart(2, "0");
    const total = String(deptTitles.length).padStart(2, "0");
    counterEl.textContent = `KATEGORIYA • ${num} / ${total}`;
    deptNameEl.textContent = deptTitles[index];
  };

  nextBtn.addEventListener("click", () => {
    index = (index + 1) % deptTitles.length;
    renderPreview();
  });

  renderPreview();
})();

// 4. Scroll-driven animatsiyalar uchun IntersectionObserver fallback (eski brauzerlar uchun)
(() => {
  const supportsViewTimeline = CSS.supports(
    "(animation-timeline: view()) and (animation-range: entry)"
  );
  const prefersMotion = matchMedia("(prefers-reduced-motion: no-preference)").matches;
  if (supportsViewTimeline || !prefersMotion) return;

  const targets = Array.from(document.querySelectorAll(".reveal-item"));
  if (!targets.length || !("IntersectionObserver" in window)) return;

  for (const el of targets) {
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.92) {
      el.classList.add("is-reveal-pending");
    }
  }

  const revealObserver = new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove("is-reveal-pending");
          entry.target.classList.add("is-revealed");
          obs.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 }
  );

  for (const el of targets) {
    if (el.classList.contains("is-reveal-pending")) {
      revealObserver.observe(el);
    }
  }
})();

// 5. Toshkent vaqti (UTC+5) bo'yicha status (aniq soat kiritilsa jonli ishlaydi)
const updateLiveStoreStatus = (hoursRange = "") => {
  const statusPill = document.getElementById("store-status-pill");
  const statusText = document.getElementById("store-status-text");
  if (!statusPill || !statusText) return;

  const match = hoursRange.trim().match(/^(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$/);
  if (!match) {
    statusPill.dataset.open = "unknown";
    statusText.textContent = "Guliston shahri • Katta qo'rg'on, 10-uy";
    return;
  }

  const openMinutes = Number(match[1]) * 60 + Number(match[2]);
  const closeMinutes = Number(match[3]) * 60 + Number(match[4]);

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const minutesNow = Number(map.hour) * 60 + Number(map.minute);
  const isOpen = minutesNow >= openMinutes && minutesNow < closeMinutes;

  const openLabel = `${match[1].padStart(2, "0")}:${match[2]}`;
  const closeLabel = `${match[3].padStart(2, "0")}:${match[4]}`;

  statusPill.dataset.open = String(isOpen);
  statusText.textContent = isOpen
    ? `Hozir ochiq • ${closeLabel} gacha (${map.hour}:${map.minute})`
    : `Hozir yopiq • Soat ${openLabel} da ochiladi (${map.hour}:${map.minute})`;
};

// 6. Bo'limlarni qidirish va filtrlash
(() => {
  const searchForm = document.getElementById("dept-search-form");
  const searchInput = document.getElementById("dept-search-input");
  const resetBtn = document.getElementById("dept-reset-btn");
  const cards = Array.from(document.querySelectorAll(".dept-card"));
  const statusEl = document.getElementById("dept-filter-status");
  const emptyNote = document.getElementById("dept-empty-note");
  if (!searchInput || !cards.length || !statusEl || !emptyNote) return;

  const filterDepartments = () => {
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;

    for (const card of cards) {
      const text = `${card.textContent} ${card.dataset.keywords || ""}`.toLowerCase();
      const matched = query === "" || text.includes(query);
      card.hidden = !matched;
      if (matched) visibleCount += 1;
    }

    emptyNote.hidden = visibleCount > 0;
    statusEl.textContent = query
      ? `«${searchInput.value.trim()}» bo'yicha ${visibleCount} ta bo'lim topildi.`
      : `Jami ${cards.length} ta asosiy bo'lim ko'rsatilmoqda.`;
  };

  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    filterDepartments();
  });

  searchInput.addEventListener("input", filterDepartments);

  resetBtn?.addEventListener("click", () => {
    searchInput.value = "";
    filterDepartments();
    searchInput.focus();
  });
})();

// 7. Telefon raqamini nusxalash
(() => {
  const copyBtn = document.getElementById("copy-phone-btn");
  const feedback = document.getElementById("copy-feedback");
  if (!copyBtn || !feedback) return;

  copyBtn.addEventListener("click", async () => {
    const phoneEl = document.querySelector('[data-field="phoneLinkSecondary"]');
    const phoneText = phoneEl?.textContent?.trim();
    if (!phoneText) return;

    try {
      await navigator.clipboard.writeText(phoneText);
      feedback.textContent = `Raqam nusxalandi: ${phoneText}`;
    } catch {
      feedback.textContent = `Raqam: ${phoneText}`;
    }
  });
})();

// 8. Aloqa formasi tekshiruvi (:user-invalid bilan ARIA sinxronizatsiyasi)
(() => {
  const form = document.getElementById("contact-form");
  const resultBox = document.getElementById("form-result");
  if (!form || !resultBox) return;

  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);

  let announceTimer;
  let announcedField;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const syncAria = (el, shouldAnnounce = false) => {
    if (!el.matches?.("input, select, textarea")) return;

    const state = dirtyState.get(el);
    const hasInteracted = Boolean(state?.hasBlurred) || (supportsUserInvalid && el.matches(":user-invalid"));
    const isInvalid = hasInteracted && !el.validity.valid;
    const isValid = hasInteracted && el.validity.valid;

    el.classList.toggle("user-invalid-fallback", isInvalid);
    el.classList.toggle("user-valid-fallback", isValid);

    if (isInvalid) {
      if (shouldAnnounce) announceError(el);
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
    } else {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  form.querySelectorAll("input, textarea").forEach((el) => {
    el.setAttribute("aria-invalid", "false");
  });

  form.addEventListener("blur", (event) => {
    const el = event.target;
    if (!el.matches?.("input, textarea")) return;
    const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
    state.hasBlurred = true;
    dirtyState.set(el, state);
    if (state.hasInteracted || supportsUserInvalid) {
      syncAria(el, true);
    }
  }, true);

  form.addEventListener("input", (event) => {
    const el = event.target;
    if (!el.matches?.("input, textarea")) return;
    const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
    state.hasInteracted = true;
    dirtyState.set(el, state);
    syncAria(el, false);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const controls = Array.from(form.querySelectorAll("input, textarea"));
    let firstInvalid = null;

    for (const control of controls) {
      if (!control.checkValidity()) {
        dirtyState.set(control, { hasInteracted: true, hasBlurred: true });
        control.classList.add("user-invalid-fallback");
        control.setAttribute("aria-invalid", "true");
        linkError(control, true);
        if (!firstInvalid) firstInvalid = control;
      } else {
        syncAria(control, false);
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const data = new FormData(form);
    const visitorName = String(data.get("name") || "").trim();
    const visitorPhone = String(data.get("phone") || "").trim();
    const visitorMessage = String(data.get("message") || "").trim();

    const summaryText = `Assalomu alaykum! Ismim ${visitorName} (${visitorPhone}). Savolim: ${visitorMessage}`;
    const tgHref = document.querySelector('[data-field="telegramLink"]')?.getAttribute("href") || "https://t.me/abror07000";
    const tgUser = tgHref.replace("https://t.me/", "");
    const telegramDeepLink = `https://t.me/${encodeURIComponent(tgUser)}?text=${encodeURIComponent(summaryText)}`;

    resultBox.replaceChildren();

    const title = document.createElement("strong");
    title.textContent = "Xabar matni tayyor!";
    const text = document.createElement("p");
    text.style.marginBlock = "0.45rem 0.65rem";
    text.textContent = "Xabarni do'konning Telegram manziliga bir bosishda yuborishingiz mumkin:";

    const link = document.createElement("a");
    link.href = telegramDeepLink;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "btn btn-small";
    link.textContent = "Telegram orqali yuborish";

    resultBox.append(title, text, link);
    resultBox.hidden = false;
    form.reset();
    controls.forEach((control) => {
      control.classList.remove("user-invalid-fallback", "user-valid-fallback");
      control.setAttribute("aria-invalid", "false");
      linkError(control, false);
      dirtyState.delete(control);
    });
  });
})();

// 9. Mavzu almashtirgich (Tizim / Yorug' / Qorong'i)
(() => {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const buttons = Array.from(document.querySelectorAll(".theme-btn"));
  if (!meta || !buttons.length) return;

  const STORAGE_KEY = "70m-color-scheme";

  const applyTheme = (choice) => {
    const content = choice === "light" || choice === "dark" ? choice : "light dark";
    meta.setAttribute("content", content);
    for (const btn of buttons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === choice));
    }
  };

  const getStoredChoice = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === "light" || saved === "dark" ? saved : "system";
    } catch {
      return "system";
    }
  };

  applyTheme(getStoredChoice());

  for (const btn of buttons) {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.themeChoice || "system";
      try {
        if (choice === "system") localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, choice);
      } catch {
        // Storage yopiq bo'lsa ham joriy oynada mavzu ishlayveradi
      }
      applyTheme(choice);
    });
  }

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(getStoredChoice());
    }
  });
})();

// 10. Guliston 70 Market ma'lumotlarini tahrirlash dialogi (Modal + light-dismiss fallback)
(() => {
  const dialog = document.getElementById("demo-editor-dialog");
  const openTriggers = Array.from(document.querySelectorAll("[data-open-editor]"));
  const editForm = document.getElementById("demo-editor-form");
  const resetBtn = document.getElementById("reset-demo-btn");
  if (!dialog || !openTriggers.length || !editForm || !resetBtn) return;

  const DEFAULTS = {
    storeName: "70 Market",
    productCount: "1 000+",
    categoryCount: "6+",
    phone: "",
    hours: "",
    telegram: "@abror07000",
    fullAddress: "Sirdaryo viloyati, Guliston shahri, Katta qo'rg'on ko'chasi, 10-uy",
    landmark: "Guliston dehqon bozori (Yangi bozor) hududi yaqinida"
  };

  const DEMO_KEY = "70m-guliston-profile";
  let currentHours = "";

  const applyProfile = (profile) => {
    const storeName = profile.storeName || DEFAULTS.storeName;
    const productCount = (profile.productCount || DEFAULTS.productCount).trim();
    const categoryCount = (profile.categoryCount || DEFAULTS.categoryCount).trim();
    const phone = (profile.phone || "").trim();
    const phoneDigits = phone.replace(/[^\d+]/g, "");
    const hours = (profile.hours || "").trim();
    const telegramClean = (profile.telegram || DEFAULTS.telegram).replace(/^@/, "");
    const fullAddress = profile.fullAddress || DEFAULTS.fullAddress;
    const landmark = profile.landmark || DEFAULTS.landmark;

    currentHours = hours;
    updateLiveStoreStatus(currentHours);

    document.querySelectorAll('[data-field="storeName"]').forEach((el) => {
      el.textContent = storeName.toUpperCase();
    });

    document.querySelectorAll('[data-field="storeNameFooter"]').forEach((el) => {
      el.textContent = storeName;
    });

    const storeTableEl = document.querySelector('[data-field="storeNameTable"]');
    if (storeTableEl) {
      storeTableEl.textContent = `${storeName} («MARKET 70 A» MChJ)`;
    }

    document.querySelectorAll('[data-field="productCount"]').forEach((el) => {
      el.textContent = productCount;
    });

    document.querySelectorAll('[data-field="categoryCount"], [data-field="categoryCountHeading"]').forEach((el) => {
      el.textContent = categoryCount;
    });

    const phoneEmpty = document.querySelector('[data-field="phoneEmptyText"]');
    const phoneSecondary = document.querySelector('[data-field="phoneLinkSecondary"]');
    const copyBtn = document.getElementById("copy-phone-btn");
    const addPhoneBtn = document.getElementById("add-phone-btn");

    if (phone) {
      if (phoneEmpty) phoneEmpty.hidden = true;
      if (phoneSecondary) {
        phoneSecondary.hidden = false;
        phoneSecondary.href = `tel:${phoneDigits}`;
        phoneSecondary.textContent = phone;
      }
      if (copyBtn) copyBtn.hidden = false;
      if (addPhoneBtn) addPhoneBtn.hidden = true;
    } else {
      if (phoneEmpty) phoneEmpty.hidden = false;
      if (phoneSecondary) {
        phoneSecondary.hidden = true;
        phoneSecondary.textContent = "";
      }
      if (copyBtn) copyBtn.hidden = true;
      if (addPhoneBtn) addPhoneBtn.hidden = false;
    }

    const hoursTableEl = document.querySelector('[data-field="hoursTable"]');
    if (hoursTableEl) {
      hoursTableEl.textContent = hours ? `Har kuni ${hours}` : "Ochiq manbalarda aniq soat ko'rsatilmagan";
    }

    const tgPrimary = document.querySelector('[data-field="telegramLink"]');
    if (tgPrimary) {
      tgPrimary.textContent = `@${telegramClean} («70 Market Guliston»)`;
      tgPrimary.setAttribute("href", `https://t.me/${telegramClean}`);
    }

    const tgSecondary = document.querySelector('[data-field="telegramLinkSecondary"]');
    if (tgSecondary) {
      tgSecondary.textContent = `@${telegramClean} (Telegram'da ochish)`;
      tgSecondary.setAttribute("href", `https://t.me/${telegramClean}`);
    }

    document.querySelectorAll('[data-field="fullAddress"]').forEach((el) => {
      el.textContent = fullAddress;
    });

    const secondaryAddrEl = document.querySelector('[data-field="fullAddressSecondary"]');
    if (secondaryAddrEl) {
      secondaryAddrEl.textContent = `${fullAddress} (${landmark})`;
    }

    const landmarkEl = document.querySelector('[data-field="landmark"]');
    if (landmarkEl) landmarkEl.textContent = landmark;

    editForm.elements.storeName.value = storeName;
    editForm.elements.productCount.value = productCount;
    editForm.elements.categoryCount.value = categoryCount;
    editForm.elements.phone.value = phone;
    editForm.elements.hours.value = hours;
    editForm.elements.telegram.value = `@${telegramClean}`;
    editForm.elements.fullAddress.value = fullAddress;
    editForm.elements.landmark.value = landmark;
  };

  try {
    const saved = localStorage.getItem(DEMO_KEY);
    if (saved) applyProfile(JSON.parse(saved));
    else applyProfile(DEFAULTS);
  } catch {
    applyProfile(DEFAULTS);
  }

  setInterval(() => updateLiveStoreStatus(currentHours), 60000);

  for (const btn of openTriggers) {
    btn.addEventListener("click", () => {
      dialog.showModal();
    });
  }

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (event) => {
      const r = dialog.getBoundingClientRect();
      return (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
    });
  }

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(editForm);
    const nextProfile = {
      storeName: String(formData.get("storeName") || "").trim() || DEFAULTS.storeName,
      productCount: String(formData.get("productCount") || "").trim() || DEFAULTS.productCount,
      categoryCount: String(formData.get("categoryCount") || "").trim() || DEFAULTS.categoryCount,
      phone: String(formData.get("phone") || "").trim(),
      hours: String(formData.get("hours") || "").trim(),
      telegram: String(formData.get("telegram") || "").trim() || DEFAULTS.telegram,
      fullAddress: String(formData.get("fullAddress") || "").trim() || DEFAULTS.fullAddress,
      landmark: String(formData.get("landmark") || "").trim() || DEFAULTS.landmark
    };
    applyProfile(nextProfile);
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(nextProfile));
    } catch {
      // Storage yopiq bo'lsa ham sahifada qo'llanadi
    }
    dialog.close("saved");
  });

  resetBtn.addEventListener("click", () => {
    applyProfile(DEFAULTS);
    try {
      localStorage.removeItem(DEMO_KEY);
    } catch {
      // E'tiborsiz qoldiramiz
    }
  });

  dialog.addEventListener("close", () => {
    dialog.returnValue = "";
  });

  const yearEl = document.getElementById("current-year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
