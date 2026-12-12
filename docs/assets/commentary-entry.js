const current = new URL(location.href);
const link = document.querySelector('[data-commentary-destination]');
const target = new URL(link.href);
const legacyBase = new URL(link.dataset.commentaryLegacyBase || current.href, current);
target.search = current.search;
target.hash = current.hash;

for (const parameter of ['kifu', 'commentary']) {
  const source = target.searchParams.get(parameter)?.trim();
  if (!source || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(source)) continue;
  try {
    const file = new URL(source, legacyBase);
    target.searchParams.set(parameter, file.origin === target.origin
      ? file.pathname + file.search + file.hash
      : file.href);
  } catch {
    // Let the editor show its usual error for an invalid URL.
  }
}
link.href = target.href;
location.replace(target.href);
