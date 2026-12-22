(function () {
  "use strict";

  var config = window.VSTORE_CONFIG || {};
  var products = window.VSTORE_PRODUCTS || [];
  var userAgent = navigator.userAgent || "";
  var isIOS = /iP(hone|ad|od)/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isIOSWebView = isIOS && /AppleWebKit/i.test(userAgent) && !/Safari/i.test(userAgent);
  var isTelegramWebView = /Telegram/i.test(userAgent) || typeof window.TelegramWebviewProxy !== "undefined";

  if (isIOS) {
    document.documentElement.classList.add("is-ios");
  }

  if (isIOSWebView || isTelegramWebView) {
    document.documentElement.classList.add("is-mobile-webview");
  }

  if (isTelegramWebView) {
    document.documentElement.classList.add("is-telegram-webview");
  }

  function applyConfiguredLinks() {
    var links = {
      telegram: config.telegram,
      support: config.support,
      channel: config.channel,
      reviews: config.reviews
    };

    Object.keys(links).forEach(function (key) {
      if (!links[key]) return;
      document.querySelectorAll("[data-" + key + "]").forEach(function (link) {
        link.href = links[key];
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      });
    });

    var telegramHandle = document.getElementById("telegram-handle");
    if (telegramHandle && config.telegramHandle) {
      telegramHandle.textContent = config.telegramHandle;
    }

    var responseTime = document.getElementById("response-time");
    if (responseTime && config.responseTime) {
      responseTime.textContent = config.responseTime;
    }
  }

  function initSupportWidget() {
    if (document.querySelector("[data-support-widget]")) return;

    var supportUrl = config.support || "https://t.me/VstoreSupportBot";
    var supportHandle = config.supportHandle || "@VstoreSupportBot";
    var widget = document.createElement("div");
    widget.className = "support-widget";
    widget.setAttribute("data-support-widget", "");
    widget.innerHTML =
      '<button class="store-help" type="button" aria-label="Открыть поддержку" aria-haspopup="dialog" aria-expanded="false" data-support-open>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11a9 9 0 0 1-12 8.5L3 21l1.5-5A9 9 0 1 1 21 11Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1"/></svg>' +
        '<span>Помощь</span>' +
      '</button>' +
      '<div class="support-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="support-modal-title" data-support-modal>' +
        '<button class="support-modal__backdrop" type="button" tabindex="-1" aria-hidden="true" data-support-close></button>' +
        '<div class="support-modal__dialog">' +
          '<button class="support-modal__close" type="button" aria-label="Закрыть" data-support-close>×</button>' +
          '<h2 id="support-modal-title">Нужна помощь?</h2>' +
          '<p class="support-modal__lead">Поищите ответ в FAQ или напишите нам в Telegram.</p>' +
          '<div class="support-modal__choices">' +
            '<a class="support-modal__choice" href="faq.html" data-support-faq>' +
              '<span class="support-modal__choice-icon" aria-hidden="true">?</span>' +
              '<span><strong>Частые вопросы</strong><small>Оплата, заказы, гарантии и аккаунты</small></span>' +
              '<i aria-hidden="true">→</i>' +
            '</a>' +
            '<a class="support-modal__choice support-modal__choice--primary" href="' + supportUrl + '" target="_blank" rel="noopener noreferrer">' +
              '<span class="support-modal__choice-icon" aria-hidden="true">•••</span>' +
              '<span><strong>Написать в поддержку</strong><small>' + supportHandle + '</small></span>' +
              '<i aria-hidden="true">→</i>' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(widget);

    var trigger = widget.querySelector("[data-support-open]");
    var modal = widget.querySelector("[data-support-modal]");
    var closeButtons = widget.querySelectorAll("[data-support-close]");
    var faqLink = widget.querySelector("[data-support-faq]");
    var lastFocused = null;

    function getFocusableElements() {
      return Array.prototype.slice.call(modal.querySelectorAll(".support-modal__close, a[href]"));
    }

    function openModal() {
      lastFocused = document.activeElement;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      trigger.setAttribute("aria-expanded", "true");
      document.body.classList.add("support-modal-open");

      var focusable = getFocusableElements();
      if (focusable.length) focusable[0].focus();
    }

    function closeModal(restoreFocus) {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      trigger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("support-modal-open");

      if (restoreFocus !== false && lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }

    trigger.addEventListener("click", openModal);
    closeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        closeModal(true);
      });
    });
    if (faqLink) {
      faqLink.addEventListener("click", function () {
        closeModal(false);
      });
    }

    document.addEventListener("keydown", function (event) {
      if (!modal.classList.contains("is-open")) return;

      if (event.key === "Escape") {
        event.preventDefault();
        closeModal(true);
        return;
      }

      if (event.key !== "Tab" || modal.getAttribute("aria-modal") === "false") return;
      var focusable = getFocusableElements();
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    return closeModal;
  }

  function hydrateFeaturedProducts() {
    document.querySelectorAll("[data-featured-product]").forEach(function (card) {
      var slug = card.getAttribute("data-featured-product");
      var product = products.find(function (item) {
        return item.slug === slug;
      });

      if (!product) {
        card.hidden = true;
        return;
      }

      var image = card.querySelector("img");
      var mobileSource = card.querySelector("source[media]");
      var title = card.querySelector("h3");
      var price = card.querySelector("p");
      var displayTitle = product.featuredTitle || product.title;
      var fallbackImage = image ? image.getAttribute("src") : "";
      var fallbackMobileImage = mobileSource ? mobileSource.getAttribute("srcset") : "";

      if (image) {
        image.addEventListener("error", function restoreFeaturedImage() {
          image.removeEventListener("error", restoreFeaturedImage);
          if (mobileSource && fallbackMobileImage) {
            mobileSource.srcset = fallbackMobileImage;
          }
          if (fallbackImage) {
            image.src = fallbackImage;
          }
        });
        image.src = product.featuredImage || product.image;
        image.alt = displayTitle;
      }
      if (mobileSource && product.featuredMobileImage) {
        mobileSource.srcset = product.featuredMobileImage;
      }
      if (title) title.textContent = displayTitle;
      if (price) price.textContent = product.priceFrom;
    });
  }

  function initScrollReveal() {
    var targets = Array.prototype.slice.call(document.querySelectorAll(".reveal-group, .reveal"));
    if (!targets.length) return;

    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || window.matchMedia("(pointer: coarse)").matches) {
      targets.forEach(function (target) {
        target.classList.add("is-visible");
      });
      return;
    }

    var observer = null;
    var ticking = false;

    function reveal(target) {
      if (target.classList.contains("is-visible")) return;
      target.classList.add("is-visible");
      if (observer) observer.unobserve(target);
      window.setTimeout(function () {
        target.classList.remove("is-reveal-pending");
      }, 1100);
    }

    function isInsideRevealZone(target) {
      var rect = target.getBoundingClientRect();
      var viewportHeight = window.innerHeight || document.documentElement.clientHeight;

      // Content restored above the viewport must stay readable after back/forward navigation.
      if (rect.bottom <= 0) return true;
      return rect.top <= viewportHeight * 0.78 && rect.bottom >= 0;
    }

    function checkVisibility() {
      targets.forEach(function (target) {
        if (isInsideRevealZone(target)) reveal(target);
      });
      ticking = false;
    }

    targets.forEach(function (target) {
      if (isInsideRevealZone(target)) {
        target.classList.add("is-visible");
      } else {
        target.classList.add("is-reveal-pending");
      }
    });

    if ("IntersectionObserver" in window) {
      try {
        observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) reveal(entry.target);
          });
        }, {
          root: null,
          rootMargin: "0px 0px -22% 0px",
          threshold: 0.01
        });

        targets.forEach(function (target) {
          if (!target.classList.contains("is-visible")) observer.observe(target);
        });
      } catch (error) {
        observer = null;
      }
    }

    function requestCheck() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(checkVisibility);
    }

    window.addEventListener("scroll", requestCheck, { passive: true });
    window.addEventListener("resize", requestCheck, { passive: true });
    window.addEventListener("pageshow", requestCheck, { passive: true });
    window.setTimeout(requestCheck, 250);
    window.setTimeout(requestCheck, 1000);
  }

  function initHeroIntro() {
    var hero = document.querySelector(".hero__inner");
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    document.body.classList.add("hero-intro-pending");

    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        document.body.classList.add("hero-intro-active");
      });
    });

    window.setTimeout(function () {
      document.body.classList.remove("hero-intro-pending", "hero-intro-active");
    }, 1900);
  }

  function normalizePath(pathname) {
    return pathname.replace(/\/(?:index\.html)?$/, "/");
  }

  function initCurrentPageScroll() {
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    document.addEventListener("click", function (event) {
      var link = event.target.closest("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;

      var linkUrl;
      try {
        linkUrl = new URL(link.getAttribute("href"), window.location.href);
      } catch (error) {
        return;
      }

      var sameOrigin = linkUrl.origin === window.location.origin;
      var samePath = normalizePath(linkUrl.pathname) === normalizePath(window.location.pathname);
      var sameSearch = linkUrl.search === window.location.search || linkUrl.search === "";
      if (!sameOrigin || !samePath || !sameSearch) return;

      event.preventDefault();
      if (link.closest(".cart-panel")) window.VSTORE_CART.close();
      if (link.closest(".favorites-panel")) window.VSTORE_FAVORITES.close();
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: reduceMotion ? "auto" : "smooth"
      });

      if (linkUrl.hash && window.history && window.history.replaceState) {
        window.history.replaceState(null, "", linkUrl.pathname + linkUrl.search);
      }
    });
  }

  function initParallax() {
    if (
      isTelegramWebView ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(hover: none), (pointer: coarse)").matches
    ) return;
    var orb1 = document.querySelector(".bg-glow__orb--1");
    var orb2 = document.querySelector(".bg-glow__orb--2");
    if (!orb1 || !orb2) return;

    var scrollTicking = false;
    var pointerTicking = false;

    function updateScroll() {
      var y = window.scrollY;
      orb1.style.transform = "translateX(-50%) translateY(" + y * 0.22 + "px)";
      orb2.style.transform = "translateY(" + y * -0.12 + "px)";
      scrollTicking = false;
    }

    window.addEventListener("scroll", function () {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(updateScroll);
    }, { passive: true });

    window.addEventListener("pointermove", function (event) {
      if (pointerTicking) return;
      pointerTicking = true;
      window.requestAnimationFrame(function () {
        var x = (event.clientX / window.innerWidth - 0.5) * 20;
        var y = (event.clientY / window.innerHeight - 0.5) * 20;
        document.documentElement.style.setProperty("--mouse-x", x.toFixed(2) + "px");
        document.documentElement.style.setProperty("--mouse-y", y.toFixed(2) + "px");
        pointerTicking = false;
      });
    }, { passive: true });

    updateScroll();
  }

  function initStoreNavigation(closeSupport) {
    var header = document.querySelector(".header");
    var mobile = window.matchMedia("(max-width: 760px)");
    var dock = document.createElement("nav");
    dock.className = "dock";
    dock.setAttribute("aria-label", "Магазин");
    dock.innerHTML =
      '<a href="index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10 12 3l9 7v11h-7v-7h-4v7H3z"/></svg>Главная</a>' +
      '<a href="catalog.html"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>Каталог</a>';
    if (document.body.classList.contains("home-page")) dock.firstChild.setAttribute("aria-current", "page");
    if (document.querySelector("[data-catalog-grid], .product-page")) dock.lastChild.setAttribute("aria-current", "page");
    header.after(dock);

    var main = document.querySelector("main");
    var dialogs = document.querySelectorAll(".cart-panel, .favorites-panel, .support-modal, .steam-login-modal");
    function syncPanels() {
      var panelOpen = mobile.matches && document.body.matches(".cart-open, .favorites-open, .support-modal-open");
      main.inert = panelOpen;
      header.inert = panelOpen;
    }
    new MutationObserver(syncPanels).observe(document.body, { attributes: true, attributeFilter: ["class"] });

    dock.addEventListener("click", function (event) {
      var tab = event.target.closest("button, a");
      if (!tab) return;
      var alreadyOpen = tab.getAttribute("aria-expanded") === "true";
      var steamClose = document.querySelector(".steam-login-modal.is-open .steam-login-modal__close");
      if (steamClose) steamClose.click();
      if (document.body.classList.contains("cart-open")) window.VSTORE_CART.close(false);
      if (document.body.classList.contains("favorites-open")) window.VSTORE_FAVORITES.close(false);
      if (document.body.classList.contains("support-modal-open")) closeSupport(false);
      if (alreadyOpen) {
        event.stopPropagation();
        tab.focus({ preventScroll: true });
      }
    }, true);

    function placeActions() {
      dialogs.forEach(function (dialog) {
        dialog.setAttribute("aria-modal", String(!mobile.matches));
      });
      syncPanels();
      var target = mobile.matches ? dock : header;
      target.append(document.querySelector(".header-favorites"), document.querySelector(".header-cart"), document.querySelector(".store-help"));
    }

    placeActions();
    mobile.addEventListener("change", placeActions);
  }

  function start() {
    var year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    applyConfiguredLinks();
    Promise.resolve(window.VSTORE_PRODUCTS_READY || products).then(function () {
      products = window.VSTORE_PRODUCTS || products;
      hydrateFeaturedProducts();
    }).catch(hydrateFeaturedProducts);
    initHeroIntro();
    var closeSupport = initSupportWidget();
    initStoreNavigation(closeSupport);
    initScrollReveal();
    initCurrentPageScroll();
    initParallax();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
