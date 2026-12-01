// Slotto: adatta l'altezza del riquadro di prenotazione inserito in un sito.
(function () {
  var origine = new URL(document.currentScript.src).origin;
  if (window.slottoRiquadro) return;
  window.slottoRiquadro = true;

  window.addEventListener("message", function (evento) {
    var dati = evento.data;
    if (evento.origin !== origine || !dati || dati.slotto !== "altezza") return;
    var riquadri = document.querySelectorAll("iframe[data-slotto]");
    for (var i = 0; i < riquadri.length; i++) {
      var r = riquadri[i];
      if (r.contentWindow !== evento.source) continue;
      r.style.height = Math.min(Math.max(Number(dati.altezza) || 0, 200), 5000) + "px";
      // passando al passo successivo si riporta in vista l'inizio
      if (dati.cambiata && r.getBoundingClientRect().top < 0) r.scrollIntoView();
    }
  });

  // se la pagina era già pronta, le si chiede di ripetere l'altezza
  document.querySelectorAll("iframe[data-slotto]").forEach(function (r) {
    if (r.contentWindow) r.contentWindow.postMessage({ slotto: "ripeti" }, origine);
  });
})();
