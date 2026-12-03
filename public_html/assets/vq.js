/* VORYNIQ — page behaviour for generated pages: reveal on scroll, staggered rows and the hero parallax.
   Everything is progressive: without this file every element is visible and static. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  // Reveal sections as they enter the viewport. Elements already on screen are left alone (no flash).
  if ("IntersectionObserver" in window) {
    var nodes = Array.prototype.slice.call(document.querySelectorAll("[data-reveal], [data-stagger]"));
    var limit = window.innerHeight * 0.92;
    var pending = nodes.filter(function (node) {
      if (node.getBoundingClientRect().top < limit) { node.classList.add("is-in"); return false; }
      if (node.hasAttribute("data-stagger")) {
        Array.prototype.forEach.call(node.children, function (child, i) {
          child.style.transitionDelay = Math.min(i, 8) * 70 + "ms";
        });
      }
      return true;
    });
    if (pending.length) {
      document.documentElement.classList.add("rv-on");
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      }, { rootMargin: "0px 0px -12% 0px" });
      pending.forEach(function (node) { io.observe(node); });
    }
  }

  // Hero parallax: the skyline drifts slightly slower than the page.
  var photo = document.querySelector(".hero-photo");
  var hero = photo && photo.parentNode;
  if (photo && hero) {
    var ticking = false;
    var update = function () {
      ticking = false;
      var h = hero.offsetHeight;
      var y = Math.min(window.scrollY, h);
      photo.style.transform = "translate3d(0," + (y / h) * 6 + "%,0)";
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
  }
})();
