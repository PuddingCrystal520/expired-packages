import semver from 'semver';

const floor = v => (v === '0' ? '0.0.0-0' : v);

/** Is `version` inside any of the OSV `affected` entries of one advisory? */
export function isAffected(version, affected) {
  return affected.some(entry =>
    (entry.versions ?? []).includes(version) ||
    (semver.valid(version) && (entry.ranges ?? []).some(range => inRange(version, range))));
}

function inRange(version, range) {
  if (range.type !== 'SEMVER') return false;
  const events = range.events
    .map(event => {
      const [kind, value] = Object.entries(event)[0];
      return { kind, value: floor(value) };
    })
    .filter(event => semver.valid(event.value))
    .sort((a, b) => semver.compare(a.value, b.value));
  let inside = false;
  for (const { kind, value } of events) {
    if (kind === 'introduced' && semver.gte(version, value)) inside = true;
    if (kind === 'fixed' && semver.gte(version, value)) inside = false;
    if (kind === 'last_affected' && semver.gt(version, value)) inside = false;
  }
  return inside;
}

/** The lowest version any advisory applies to, so older installs are not flagged. */
export function firstAffected(affectedLists) {
  const versions = affectedLists.flat()
    .flatMap(entry => entry.ranges ?? [])
    .flatMap(range => range.events)
    .map(event => event.introduced)
    .filter(value => value && semver.valid(floor(value)))
    .sort((a, b) => semver.compare(floor(a), floor(b)));
  return versions[0] ?? '0';
}
