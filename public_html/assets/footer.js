/* VORYNIQ — site footer behaviour: copy buttons, contact dialog (posts to /contact-handler.php), back to top, current year. */
(function () {
  "use strict";
  var footer = document.querySelector(".vf");
  if (!footer) return;

  /* Pages that switch language with ?lang= (React pages, support) carry the other language as a <template>. */
  var requested = new URLSearchParams(location.search).get("lang");
  var alternate = requested && document.querySelector('template[data-vf-lang="' + requested + '"]');
  if (alternate && footer.getAttribute("data-lang") !== requested) {
    var replacement = alternate.content.querySelector(".vf");
    if (replacement) {
      footer.parentNode.replaceChild(document.importNode(replacement, true), footer);
      footer = document.querySelector(".vf");
    }
  }

  var MESSAGES = {
    nl: { copied: "Gekopieerd", sending: "Versturen…", sent: "Bedankt, je bericht is verstuurd. Referentie: ", failed: "Versturen is niet gelukt. Probeer het opnieuw of mail naar info@voryniq.com.", busy: "Je hebt net een bericht verstuurd. Probeer het over een halve minuut opnieuw." },
    en: { copied: "Copied", sending: "Sending…", sent: "Thank you, your message has been sent. Reference: ", failed: "Sending failed. Please try again or email info@voryniq.com.", busy: "You just sent a message. Please try again in half a minute." },
    de: { copied: "Kopiert", sending: "Wird gesendet…", sent: "Vielen Dank, Ihre Nachricht wurde gesendet. Referenz: ", failed: "Senden fehlgeschlagen. Bitte versuchen Sie es erneut oder schreiben Sie an info@voryniq.com.", busy: "Sie haben gerade eine Nachricht gesendet. Bitte versuchen Sie es in einer halben Minute erneut." },
    fr: { copied: "Copié", sending: "Envoi…", sent: "Merci, votre message a été envoyé. Référence : ", failed: "L’envoi a échoué. Réessayez ou écrivez à info@voryniq.com.", busy: "Vous venez d’envoyer un message. Réessayez dans une demi-minute." }
  };
  var t = MESSAGES[footer.getAttribute("data-lang")] || MESSAGES.en;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  footer.querySelectorAll("[data-vf-year]").forEach(function (node) { node.textContent = String(new Date().getFullYear()); });

  footer.querySelectorAll("[data-vf-top]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  });

  /* Copy buttons */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = text; area.setAttribute("readonly", ""); area.style.position = "fixed"; area.style.opacity = "0";
      document.body.appendChild(area); area.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(area);
      if (ok) { resolve(); } else { reject(new Error("copy failed")); }
    });
  }
  var live = footer.querySelector("[data-vf-live]");
  footer.querySelectorAll(".vf-copy").forEach(function (button) {
    button.addEventListener("click", function () {
      var text = button.getAttribute("data-copy") || "";
      if (!text) return;
      copyText(text).then(function () {
        button.classList.add("is-done");
        if (live) live.textContent = t.copied + ": " + text;
        setTimeout(function () { button.classList.remove("is-done"); }, 1600);
      }).catch(function () {});
    });
  });

  /* Contact dialog */
  var dialog = document.getElementById("vf-dialog");
  if (!dialog) return;
  var form = dialog.querySelector("form.vf-form");
  var status = dialog.querySelector(".vf-status");
  var submit = form.querySelector('button[type="submit"]');
  var submitLabel = submit.textContent;
  var opener = null;

  function openDialog(trigger) {
    opener = trigger || null;
    if (typeof dialog.showModal === "function") { dialog.showModal(); } else { dialog.setAttribute("open", ""); }
    var first = form.querySelector('input[name="name"]');
    if (first) first.focus();
  }
  function closeDialog() {
    if (typeof dialog.close === "function") { dialog.close(); } else { dialog.removeAttribute("open"); }
  }
  dialog.addEventListener("close", function () { if (opener) opener.focus(); });
  document.querySelectorAll("[data-vf-open]").forEach(function (trigger) {
    trigger.addEventListener("click", function () { openDialog(trigger); });
  });
  dialog.querySelectorAll("[data-vf-close]").forEach(function (button) { button.addEventListener("click", closeDialog); });
  dialog.addEventListener("click", function (event) { if (event.target === dialog) closeDialog(); });

  function showStatus(message, isError) {
    status.textContent = message;
    status.classList.toggle("is-error", !!isError);
    status.hidden = false;
  }

  var busy = false;
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    busy = true; submit.disabled = true; submit.textContent = t.sending; status.hidden = true;
    var fields = new FormData(form);
    fields.set("page", location.pathname);
    fetch("/contact-handler.php", { credentials: "same-origin", cache: "no-store" })
      .then(function (response) { if (!response.ok) throw new Error("token"); return response.json(); })
      .then(function (data) {
        if (!data.token) throw new Error("token");
        fields.set("token", data.token);
        return fetch("/contact-handler.php", { method: "POST", body: fields, credentials: "same-origin" });
      })
      .then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (data) {
          if (response.status === 429) { showStatus(t.busy, true); return; }
          if (!response.ok || !data.ok) throw new Error("send");
          showStatus(t.sent + data.reference, false);
          form.reset();
          if (typeof window.gtag === "function") window.gtag("event", "generate_lead", { form_name: "footer_contact" });
        });
      })
      .catch(function () { showStatus(t.failed, true); })
      .then(function () { busy = false; submit.disabled = false; submit.textContent = submitLabel; });
  });
})();
