// Booking page: calendar, live slot availability, multi-step summary, submit to backend API.
(function () {
  "use strict";

  var form = document.querySelector("[data-booking-form]");
  if (!form) return;

  var i18nScript = document.getElementById("booking-i18n");
  var t = i18nScript ? JSON.parse(i18nScript.textContent) : {};
  var lang = form.getAttribute("data-lang") || "nl";

  // Opening hours (30-min slots):
  //   Mon–Thu (1–4): from 16:00 until 20:00 (last start 19:30)
  //   Fri–Sat (5–6): full day 09:00–17:00 (last start 16:30)
  //   Sunday (0): closed
  var FULL_OPEN = 9;
  var FULL_CLOSE = 17;
  var EVENING_OPEN = 16;
  var EVENING_CLOSE = 20;

  var calGrid = form.querySelector("[data-cal-grid]");
  var calLabel = form.querySelector("[data-cal-label]");
  var calPrev = form.querySelector("[data-cal-prev]");
  var calNext = form.querySelector("[data-cal-next]");
  var slotGrid = form.querySelector("[data-slot-grid]");
  var slotEmpty = form.querySelector("[data-slot-empty]");
  var errorBox = form.querySelector("[data-form-error]");
  var successPanel = document.querySelector("[data-booking-success]");
  var successText = document.querySelector("[data-success-text]");

  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var viewYear = today.getFullYear();
  var viewMonth = today.getMonth();
  var selectedDate = null; // "YYYY-MM-DD"
  var selectedTime = null; // "HH:MM"

  function pad(n) { return String(n).padStart(2, "0"); }
  function toISODate(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); }
  /** @param {number} weekday 0=Sun … 6=Sat */
  function isBookableDay(weekday) {
    return weekday >= 1 && weekday <= 6; // Mon–Sat
  }
  function hoursForWeekday(weekday) {
    // Mon–Thu: after 16:00 · Fri–Sat: full day
    if (weekday >= 1 && weekday <= 4) {
      return { open: EVENING_OPEN, close: EVENING_CLOSE };
    }
    if (weekday === 5 || weekday === 6) {
      return { open: FULL_OPEN, close: FULL_CLOSE };
    }
    return null;
  }
  function weekdayFromISO(iso) {
    var parts = iso.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]).getDay();
  }

  function renderCalendar() {
    calLabel.textContent = t.months[viewMonth] + " " + viewYear;
    calGrid.innerHTML = "";

    var first = new Date(viewYear, viewMonth, 1);
    var startOffset = (first.getDay() + 6) % 7; // Monday-first grid
    var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (var i = 0; i < startOffset; i++) {
      var empty = document.createElement("span");
      empty.className = "cal-day is-empty";
      calGrid.appendChild(empty);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var dateObj = new Date(viewYear, viewMonth, day);
      var iso = toISODate(viewYear, viewMonth, day);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      btn.textContent = String(day);

      var weekday = dateObj.getDay();
      var closed = !isBookableDay(weekday);
      var past = dateObj < today;
      var isToday = dateObj.getTime() === today.getTime();

      if (closed) btn.classList.add("is-weekend"); // visual: closed day
      if (past) btn.classList.add("is-past");
      if (isToday) btn.classList.add("is-today");

      if (!closed && !past) {
        btn.classList.add("is-selectable");
        btn.addEventListener("click", function () {
          var iso2 = this.getAttribute("data-iso");
          selectDate(iso2, this);
        });
      } else {
        btn.disabled = true;
      }
      btn.setAttribute("data-iso", iso);
      if (iso === selectedDate) btn.classList.add("is-selected");
      calGrid.appendChild(btn);
    }
  }

  function selectDate(iso, btn) {
    selectedDate = iso;
    selectedTime = null;
    calGrid.querySelectorAll(".cal-day").forEach(function (el) { el.classList.remove("is-selected"); });
    if (btn) btn.classList.add("is-selected");
    updateSummary();
    loadSlots(iso);
  }

  calPrev.addEventListener("click", function () {
    viewMonth -= 1;
    if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
    renderCalendar();
  });
  calNext.addEventListener("click", function () {
    viewMonth += 1;
    if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
    renderCalendar();
  });

  function allSlotsForDate(iso) {
    var hours = hoursForWeekday(weekdayFromISO(iso));
    if (!hours) return [];
    var slots = [];
    for (var h = hours.open; h < hours.close; h++) {
      slots.push(pad(h) + ":00");
      slots.push(pad(h) + ":30");
    }
    return slots;
  }

  function loadSlots(iso) {
    slotGrid.innerHTML = "";
    var loading = document.createElement("p");
    loading.className = "slot-grid__empty";
    loading.textContent = t.loadingSlots || "Loading…";
    slotGrid.appendChild(loading);

    fetch("/api/availability?date=" + encodeURIComponent(iso))
      .then(function (res) { return res.ok ? res.json() : { taken: [] }; })
      .catch(function () { return { taken: [] }; })
      .then(function (data) {
        renderSlots(iso, data.taken || []);
      });
  }

  function renderSlots(iso, taken) {
    slotGrid.innerHTML = "";
    var slots = allSlotsForDate(iso);
    if (!slots.length) {
      var empty = document.createElement("p");
      empty.className = "slot-grid__empty";
      empty.textContent = t.noSlots;
      slotGrid.appendChild(empty);
      updateSummary();
      return;
    }
    slots.forEach(function (time) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "slot-chip";
      chip.textContent = time;
      var isTaken = taken.indexOf(time) !== -1;
      if (isTaken) {
        chip.disabled = true;
        chip.title = t.slotTaken || "";
      } else {
        chip.addEventListener("click", function () {
          selectedTime = time;
          slotGrid.querySelectorAll(".slot-chip").forEach(function (c) { c.classList.remove("is-selected"); });
          chip.classList.add("is-selected");
          updateSummary();
        });
      }
      slotGrid.appendChild(chip);
    });
    updateSummary();
  }

  // ---- summary panel ----
  var serviceLabels = {};
  (t.serviceOptions || []).forEach(function (opt) { serviceLabels[opt.value] = opt.label; });

  function currentDate() {
    if (selectedDate) return selectedDate;
    var selectedDay = form.querySelector(".cal-day.is-selected");
    return selectedDay ? selectedDay.getAttribute("data-iso") : null;
  }

  function currentTime() {
    if (selectedTime) return selectedTime;
    var selectedSlot = form.querySelector(".slot-chip.is-selected");
    return selectedSlot ? selectedSlot.textContent.trim() : null;
  }

  function updateSummary() {
    var data = new FormData(form);
    var service = data.get("service");
    setSummary("service", serviceLabels[service] || service);
    var boat = [data.get("boatName"), data.get("boatLength") ? data.get("boatLength") + " m" : ""].filter(Boolean).join(" · ");
    setSummary("boat", boat || t.emptyValue);
    setSummary("engine", data.get("engine") || t.emptyValue);
    var contact = [data.get("name"), data.get("email")].filter(Boolean).join(" · ");
    setSummary("contact", contact || t.emptyValue);
    var date = currentDate();
    var time = currentTime();
    setSummary("date", date ? formatDate(date) : t.emptyValue);
    setSummary("time", time || t.emptyValue);
  }

  function setSummary(key, value) {
    var el = form.querySelector('[data-summary="' + key + '"]') || document.querySelector('[data-summary="' + key + '"]');
    if (el) el.textContent = value;
  }

  function formatDate(iso) {
    var parts = iso.split("-").map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getDate() + " " + t.months[d.getMonth()] + " " + d.getFullYear();
  }

  form.addEventListener("input", updateSummary);
  form.addEventListener("change", updateSummary);

  // Offgridnow: boat details stay visible for every quote type.
  var NO_BOAT_DETAILS = {};

  function selectedService() {
    var checked = form.querySelector('input[name="service"]:checked');
    return checked ? checked.value : "";
  }

  function syncBoatFields() {
    var hide = !!NO_BOAT_DETAILS[selectedService()];
    form.querySelectorAll("[data-boat-field]").forEach(function (el) {
      el.hidden = hide;
      var input = el.querySelector("input");
      if (input) {
        input.disabled = hide;
        if (hide) input.value = "";
      }
    });
    var boatRow = form.querySelector("[data-summary-boat-row]");
    if (boatRow) boatRow.hidden = hide;
    updateSummary();
  }

  form.querySelectorAll('input[name="service"]').forEach(function (radio) {
    radio.addEventListener("change", syncBoatFields);
  });

  // Preselect vakgebied from ?type= (aliases for old/product URLs)
  var TYPE_ALIASES = {
    "gps-boot-tracker": "boattracking",
    "gps_boot_tracker": "boattracking",
    tracker: "boattracking"
  };

  function resolvePresetType(raw) {
    if (!raw) return null;
    var key = String(raw).trim().toLowerCase();
    return TYPE_ALIASES[key] || key;
  }

  var params = new URLSearchParams(window.location.search);
  var presetType = resolvePresetType(params.get("type"));
  if (presetType) {
    var radios = form.querySelectorAll('input[name="service"]');
    var matched = null;
    radios.forEach(function (radio) {
      if (radio.value === presetType) {
        radio.checked = true;
        matched = radio;
      }
    });
    if (matched) {
      var jobBlock = document.getElementById("bf-job");
      if (jobBlock && params.get("type")) {
        window.requestAnimationFrame(function () {
          jobBlock.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
    }
  }

  syncBoatFields();

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }
  function clearError() {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearError();

    var data = new FormData(form);
    var name = (data.get("name") || "").toString().trim();
    var email = (data.get("email") || "").toString().trim();
    selectedDate = currentDate();
    selectedTime = currentTime();

    if (!selectedDate || !selectedTime || !name || !email) {
      showError(t.errorRequired);
      return;
    }

    var payload = {
      lang: lang,
      service: data.get("service"),
      boatName: data.get("boatName"),
      boatLength: data.get("boatLength"),
      engine: data.get("engine"),
      note: data.get("note"),
      name: name,
      phone: data.get("phone"),
      email: email,
      date: selectedDate,
      time: selectedTime
    };

    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (json) { return { ok: res.ok, status: res.status, json: json }; });
      })
      .then(function (result) {
        if (submitBtn) submitBtn.disabled = false;
        if (!result.ok) {
          if (result.status === 409) {
            showError(t.errorSlotTaken);
            loadSlots(selectedDate);
          } else {
            showError(t.errorGeneric);
          }
          return;
        }
        var text = (t.successText || "")
          .replace("{name}", name)
          .replace("{service}", serviceLabels[payload.service] || payload.service)
          .replace("{date}", formatDate(selectedDate))
          .replace("{time}", selectedTime);
        if (successText) successText.textContent = text;
        form.setAttribute("data-submitted", "true");
        if (successPanel) successPanel.hidden = false;
        window.scrollTo({ top: successPanel ? successPanel.offsetTop - 100 : 0, behavior: "smooth" });
      })
      .catch(function () {
        if (submitBtn) submitBtn.disabled = false;
        showError(t.errorGeneric);
      });
  });

  renderCalendar();
  updateSummary();
})();
