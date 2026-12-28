const DEPS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const parts = v => String(v).split('-')[0].split('.').map(Number);

function older(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
}

/**
 * Reads a package.json or package-lock.json (v1 to v3).
 * `minimum` maps a listed package to its first affected version.
 * Returns Map(name -> 'direct' | 'indirect' | 'unknown').
 */
export function readPackages(text, minimum = new Map()) {
  const json = JSON.parse(text);
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('Not a JSON object');
  const found = new Map();
  const add = (name, version, how) => {
    version = typeof version === 'string' ? version : '';
    const alias = version.match(/^npm:(@?[^@]+)(?:@(.*))?$/);
    if (alias) [name, version] = [alias[1], alias[2] || ''];
    if (/^(https?:|git|file:|link:|workspace:|github:)/.test(version)) return; // not from npm
    if (minimum.has(name) && /^\d+\.\d+\.\d+/.test(version) && older(version, minimum.get(name))) return;
    if (found.get(name) !== 'direct') found.set(name, how);
  };

  if (json.packages && typeof json.packages === 'object' && !Array.isArray(json.packages)) {
    const entries = Object.entries(json.packages);
    const direct = new Set();
    for (const [path, pkg] of entries) {
      if (!path.includes('node_modules/')) for (const d of DEPS) Object.keys(obj(obj(pkg)[d])).forEach(n => direct.add(n));
    }
    for (const [path, value] of entries) {
      const pkg = obj(value), at = path.lastIndexOf('node_modules/');
      if (at < 0 || pkg.link) continue;
      if (pkg.resolved && !/registry|npmjs|yarnpkg|npmmirror/.test(pkg.resolved)) continue;
      const folder = path.slice(at + 13);
      add(pkg.name || folder, pkg.version, at === 0 && direct.has(folder) ? 'direct' : 'indirect');
    }
  } else if (json.lockfileVersion) {
    // v1 lockfiles don't record which packages were asked for directly.
    const walk = deps => {
      for (const [name, pkg] of Object.entries(obj(deps))) {
        add(name, obj(pkg).version, 'unknown');
        walk(obj(pkg).dependencies);
      }
    };
    walk(json.dependencies);
  } else {
    for (const d of DEPS) for (const [name, range] of Object.entries(obj(json[d]))) add(name, range, 'direct');
  }
  return found;
}
