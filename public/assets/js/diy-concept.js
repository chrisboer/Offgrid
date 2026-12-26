// DIY-kit samenstellen uit dakmaten of spiegelmaten, voor de Offgridnow-site.
// Rekenmaten voor het kitvoorstel. Geen prijzen, geen vaste kitlijst.
(function () {
  "use strict";

  var root = document.querySelector("[data-diy-concept]");
  if (!root) return;

  var STORAGE_KEY = "offgridnowDiyConcept";

  var PANELS = {
    rigid: {
      id: "rigid",
      label: "Stijf paneel",
      length: 148,
      width: 67,
      wp: 175,
      voc: 23,
      why: "Een vlak vlak met ruimte voor ventilatie past bij een stijf paneel."
    },
    cigs: {
      id: "cigs",
      label: "CIGS flexibel",
      length: 136,
      width: 54,
      wp: 150,
      voc: 24,
      why: "Een gebogen of laag dak volgt beter met een flexibel CIGS-paneel. Offgridnow heeft goede ervaringen met BougeRV. Laden blijft Victron."
    }
  };

  var MPPTS = [
    { name: "SmartSolar 75/15", volt: 75, amp: 15 },
    { name: "SmartSolar 100/20", volt: 100, amp: 20 },
    { name: "SmartSolar 100/30", volt: 100, amp: 30 },
    { name: "SmartSolar 100/50", volt: 100, amp: 50 },
    { name: "SmartSolar 150/35", volt: 150, amp: 35 },
    { name: "SmartSolar 150/45", volt: 150, amp: 45 },
    { name: "SmartSolar 150/60", volt: 150, amp: 60 },
    { name: "SmartSolar 150/70", volt: 150, amp: 70 },
    { name: "SmartSolar 250/85", volt: 250, amp: 85 },
    { name: "SmartSolar 250/100", volt: 250, amp: 100 }
  ];

  var INVERTERS = [375, 500, 800, 1200, 1600, 2000, 3000];

  var PROFILES = {
    bijladen: { wh: 400, simultaneous: 0, peak: 0, label: "Bijladen" },
    weekend: { wh: 900, simultaneous: 180, peak: 400, label: "Weekend" },
    offgrid: { wh: 1800, simultaneous: 1200, peak: 1800, label: "Langer zonder walstroom" }
  };

  var state = {
    vehicle: "",
    step: 0
  };

  var form = root.querySelector("[data-diy-form]");
  var steps = Array.prototype.slice.call(root.querySelectorAll("[data-diy-step]"));
  var progress = root.querySelector("[data-diy-progress]");
  var errorBox = root.querySelector("[data-diy-error]");
  var resultBox = root.querySelector("[data-diy-result]");

  function num(name) {
    var el = form.elements[name];
    if (!el) return 0;
    var value = parseFloat(String(el.value).replace(",", "."));
    return Number.isFinite(value) ? value : 0;
  }

  function checked(name) {
    var el = form.elements[name];
    return !!(el && el.checked);
  }

  function radio(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  function fieldValue(name) {
    var el = form.elements[name];
    return el ? String(el.value || "") : "";
  }

  function showError(message) {
    if (!errorBox) return;
    errorBox.hidden = !message;
    errorBox.textContent = message || "";
  }

  function setStep(step) {
    state.step = step;
    steps.forEach(function (section) {
      var index = Number(section.getAttribute("data-diy-step"));
      var vehicle = section.getAttribute("data-vehicle");
      var visible = index === step && (!vehicle || vehicle === state.vehicle);
      section.hidden = !visible;
    });
    if (progress) {
      progress.textContent = step === 0
        ? "Stap 1 van 4 · kies camper of boot"
        : "Stap " + (step + 1) + " van 4 · " + (state.vehicle === "boot" ? "boot" : "camper");
    }
    var orion = root.querySelector("[data-camper-only]");
    if (orion) orion.hidden = state.vehicle === "boot";
    showError("");
    root.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function obstacleArea() {
    var total = 0;
    root.querySelectorAll("[data-obstacle]").forEach(function (row) {
      var box = row.querySelector("input[type='checkbox']");
      if (!box || !box.checked) return;
      var length = parseFloat(row.querySelector("[data-obs-l]").value) || 0;
      var width = parseFloat(row.querySelector("[data-obs-w]").value) || 0;
      total += Math.max(0, length) * Math.max(0, width);
    });
    return total;
  }

  function obstacleLabels() {
    var labels = [];
    root.querySelectorAll("[data-obstacle]").forEach(function (row) {
      var box = row.querySelector("input[type='checkbox']");
      if (!box || !box.checked) return;
      var length = row.querySelector("[data-obs-l]").value;
      var width = row.querySelector("[data-obs-w]").value;
      labels.push(box.value + " " + length + "×" + width + " cm");
    });
    return labels;
  }

  function panelFits(panel, length, width) {
    return (panel.length <= length && panel.width <= width) ||
      (panel.width <= length && panel.length <= width);
  }

  function panelCount(panel, length, width, area) {
    if (!panelFits(panel, length, width) || area <= 0) return 0;
    var gap = 2;
    var straight = Math.floor(length / (panel.length + gap)) * Math.floor(width / (panel.width + gap));
    var turned = Math.floor(length / (panel.width + gap)) * Math.floor(width / (panel.length + gap));
    var grid = Math.max(straight, turned);
    var byArea = Math.floor(area / (panel.length * panel.width * 1.08));
    return Math.max(0, Math.min(6, grid, byArea));
  }

  function choosePanel(shape, preference, length, width, area) {
    var rigidCount = panelCount(PANELS.rigid, length, width, area);
    var cigsCount = panelCount(PANELS.cigs, length, width, area);
    var curved = shape === "licht" || shape === "sterk";
    var pick = PANELS.rigid;
    if (preference === "cigs" || (preference !== "rigid" && curved)) pick = PANELS.cigs;
    if (preference === "rigid" && rigidCount === 0 && cigsCount > 0) pick = PANELS.cigs;
    if (pick === PANELS.rigid && rigidCount === 0 && cigsCount > 0) pick = PANELS.cigs;
    var count = pick === PANELS.rigid ? rigidCount : cigsCount;
    return { panel: pick, count: count, rigidCount: rigidCount, cigsCount: cigsCount };
  }

  function smallestMppt(chargeAmp, coldVoc) {
    for (var i = 0; i < MPPTS.length; i++) {
      if (MPPTS[i].amp >= chargeAmp && MPPTS[i].volt > coldVoc) return MPPTS[i];
    }
    return null;
  }

  function pickMppt(wp, batteryVolt, panel, panelsInSeries) {
    var chargeAmp = Math.ceil(wp / batteryVolt);
    var coldVoc = panel.voc * panelsInSeries * 1.2;
    var chosen = smallestMppt(chargeAmp, coldVoc);
    var count = chosen ? 1 : 0;
    if (!chosen && chargeAmp > 50) {
      chosen = smallestMppt(Math.ceil(chargeAmp / 2), coldVoc);
      count = chosen ? 2 : 0;
    }
    var label = "";
    if (chosen && count === 1) label = "Victron " + chosen.name;
    if (chosen && count === 2) label = "2 × Victron " + chosen.name;
    return {
      mppt: chosen,
      count: count,
      label: label,
      chargeAmp: chargeAmp,
      coldVoc: Math.round(coldVoc * 10) / 10
    };
  }

  function pickInverter(simultaneous, peak, shore) {
    if (simultaneous <= 0 && peak <= 0) {
      return { kind: "geen", label: "Geen omvormer", va: 0, why: "De ingevulde gebruikers draaien op 12 V of 24 V." };
    }
    var need = Math.max(simultaneous * 1.25, peak);
    var va = INVERTERS[INVERTERS.length - 1];
    for (var i = 0; i < INVERTERS.length; i++) {
      if (INVERTERS[i] >= need) {
        va = INVERTERS[i];
        break;
      }
    }
    if (shore) {
      return {
        kind: "multiplus",
        label: "MultiPlus " + va + " VA",
        va: va,
        why: "Walstroom laden staat aan. De MultiPlus laadt en levert 230 V. De klasse volgt uit " + Math.round(simultaneous) + " W gelijktijdig en een piek van " + Math.round(peak) + " W."
      };
    }
    return {
      kind: "omvormer",
      label: "Omvormer " + va + " VA",
      va: va,
      why: "De klasse volgt uit " + Math.round(simultaneous) + " W gelijktijdig, met marge, en een piek van " + Math.round(peak) + " W."
    };
  }

  function applyProfile() {
    var profile = PROFILES[radio("profile")];
    if (!profile) return;
    form.elements.dailyWh.value = String(profile.wh);
    form.elements.simultaneousW.value = String(profile.simultaneous);
    form.elements.peakW.value = String(profile.peak);
  }

  function validateMeasures() {
    if (state.vehicle === "camper") {
      if (num("roofLength") < 80 || num("roofWidth") < 60) {
        return "Vul de daklengte en dakbreedte in centimeters in.";
      }
      return "";
    }
    if (num("transomWidth") < 80 || num("stanchionDistance") < 30) {
      return "Vul de spiegelbreedte en de afstand tot de laatste scepter in centimeters in.";
    }
    if (num("standingHeight") > 0 && num("standingHeight") < 160) {
      return "De vrije stahoogte is laag voor een boog. Pas de hoogte aan, of zet 0 als u die maat nog niet heeft.";
    }
    return "";
  }

  function buildCamper() {
    var roofLength = num("roofLength");
    var roofWidth = num("roofWidth");
    var freeLength = Math.max(0, roofLength - 20);
    var freeWidth = Math.max(0, roofWidth - 20);
    var area = Math.max(0, freeLength * freeWidth - obstacleArea());
    var shape = fieldValue("roofShape") || "vlak";
    var preference = fieldValue("panelPref") || "auto";
    var choice = choosePanel(shape, preference, freeLength, freeWidth, area);
    var batteryVolt = Number(fieldValue("batteryVolt") || 12);
    var mpptInfo = choice.count ? pickMppt(choice.count * choice.panel.wp, batteryVolt, choice.panel, 1) : null;
    var inverter = pickInverter(num("simultaneousW"), num("peakW"), checked("shorePower"));
    var missing = [];
    if (!choice.count) missing.push("Op dit vrije dak past geen paneel uit de rekenmaten. Een foto van het dak helpt bij de offerte.");
    if (shape !== "vlak" && num("roofHeight") > 0 && num("roofHeight") < 8 && choice.panel.id === "rigid") {
      missing.push("De vrije hoogte is laag voor een stijf paneel.");
    }
    var materials = [];
    if (choice.count) {
      materials.push(choice.count + " × " + choice.panel.label + ", rekenmaat " + choice.panel.length + " × " + choice.panel.width + " cm, " + choice.panel.wp + " Wp");
      materials.push(mpptInfo && mpptInfo.mppt ? mpptInfo.label : "MPPT volgt na controle van spanning en stroom");
    }
    if (inverter.kind !== "geen") materials.push("1 × Victron " + inverter.label);
    materials.push("Zonnekabel, zekering en dakdoorvoer, lengte volgt bij de offerte");
    if (checked("wantLfp")) materials.push("LFP-accu, capaciteit volgt uit " + Math.round(num("dailyWh")) + " Wh per dag");
    if (checked("wantOrion")) materials.push("Orion DC-DC-lader voor laden tijdens het rijden");
    if (checked("wantCerbo")) materials.push("Cerbo GX / VRM-monitoring");

    return {
      vehicle: "camper",
      title: "Kitvoorstel camper",
      measureLine: "Vrij dakvlak ongeveer " + Math.round(freeLength) + " × " + Math.round(freeWidth) + " cm, na 10 cm rand en " + Math.round(obstacleArea() / 100) / 100 + " m² obstakels.",
      panelWhy: choice.panel.why,
      panelLine: choice.count
        ? choice.count + " × " + choice.panel.label + " · " + (choice.count * choice.panel.wp) + " Wp"
        : "Nog geen paneel dat op dit dak past",
      mpptLine: mpptInfo && mpptInfo.mppt
        ? mpptInfo.label + " · laadstroom ongeveer " + mpptInfo.chargeAmp + " A, koude Voc ongeveer " + mpptInfo.coldVoc + " V, panelen parallel"
        : "MPPT volgt zodra er panelen passen",
      inverterLine: inverter.label,
      inverterWhy: inverter.why,
      missing: missing,
      materials: materials,
      notes: [
        "Camper: " + (fieldValue("camperType") || "type niet gekozen"),
        "Dak: " + roofLength + " × " + roofWidth + " cm, vorm " + shape,
        "Obstakels: " + (obstacleLabels().join(", ") || "geen"),
        "Systeem: " + batteryVolt + " V, dagverbruik " + Math.round(num("dailyWh")) + " Wh",
        "Gebruik: " + ((PROFILES[radio("profile")] || {}).label || "")
      ]
    };
  }

  function buildBoat() {
    var transom = num("transomWidth");
    var distance = num("stanchionDistance");
    var davits = checked("wantDavits");
    var sideMargin = 10;
    var walkMargin = 15;
    var archWidth = Math.max(0, transom - sideMargin * 2);
    var archDepth = Math.max(0, distance - walkMargin - (davits ? 10 : 0));
    var area = archWidth * archDepth;
    var preference = fieldValue("boatPanelPref") || "auto";
    var shape = preference === "cigs" ? "licht" : "vlak";
    var choice = choosePanel(shape, preference === "auto" ? "rigid" : preference, archWidth, archDepth, area);
    if (preference === "auto" && choice.rigidCount === 0) {
      choice = choosePanel("licht", "cigs", archWidth, archDepth, area);
    }
    var batteryVolt = Number(fieldValue("batteryVolt") || 12);
    var mpptInfo = choice.count ? pickMppt(choice.count * choice.panel.wp, batteryVolt, choice.panel, 1) : null;
    var inverter = pickInverter(num("simultaneousW"), num("peakW"), checked("shorePower"));
    var missing = [];
    if (archWidth < 100 || archDepth < 50) missing.push("De berekende boog is krap. Inmeten aan boord blijft nodig.");
    if (!choice.count) missing.push("Op deze boogmaat past geen paneel uit de rekenmaten.");
    if (checked("keepClear")) missing.push("Er moet ruimte vrij blijven voor sturen, zeil, achterstag of bijboot. Dat controleert Point IT bij het inmeten.");

    var materials = [
      "SolarArch Point IT, rekenmaat " + Math.round(archWidth) + " cm breed en " + Math.round(archDepth) + " cm diep",
      "RVS-buis voor twee zijbogen en dwarsverbinding, lengte volgt uit de tekening",
      "Boogvoeten en dekbevestiging",
      "Paneelklemmen"
    ];
    if (davits) materials.push("Davits aan de boog, Point IT");
    if (choice.count) {
      materials.push(choice.count + " × " + choice.panel.label + ", rekenmaat " + choice.panel.length + " × " + choice.panel.width + " cm, " + choice.panel.wp + " Wp");
      materials.push(mpptInfo && mpptInfo.mppt ? mpptInfo.label : "MPPT volgt na controle");
    }
    if (checked("extraCigs")) {
      materials.push("Extra CIGS op bimini of buiskap, op een eigen Victron MPPT");
    }
    if (inverter.kind !== "geen") materials.push("1 × Victron " + inverter.label);
    materials.push("Kabel van de boog naar de regelaar, lengte volgt bij het inmeten");
    if (checked("wantLfp")) materials.push("LFP-accu, capaciteit volgt uit " + Math.round(num("dailyWh")) + " Wh per dag");
    if (checked("wantCerbo")) materials.push("Cerbo GX / VRM-monitoring");

    return {
      vehicle: "boot",
      title: "Kitvoorstel boot",
      measureLine: "Spiegel " + transom + " cm, afstand tot de laatste scepter " + distance + " cm. Boog ongeveer " + Math.round(archWidth) + " cm breed en " + Math.round(archDepth) + " cm diep, na zijmarge en loopruimte.",
      panelWhy: choice.panel.why + " De boog zelf is Point IT-werk.",
      panelLine: choice.count
        ? choice.count + " × " + choice.panel.label + " · " + (choice.count * choice.panel.wp) + " Wp"
        : "Nog geen paneel dat op deze boog past",
      mpptLine: mpptInfo && mpptInfo.mppt
        ? mpptInfo.label + " · laadstroom ongeveer " + mpptInfo.chargeAmp + " A, koude Voc ongeveer " + mpptInfo.coldVoc + " V"
        : "MPPT volgt zodra er panelen passen",
      inverterLine: inverter.label,
      inverterWhy: inverter.why,
      missing: missing,
      materials: materials,
      notes: [
        "Boot: " + (fieldValue("boatType") || "type niet gekozen"),
        "Spiegelbreedte: " + transom + " cm",
        "Afstand laatste scepter: " + distance + " cm",
        "Stahoogte: " + (num("standingHeight") || "nog niet gemeten") + (num("standingHeight") ? " cm" : ""),
        "Davits: " + (davits ? "ja" : "nee"),
        "Systeem: " + batteryVolt + " V, dagverbruik " + Math.round(num("dailyWh")) + " Wh"
      ]
    };
  }

  function quoteText(result) {
    return [
      "DIY-kit " + result.vehicle,
      result.measureLine,
      "Panelen: " + result.panelLine,
      "MPPT: " + result.mpptLine,
      "Omvormer: " + result.inverterLine,
      "Materialen:",
      result.materials.map(function (line) { return "- " + line; }).join("\n"),
      result.notes.join("\n"),
      "Indicatief voorstel. Vaste offerte na controle of inmeten."
    ].join("\n");
  }

  function renderResult(result) {
    var missing = result.missing.length
      ? "<ul class=\"plain-list\">" + result.missing.map(function (item) { return "<li>" + item + "</li>"; }).join("") + "</ul>"
      : "<p>De ingevulde maten zijn genoeg voor dit kitvoorstel. Foto’s blijven welkom bij de offerte.</p>";
    resultBox.innerHTML =
      "<p class=\"kicker\">Uitkomst</p>" +
      "<h2>" + result.title + "</h2>" +
      "<p class=\"section__lead\">" + result.measureLine + "</p>" +
      "<div class=\"diy-result-grid\">" +
        "<article class=\"kit-card\"><h3>Panelen</h3><p><strong>" + result.panelLine + "</strong></p><p>" + result.panelWhy + "</p></article>" +
        "<article class=\"kit-card\"><h3>MPPT</h3><p>" + result.mpptLine + "</p></article>" +
        "<article class=\"kit-card\"><h3>Omvormer</h3><p><strong>" + result.inverterLine + "</strong></p><p>" + result.inverterWhy + "</p></article>" +
      "</div>" +
      "<h3>Materialen voor de offerte</h3>" +
      "<ul class=\"plain-list\">" + result.materials.map(function (item) { return "<li>" + item + "</li>"; }).join("") + "</ul>" +
      "<h3>Nog na te kijken</h3>" +
      missing +
      "<div class=\"note-panel\"><p><strong>Indicatief voorstel.</strong> De panelen zijn rekenmaten om te zien wat past. Prijs en definitieve Victron-types volgen in de offerte, na controle of inmeten.</p></div>" +
      "<p class=\"diy-actions\">" +
        "<a class=\"btn btn--primary btn--lg\" href=\"/offerte/?type=diy\" data-diy-quote>Offerte aanvragen met dit kitvoorstel</a> " +
        "<button type=\"button\" class=\"btn btn--ghost btn--lg\" data-diy-back>Maten aanpassen</button>" +
      "</p>";
    try {
      sessionStorage.setItem(STORAGE_KEY, quoteText(result));
    } catch (e) { /* private mode */ }
    var quote = resultBox.querySelector("[data-diy-quote]");
    if (quote) {
      quote.addEventListener("click", function () {
        try { sessionStorage.setItem(STORAGE_KEY, quoteText(result)); } catch (e) { /* ignore */ }
      });
    }
    var back = resultBox.querySelector("[data-diy-back]");
    if (back) back.addEventListener("click", function () { setStep(1); });
  }

  function fillExample() {
    if (state.vehicle === "camper") {
      form.elements.roofLength.value = "450";
      form.elements.roofWidth.value = "200";
      form.elements.roofHeight.value = "12";
      var hatch = form.querySelector('input[value="Dakluik"]');
      if (hatch) {
        hatch.checked = true;
        hatch.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else if (state.vehicle === "boot") {
      form.elements.transomWidth.value = "240";
      form.elements.stanchionDistance.value = "90";
      form.elements.standingHeight.value = "190";
    }
  }

  root.querySelectorAll("[data-diy-vehicle]").forEach(function (button) {
    button.addEventListener("click", function () {
      state.vehicle = button.getAttribute("data-diy-vehicle");
      setStep(1);
    });
  });

  root.querySelectorAll("[data-obstacle] input[type='checkbox']").forEach(function (box) {
    box.addEventListener("change", function () {
      var sizes = box.closest("[data-obstacle]").querySelector("[data-obstacle-size]");
      if (sizes) sizes.hidden = !box.checked;
    });
  });

  root.querySelectorAll('input[name="profile"]').forEach(function (input) {
    input.addEventListener("change", applyProfile);
  });

  root.querySelectorAll("[data-diy-example]").forEach(function (button) {
    button.addEventListener("click", function () {
      fillExample();
    });
  });

  root.querySelectorAll("[data-diy-next-measures]").forEach(function (button) {
    button.addEventListener("click", function () {
      var message = validateMeasures();
      if (message) {
        showError(message);
        return;
      }
      setStep(2);
    });
  });

  root.querySelector("[data-diy-next-usage]").addEventListener("click", function () {
    if (num("dailyWh") <= 0) {
      showError("Vul het dagverbruik in wattuur in, of kies een richting.");
      return;
    }
    var result = state.vehicle === "boot" ? buildBoat() : buildCamper();
    renderResult(result);
    setStep(3);
  });

  root.querySelectorAll("[data-diy-prev]").forEach(function (button) {
    button.addEventListener("click", function () {
      setStep(Math.max(0, state.step - 1));
    });
  });

  applyProfile();
  var preset = new URLSearchParams(window.location.search).get("voertuig");
  if (preset === "camper" || preset === "boot") {
    state.vehicle = preset;
    setStep(1);
  } else {
    setStep(0);
  }
})();
