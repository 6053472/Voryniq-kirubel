/* VORYNIQ — site header behaviour. The header works without this file (dropdowns are <details>);
   this adds the mobile menu, hover on desktop, one open dropdown at a time and keyboard closing. */
(function () {
  var root = document.documentElement;
  root.classList.add("vh-js");
  var vh = document.querySelector("[data-vh]");
  if (!vh) return;
  var burger = vh.querySelector(".vh-burger");
  var dds = Array.prototype.slice.call(vh.querySelectorAll(".vh-dd"));
  var desktop = window.matchMedia("(min-width: 1121px)");

  try { localStorage.setItem("voryniqPreferredLocale", root.lang); } catch (e) {}

  // At the very top of the home page the header lies transparently over the Rotterdam photo (CSS: .vq-home .vh.is-top).
  var setTop = function () { vh.classList.toggle("is-top", (window.scrollY || root.scrollTop) < 8); };
  setTop();
  window.addEventListener("scroll", setTop, { passive: true });

  function closeAll(except) {
    dds.forEach(function (d) { if (d !== except) d.open = false; });
  }
  function setMenu(open, focusButton) {
    vh.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    root.classList.toggle("vh-lock", open);
    if (!open && focusButton) burger.focus();
  }

  dds.forEach(function (d) {
    var li = d.parentNode, timer;
    d.addEventListener("toggle", function () { if (d.open && desktop.matches) closeAll(d); });
    li.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse" || !desktop.matches) return;
      clearTimeout(timer);
      if (!d.open) { closeAll(d); d.open = true; d.dataset.hover = "1"; }
    });
    li.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse" || !desktop.matches) return;
      timer = setTimeout(function () { d.open = false; delete d.dataset.hover; }, 180);
    });
    d.querySelector("summary").addEventListener("click", function (e) {
      if (desktop.matches && d.open && d.dataset.hover) { e.preventDefault(); delete d.dataset.hover; }
    });
  });

  document.addEventListener("click", function (e) {
    if (desktop.matches && !e.target.closest(".vh-item")) closeAll();
  });
  vh.addEventListener("focusout", function (e) {
    var d = e.target.closest(".vh-dd");
    if (desktop.matches && d && !d.contains(e.relatedTarget)) d.open = false;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = dds.filter(function (d) { return d.open; })[0];
    if (open) { open.open = false; open.querySelector("summary").focus(); }
    else if (vh.classList.contains("is-open")) setMenu(false, true);
  });
  if (burger) burger.addEventListener("click", function () { setMenu(!vh.classList.contains("is-open")); });
  var onChange = function (e) { if (e.matches) setMenu(false); closeAll(); };
  if (desktop.addEventListener) desktop.addEventListener("change", onChange); else desktop.addListener(onChange);
})();
