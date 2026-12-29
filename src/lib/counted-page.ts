/** The address analytics may see: report links lose their id, and anything after ? or # is dropped. */
export const countedPage = (path: string) =>
  /^\/report(\/|$)/.test(path) ? '/report' : path.split(/[?#]/)[0];

export const countedUrl = (url: string) => {
  const { origin, pathname } = new URL(url);
  return origin + countedPage(pathname);
};
