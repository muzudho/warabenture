const headlines = document.querySelector('.latest-pages .news-headlines');

if (headlines) {
  try {
    const url = new URL('portal-announcement.json', import.meta.url);
    const response = await fetch(url, { cache: 'no-store' });
    if (response.ok) {
      const { message } = await response.json();
      if (typeof message === 'string' && message.trim()) {
        const row = document.createElement('li');
        row.className = 'portal-announcement';
        row.textContent = message;
        headlines.prepend(row);
      }
    }
  } catch {
    // The normal article headlines remain usable if the announcement is unavailable.
  }
}
