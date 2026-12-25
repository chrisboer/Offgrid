// Quote form: server clock prefill, slot summary, submit to backend API.
(function () {
  "use strict";

  var form = document.querySelector("[data-booking-form]");
  if (!form) return;

  var i18nScript = document.getElementById("booking-i18n");
  var t = i18nScript ? JSON.parse(i18nScript.textContent) : {};
  var lang = form.getAttribute("data-lang") || "nl";

  var FULL_OPEN = 9;
  var FULL_CLOSE = 17;
  var EVENING_OPEN = 16;
  var EVENING_CLOSE = 20;

  var calGrid = form.querySelector("[data-cal-grid]");
  var calLabel = form.querySelector("[data-cal-label]");
  var calPrev = form.querySelector("[data-cal-prev]");
  var calNext = form.querySelector("[data-cal-next]");
  var slotGrid = form.querySelector("[data-slot-grid]");
  var errorBox = form.querySelector("[data-form-error]");
  var successPanel = document.querySelector("[data-booking-success]");
  var successText = document.querySelector("[data-success-text]");

  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var viewYear = today.getFullYear();
  var viewMonth = today.getMonth();
  var selectedDate = null;
  var selectedTime = null;
  var serverNow = null;

  function pad(n) { return String(n).padStart(2, "0"); }
  function toISODate(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); }
  function isBookableDay(weekday) {
    return weekday >= 1 && weekday <= 6;
  }
  function hoursForWeekday(weekday) {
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

  function dateFromClock(clock) {
    var dateParts = String(clock.date || "").split("-").map(Number);
    var timeParts = String(clock.time || "00:00").split(":").map(Number);
    return new Date(dateParts[0], dateParts[1] - 1, dateParts[2], timeParts[0] || 0, timeParts[1] || 0, 0, 0);
  }

  function fetchJson(urls) {
    var index = 0;
    function next() {
      if (index >= urls.length) return Promise.resolve(null);
      var url = urls[index++];
      return fetch(url, { cache: "no-store" })
        .then(function (res) { return res.ok ? res.json() : next(); })
        .catch(function () { return next(); });
    }
    return next();
  }

  function loadServerClock() {
    return fetchJson(["/api/now", "/api/now.php"]).then(function (clock) {
      if (!clock || !clock.date || !clock.time) return null;
      serverNow = dateFromClock(clock);
      today = new Date(serverNow.getFullYear(), serverNow.getMonth(), serverNow.getDate());
      viewYear = today.getFullYear();
      viewMonth = today.getMonth();
      return serverNow;
    });
  }

  function renderCalendar() {
    if (!calGrid || !calLabel) return;
    calLabel.textContent = t.months[viewMonth] + " " + viewYear;
    calGrid.innerHTML = "";

    var first = new Date(viewYear, viewMonth, 1);
    var startOffset = (first.getDay() + 6) % 7;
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

      if (closed) btn.classList.add("is-weekend");
      if (past) btn.classList.add("is-past");
      if (isToday) btn.classList.add("is-today");

      if (!closed && !past) {
        btn.classList.add("is-selectable");
        btn.addEventListener("click", function () {
          selectDate(this.getAttribute("data-iso"), this);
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

  if (calPrev) {
    calPrev.addEventListener("click", function () {
      viewMonth -= 1;
      if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
      renderCalendar();
    });
  }
  if (calNext) {
    calNext.addEventListener("click", function () {
      viewMonth += 1;
      if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
      renderCalendar();
    });
  }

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

  function slotStartMs(iso, time) {
    var parts = iso.split("-").map(Number);
    var hm = time.split(":").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], hm[0], hm[1], 0, 0).getTime();
  }

  function selectTime(time, chip) {
    selectedTime = time;
    slotGrid.querySelectorAll(".slot-chip").forEach(function (c) { c.classList.remove("is-selected"); });
    if (chip) chip.classList.add("is-selected");
    updateSummary();
  }

  function loadSlots(iso, preferredTime) {
    slotGrid.innerHTML = "";
    var loading = document.createElement("p");
    loading.className = "slot-grid__empty";
    loading.textContent = t.loadingSlots || "Loading…";
    slotGrid.appendChild(loading);

    return fetchJson([
      "/api/availability?date=" + encodeURIComponent(iso),
      "/api/availability.php?date=" + encodeURIComponent(iso)
    ]).then(function (data) {
      return renderSlots(iso, (data && data.taken) || [], preferredTime);
    });
  }

  function renderSlots(iso, taken, preferredTime) {
    slotGrid.innerHTML = "";
    var slots = allSlotsForDate(iso);
    if (!slots.length) {
      var empty = document.createElement("p");
      empty.className = "slot-grid__empty";
      empty.textContent = t.noSlots;
      slotGrid.appendChild(empty);
      return null;
    }
    var chipsByTime = {};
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
          selectTime(time, chip);
        });
      }
      chipsByTime[time] = chip;
      slotGrid.appendChild(chip);
    });
    var chosenTime = preferredTime ? closestAvailableSlot(iso, slots, taken, preferredTime) : null;
    if (chosenTime) selectTime(chosenTime, chipsByTime[chosenTime]);
    return chosenTime;
  }

  function closestAvailableSlot(iso, slots, taken, preferredTime) {
    var preferredMs = slotStartMs(iso, preferredTime);
    var best = null;
    var bestDiff = Infinity;
    slots.forEach(function (time) {
      if (taken.indexOf(time) !== -1) return;
      var diff = Math.abs(slotStartMs(iso, time) - preferredMs);
      if (diff < bestDiff) {
        best = time;
        bestDiff = diff;
      }
    });
    return best;
  }

  function nearestSlotForDate(iso, now) {
    var slots = allSlotsForDate(iso);
    if (!slots.length) return null;
    var nowMs = now.getTime();
    var best = slots[0];
    var bestDiff = Math.abs(slotStartMs(iso, best) - nowMs);
    for (var i = 1; i < slots.length; i++) {
      var diff = Math.abs(slotStartMs(iso, slots[i]) - nowMs);
      if (diff < bestDiff) {
        best = slots[i];
        bestDiff = diff;
      }
    }
    return best;
  }

  function firstSlotOnOrAfterNow(iso, now) {
    var slots = allSlotsForDate(iso);
    var nowMs = now.getTime();
    for (var i = 0; i < slots.length; i++) {
      if (slotStartMs(iso, slots[i]) >= nowMs) return slots[i];
    }
    return slots.length ? slots[slots.length - 1] : null;
  }

  function prefillDateAndTime(now) {
    var todayIso = toISODate(now.getFullYear(), now.getMonth(), now.getDate());
    var cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var attempts = 0;
    var preferToday = isBookableDay(now.getDay());

    function applyDay(iso, preferred) {
      var parts = iso.split("-").map(Number);
      viewYear = parts[0];
      viewMonth = parts[1] - 1;
      selectedDate = iso;
      selectedTime = null;
      renderCalendar();
      updateSummary();
      return loadSlots(iso, preferred);
    }

    function tryNextDay() {
      if (attempts++ > 21) return;
      var weekday = cursor.getDay();
      var iso = toISODate(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      var preferred = null;
      if (isBookableDay(weekday)) {
        preferred = iso === todayIso ? nearestSlotForDate(iso, now) : firstSlotOnOrAfterNow(iso, now);
      }
      if (!preferred) {
        cursor.setDate(cursor.getDate() + 1);
        tryNextDay();
        return;
      }
      applyDay(iso, preferred).then(function (chosen) {
        if (chosen) return;
        cursor.setDate(cursor.getDate() + 1);
        tryNextDay();
      });
    }

    if (preferToday) {
      applyDay(todayIso, nearestSlotForDate(todayIso, now)).then(function (chosen) {
        if (chosen) return;
        cursor.setDate(cursor.getDate() + 1);
        tryNextDay();
      });
      return;
    }

    tryNextDay();
  }

  var serviceLabels = {};
  (t.serviceOptions || []).forEach(function (opt) { serviceLabels[opt.value] = opt.label; });

  function updateSummary() {
    var data = new FormData(form);
    var service = data.get("service");
    setSummary("service", serviceLabels[service] || service);
    var boat = [data.get("boatName"), data.get("boatLength") ? data.get("boatLength") + " m" : ""].filter(Boolean).join(" · ");
    setSummary("boat", boat || t.emptyValue);
    setSummary("engine", data.get("engine") || t.emptyValue);
    var contact = [data.get("name"), data.get("email")].filter(Boolean).join(" · ");
    setSummary("contact", contact || t.emptyValue);
    setSummary("date", selectedDate ? formatDate(selectedDate) : t.emptyValue);
    setSummary("time", selectedTime || t.emptyValue);
  }

  function setSummary(key, value) {
    var el = form.querySelector('[data-summary="' + key + '"]');
    if (el) el.textContent = value;
  }

  function formatDate(iso) {
    var parts = iso.split("-").map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getDate() + " " + t.months[d.getMonth()] + " " + d.getFullYear();
  }

  form.addEventListener("input", updateSummary);
  form.addEventListener("change", updateSummary);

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
    form.querySelectorAll('input[name="service"]').forEach(function (radio) {
      if (radio.value === presetType) radio.checked = true;
    });
  }

  syncBoatFields();

  try {
    var conceptNote = sessionStorage.getItem("offgridnowDiyConcept");
    var noteField = form.querySelector('[name="note"]');
    if (conceptNote && noteField && !noteField.value) {
      noteField.value = conceptNote;
      updateSummary();
    }
  } catch (e) { /* private mode */ }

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

  function postBooking(payload) {
    var urls = ["/api/bookings", "/api/bookings.php"];
    var index = 0;
    function next() {
      if (index >= urls.length) return Promise.reject(new Error("booking_failed"));
      var url = urls[index++];
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (res.status === 404 && index < urls.length) return next();
        return res.json().then(function (json) { return { ok: res.ok, status: res.status, json: json }; });
      }).catch(function () {
        if (index < urls.length) return next();
        throw new Error("booking_failed");
      });
    }
    return next();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearError();

    var data = new FormData(form);
    var name = (data.get("name") || "").toString().trim();
    var email = (data.get("email") || "").toString().trim();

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

    postBooking(payload)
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

  loadServerClock().then(function (now) {
    if (!now) {
      updateSummary();
      return;
    }
    renderCalendar();
    updateSummary();
    prefillDateAndTime(now);
  });
})();
