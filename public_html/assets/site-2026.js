var supportedLocales = ["nl", "en", "fr", "de"];
var pathParts = location.pathname.split("/").filter(Boolean);
if (supportedLocales.indexOf(pathParts[0]) !== -1) {
  try { localStorage.setItem("voryniqPreferredLocale", pathParts[0]); } catch (e) {}
}

function closeLanguageMenus(except) {
  document.querySelectorAll(".lang.open").forEach(function (node) {
    if (node === except) return;
    node.classList.remove("open");
    var b = node.querySelector(".langbtn");
    if (b) b.setAttribute("aria-expanded", "false");
  });
}

document.querySelectorAll(".langbtn").forEach(function (btn) {
  var lang = btn.closest(".lang");
  btn.setAttribute("aria-haspopup", "true");
  btn.setAttribute("aria-expanded", "false");
  var current = document.documentElement.lang;
  lang.querySelectorAll(".langmenu a").forEach(function (a) {
    if (a.getAttribute("href").indexOf("/" + current + "/") === 0) a.setAttribute("aria-current", "true");
  });
  btn.addEventListener("click", function (event) {
    event.stopPropagation();
    closeLanguageMenus(lang);
    var open = lang.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
});
document.addEventListener("click", function () { closeLanguageMenus(); });

var siteHeader = document.querySelector(".site-header");
var menuButton = document.querySelector(".menu-btn");
function setMenu(open) {
  if (!siteHeader || !menuButton) return;
  siteHeader.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", open ? "true" : "false");
}
if (menuButton && siteHeader) {
  var navId = "site-nav";
  var navEl = siteHeader.querySelector(".navlinks");
  if (navEl && !navEl.id) navEl.id = navId;
  menuButton.setAttribute("aria-controls", navEl ? navEl.id : navId);
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.addEventListener("click", function (event) {
    event.stopPropagation();
    setMenu(!siteHeader.classList.contains("open"));
  });
  if (navEl) navEl.addEventListener("click", function (event) {
    if (event.target.closest("a")) setMenu(false);
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 900) setMenu(false);
  });
}
document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape") return;
  closeLanguageMenus();
  if (siteHeader && siteHeader.classList.contains("open")) { setMenu(false); menuButton.focus(); }
});

function enhanceVisuals() {
  document.body.classList.add("voryniq-ready");

  var revealNodes = document.querySelectorAll(".card, .showcase-card, .panel");
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    revealNodes.forEach(function (node) { node.classList.add("is-visible"); });
    return;
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          setTimeout(function (el) { el.style.transitionDelay = ""; }, 900, entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

    revealNodes.forEach(function (node, index) {
      node.style.transitionDelay = (index % 3) * 70 + "ms";
      io.observe(node);
    });
  } else {
    revealNodes.forEach(function (node) { node.classList.add("is-visible"); });
  }
}

function bootSharedEnhancements() {
  enhanceVisuals();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootSharedEnhancements);
} else {
  bootSharedEnhancements();
}
