/** The separate data project these scripts read. It is not part of this repo, and the site does not need it. */
export function dataFolder() {
  const folder = process.env.DRYWAY_DATA;
  if (folder) return folder;
  console.error("Set DRYWAY_DATA to the folder of the data project. It is not in this repo; the results it gave are in data/.");
  process.exit(1);
}
