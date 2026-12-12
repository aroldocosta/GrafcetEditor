/**
 * Mobile Navigation, Touch Gestures, Auto-Follow & PWA Lifecycle (GrafcetEditor)
 * Isolado de script.js para manter 100% de compatibilidade com desktop.
 */
(function () {
  "use strict";

  const isCompactViewport = () =>
    window.innerWidth <= 768 ||
    (window.innerHeight <= 520 && window.matchMedia("(pointer: coarse)").matches);

  /* ==========================================================================
     1. Drawer de Paleta e Menu Suspenso Mobile
     ========================================================================== */
  const paletteBtn = document.getElementById("btn-mobile-palette");
  const menuBtn = document.getElementById("btn-mobile-menu");
  const backdrop = document.getElementById("mobile-drawer-backdrop");
  const grafcetPalette = document.getElementById("palette");
  const ladderPalette = document.getElementById("ladder-palette");

  function closeDrawers() {
    document.body.classList.remove("mobile-palette-open", "mobile-menu-open");
  }

  function syncMobileMenuSummary() {
    const projectLabel = document.getElementById("current-project-label");
    const mobileSummary = document.getElementById("mobile-project-summary");
    if (projectLabel && mobileSummary) {
      mobileSummary.textContent = `📄 ${projectLabel.textContent || "Sem título"}`;
    }

    const platformBtn = document.getElementById("platform-badge-btn");
    const mobilePlatformBtn = document.getElementById("mobile-platform-btn");
    if (platformBtn && mobilePlatformBtn) {
      const text = platformBtn.innerText.replace(/▾/g, "").trim();
      mobilePlatformBtn.textContent = text || "Plataforma";
    }
  }

  paletteBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !document.body.classList.contains("mobile-palette-open");
    closeDrawers();
    if (willOpen) {
      document.body.classList.add("mobile-palette-open");
    }
  });

  menuBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !document.body.classList.contains("mobile-menu-open");
    closeDrawers();
    if (willOpen) {
      syncMobileMenuSummary();
      document.body.classList.add("mobile-menu-open");
    }
  });

  backdrop?.addEventListener("click", closeDrawers);

  document.getElementById("mobile-platform-btn")?.addEventListener("click", closeDrawers);
  document.getElementById("btn-mobile-new")?.addEventListener("click", () => {
    closeDrawers();
    if (typeof window.newDiagram === "function") window.newDiagram();
  });
  document.getElementById("btn-mobile-open")?.addEventListener("click", () => {
    closeDrawers();
    if (typeof window.openProject === "function") window.openProject();
  });
  document.getElementById("btn-mobile-save")?.addEventListener("click", () => {
    closeDrawers();
    if (typeof window.saveProject === "function") window.saveProject();
  });
  document.getElementById("btn-mobile-compile")?.addEventListener("click", () => {
    closeDrawers();
    if (typeof window.doCompile === "function") window.doCompile();
  });
  document.getElementById("btn-mobile-fit-content")?.addEventListener("click", () => {
    closeDrawers();
    if (typeof window.zoomToContent === "function") {
      window.zoomToContent();
    } else if (typeof window.zoomToFit === "function") {
      window.zoomToFit();
    }
  });

  // Inserção por toque/clique na paleta GRAFCET no mobile
  grafcetPalette?.addEventListener("click", (e) => {
    if (!isCompactViewport()) return;
    const box = e.target.closest(".box");
    if (!box) return;

    let type = "active_step";
    if (box.classList.contains("start_step")) type = "start_step";
    else if (box.classList.contains("active_step")) type = "active_step";
    else if (box.classList.contains("or_divergence")) type = "or_divergence";
    else if (box.classList.contains("or_convergence")) type = "or_convergence";
    else if (box.classList.contains("and_divergence")) type = "and_divergence";
    else if (box.classList.contains("and_convergence")) type = "and_convergence";

    if (typeof window.insertGrafcetComponentAtViewportCenter === "function") {
      window.insertGrafcetComponentAtViewportCenter(type);
    }
    closeDrawers();
  });

  // Fechar drawer Ladder automaticamente após inserir ferramenta no mobile
  ladderPalette?.addEventListener("click", (e) => {
    if (!isCompactViewport()) return;
    if (e.target.closest("[data-ladder-tool], #btn-ladder-add-rung")) {
      closeDrawers();
    }
  });

  /* ==========================================================================
     2. Navegação Tátil no Canvas GRAFCET (Pan 1 Dedo + Pinch-to-Zoom 2 Dedos)
     ========================================================================== */
  const canvasViewport = document.getElementById("canvas-viewport");
  let lastManualPanAt = 0;

  if (canvasViewport) {
    let gestureMode = "none"; // 'none' | 'pan' | 'pinch'
    let startTouchX = 0;
    let startTouchY = 0;
    let startScrollLeft = 0;
    let startScrollTop = 0;
    let panActivated = false;

    let pinchStartDist = 0;
    let pinchStartZoom = 1.0;
    let pinchLastMidX = 0;
    let pinchLastMidY = 0;

    function getTouchDistance(t1, t2) {
      return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }

    function getTouchMidpoint(t1, t2) {
      return {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2
      };
    }

    canvasViewport.addEventListener(
      "touchstart",
      (e) => {
        if (e.target.closest("#nav-controls")) return;

        if (e.touches.length === 1) {
          gestureMode = "pan";
          panActivated = false;
          startTouchX = e.touches[0].clientX;
          startTouchY = e.touches[0].clientY;
          startScrollLeft = canvasViewport.scrollLeft;
          startScrollTop = canvasViewport.scrollTop;
        } else if (e.touches.length === 2) {
          gestureMode = "pinch";
          panActivated = true;
          pinchStartDist = getTouchDistance(e.touches[0], e.touches[1]) || 1;
          pinchStartZoom = typeof window.getCurrentZoom === "function" ? window.getCurrentZoom() : 1.0;
          const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
          pinchLastMidX = mid.x;
          pinchLastMidY = mid.y;
          e.preventDefault();
        }
      },
      { passive: false }
    );

    canvasViewport.addEventListener(
      "touchmove",
      (e) => {
        if (e.target.closest("#nav-controls")) return;

        if (gestureMode === "pan" && e.touches.length === 1) {
          const dx = e.touches[0].clientX - startTouchX;
          const dy = e.touches[0].clientY - startTouchY;
          if (!panActivated && Math.hypot(dx, dy) > 6) {
            panActivated = true;
          }
          if (panActivated) {
            e.preventDefault();
            canvasViewport.scrollLeft = startScrollLeft - dx;
            canvasViewport.scrollTop = startScrollTop - dy;
            lastManualPanAt = Date.now();
          }
        } else if (e.touches.length === 2) {
          if (gestureMode !== "pinch") {
            gestureMode = "pinch";
            pinchStartDist = getTouchDistance(e.touches[0], e.touches[1]) || 1;
            pinchStartZoom = typeof window.getCurrentZoom === "function" ? window.getCurrentZoom() : 1.0;
            const initialMid = getTouchMidpoint(e.touches[0], e.touches[1]);
            pinchLastMidX = initialMid.x;
            pinchLastMidY = initialMid.y;
          }

          e.preventDefault();
          const dist = getTouchDistance(e.touches[0], e.touches[1]);
          const mid = getTouchMidpoint(e.touches[0], e.touches[1]);

          if (typeof window.setZoom === "function" && pinchStartDist > 0) {
            const targetZoom = pinchStartZoom * (dist / pinchStartDist);
            window.setZoom(targetZoom, mid.x, mid.y);
          }

          canvasViewport.scrollLeft -= mid.x - pinchLastMidX;
          canvasViewport.scrollTop -= mid.y - pinchLastMidY;
          pinchLastMidX = mid.x;
          pinchLastMidY = mid.y;
          lastManualPanAt = Date.now();
        }
      },
      { passive: false }
    );

    const endGesture = (e) => {
      if (e.touches.length === 1) {
        gestureMode = "pan";
        panActivated = false;
        startTouchX = e.touches[0].clientX;
        startTouchY = e.touches[0].clientY;
        startScrollLeft = canvasViewport.scrollLeft;
        startScrollTop = canvasViewport.scrollTop;
      } else if (e.touches.length === 0) {
        gestureMode = "none";
        panActivated = false;
      }
    };

    canvasViewport.addEventListener("touchend", endGesture, { passive: true });
    canvasViewport.addEventListener("touchcancel", endGesture, { passive: true });
  }

  /* ==========================================================================
     3. Auto-Follow na Simulação GRAFCET
     ========================================================================== */
  const autoFollowBtn = document.getElementById("dock-autofollow-btn");
  let autoFollowEnabled = window.innerWidth <= 768;

  function syncAutoFollowUI() {
    if (!autoFollowBtn) return;
    autoFollowBtn.classList.toggle("active", autoFollowEnabled);
    autoFollowBtn.setAttribute("aria-pressed", String(autoFollowEnabled));
  }

  syncAutoFollowUI();

  autoFollowBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    autoFollowEnabled = !autoFollowEnabled;
    syncAutoFollowUI();
    if (autoFollowEnabled) {
      lastManualPanAt = 0;
      centerOnActiveStep();
    }
  });

  function centerOnActiveStep() {
    if (!autoFollowEnabled || !canvasViewport || !isCompactViewport()) return;
    if (document.body.classList.contains("lang-ladder")) return;
    if (Date.now() - lastManualPanAt < 2500) return;

    const activeBox = document.querySelector("#canvas .box.sim-active-step");
    if (!activeBox) return;

    const zoom = typeof window.getCurrentZoom === "function" ? window.getCurrentZoom() : 1.0;
    const canvasOffset = 60;
    const bx = (parseFloat(activeBox.style.left) || 0) + (activeBox.offsetWidth || 100) / 2;
    const by = (parseFloat(activeBox.style.top) || 0) + (activeBox.offsetHeight || 100) / 2;

    const targetLeft = Math.max(0, canvasOffset + bx * zoom - canvasViewport.clientWidth / 2);
    const targetTop = Math.max(0, canvasOffset + by * zoom - canvasViewport.clientHeight / 2);

    canvasViewport.scrollTo({
      left: targetLeft,
      top: targetTop,
      behavior: "smooth"
    });
  }

  window.addEventListener("grafcet:active-steps", () => {
    centerOnActiveStep();
  });

  /* ==========================================================================
     4. Screen Wake Lock durante Simulação + Auto-Save em Background
     ========================================================================== */
  let wakeLockSentinel = null;
  let simActive = false;

  async function requestWakeLock() {
    if (!("wakeLock" in navigator) || wakeLockSentinel) return;
    try {
      wakeLockSentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinel.addEventListener("release", () => {
        wakeLockSentinel = null;
      });
    } catch (_) {
      // Silencioso quando bateria baixa ou navegador nega Wake Lock
    }
  }

  async function releaseWakeLock() {
    if (!wakeLockSentinel) return;
    try {
      await wakeLockSentinel.release();
    } catch (_) {
      // Ignore
    } finally {
      wakeLockSentinel = null;
    }
  }

  window.addEventListener("grafcet:simulation-state", (e) => {
    simActive = Boolean(e.detail?.active);
    if (simActive) {
      requestWakeLock();
      if (isCompactViewport()) {
        autoFollowEnabled = true;
        syncAutoFollowUI();
        setTimeout(centerOnActiveStep, 120);
      }
    } else {
      releaseWakeLock();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (typeof window.saveDiagramToStorage === "function") {
        window.saveDiagramToStorage();
      }
    } else if (document.visibilityState === "visible" && simActive) {
      requestWakeLock();
    }
  });

  window.addEventListener("pagehide", () => {
    if (typeof window.saveDiagramToStorage === "function") {
      window.saveDiagramToStorage();
    }
  });

  /* ==========================================================================
     5. PWA: Service Worker, Banner de Atualização e Instalação Android/iOS
     ========================================================================== */
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById("btn-mobile-install-pwa");

  function showPwaBanner(id, message, primaryLabel, onPrimary, onDismiss) {
    if (document.getElementById(id)) return;
    const banner = document.createElement("div");
    banner.id = id;
    banner.className = "pwa-banner show";
    banner.innerHTML = `
      <div class="pwa-banner-text">${message}</div>
      <div class="pwa-banner-actions">
        ${primaryLabel ? `<button type="button" class="pwa-banner-btn primary">${primaryLabel}</button>` : ""}
        <button type="button" class="pwa-banner-btn ghost" aria-label="Fechar">Fechar</button>
      </div>
    `;

    if (primaryLabel && typeof onPrimary === "function") {
      banner.querySelector(".pwa-banner-btn.primary")?.addEventListener("click", () => {
        onPrimary(banner);
      });
    }
    banner.querySelector(".pwa-banner-btn.ghost")?.addEventListener("click", () => {
      banner.remove();
      if (typeof onDismiss === "function") onDismiss();
    });

    document.body.appendChild(banner);
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) {
      installBtn.style.display = "flex";
    }
  });

  installBtn?.addEventListener("click", async () => {
    closeDrawers();
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch (_) {
      // Ignore
    }
    deferredInstallPrompt = null;
    installBtn.style.display = "none";
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.style.display = "none";
  });

  function maybeShowIosInstallHint() {
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const dismissed = localStorage.getItem("grafcet_ios_install_dismissed") === "1";

    if (isIos && !isStandalone && !dismissed && isCompactViewport()) {
      setTimeout(() => {
        showPwaBanner(
          "pwa-ios-install-banner",
          "Instale este editor como App: toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>.",
          null,
          null,
          () => localStorage.setItem("grafcet_ios_install_dismissed", "1")
        );
      }, 2500);
    }
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (!["http:", "https:"].includes(window.location.protocol)) return;

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register("./sw.js")
      .then((registration) => {
        const promptUpdate = (worker) => {
          if (!worker) return;
          showPwaBanner(
            "pwa-update-banner",
            "Nova versão do <strong>GrafcetEditor</strong> disponível.",
            "Atualizar",
            (banner) => {
              banner.remove();
              worker.postMessage({ type: "SKIP_WAITING" });
            }
          );
        };

        if (registration.waiting) {
          promptUpdate(registration.waiting);
        }

        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              promptUpdate(newWorker);
            }
          });
        });
      })
      .catch((err) => {
        console.warn("[PWA] Falha ao registrar Service Worker:", err);
      });
  }

  window.addEventListener("load", () => {
    registerServiceWorker();
    maybeShowIosInstallHint();
  });
})();
