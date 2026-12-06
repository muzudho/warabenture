(() => {
  const deadline = Date.parse('2027-01-06T00:00:00+09:00');
  const link = document.getElementById('dev-journal-destination');
  if (!link) return;

  const destination = new URL(link.href);
  destination.search = window.location.search;
  destination.hash = window.location.hash;
  link.href = destination.href;

  if (Date.now() < deadline) window.location.replace(destination.href);
})();
