const current = new URL(location.href);
const version = new URL('./v1/', current);
version.search = current.search;
version.hash = current.hash;
location.replace(version);
