/* New Year card shown over the home page. A click anywhere (or Esc) closes it,
   and it stays closed until the browser tab is closed.
   Shown through 8 January 2027 (Korean time). To take it down earlier, remove this script's <script> tag from index.html. */
(function () {
  var KEY = "gplus-greeting-2027";
  var ENDS_AT = Date.parse("2027-01-09T00:00:00+09:00");
  if (Date.now() >= ENDS_AT) return;

  var closed = false;
  try { closed = sessionStorage.getItem(KEY) === "closed"; } catch (e) { /* storage blocked */ }
  if (closed || !window.HTMLDialogElement) return;

  var dialog = document.createElement("dialog");
  dialog.className = "greeting";
  dialog.setAttribute("aria-label", "2027년 새해 인사");

  var button = document.createElement("button");
  button.type = "button";
  button.className = "greeting__card";
  button.title = "클릭하면 닫힙니다";

  var img = document.createElement("img");
  img.width = 1200;
  img.height = 1600;
  img.alt = "2027 정미년 새해 복 많이 받으세요. 한 해 동안 보내주신 마음에 감사드립니다. " +
    "2027년에도 건강하고 평안하시길 바랍니다. (주)지플러스코리아 드림 (클릭하면 닫힙니다)";

  button.appendChild(img);
  dialog.appendChild(button);

  // Clicks on the backdrop are also dispatched to the dialog itself.
  dialog.addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("close", function () {
    try { sessionStorage.setItem(KEY, "closed"); } catch (e) { /* storage blocked */ }
    dialog.remove();
  });

  // Open only once the picture is ready, so an empty box never appears.
  img.addEventListener("load", function () {
    document.body.appendChild(dialog);
    dialog.showModal();
  });
  img.src = "assets/newyear-2027.webp";
})();
