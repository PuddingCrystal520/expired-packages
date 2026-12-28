# expired-packages

[繁體中文](README.zh-TW.md)

**How many expired packages are in your project?** Paste your `package.json` and get a receipt: which packages have a long-public vulnerability that the latest npm release still hasn't fixed, and what to switch to.

**[Open the website](https://puddingcrystal520.github.io/expired-packages/)**

- Your file is checked in the browser and never uploaded.
- `package-lock.json` works too, so indirect dependencies are caught.
- The data is refreshed every day.
- Share your result as a picture. English and Traditional Chinese.

## What gets listed

A package is listed when all four are true:

1. More than 100,000 weekly downloads
2. A published vulnerability of moderate severity or higher
3. Public for more than 90 days
4. The `latest` version on npm is still in the affected range

Being listed does not mean your project is exploitable. That depends on how you use the package. Not being listed does not mean a package is safe.

The nudge is for those of us still installing these packages, not for maintainers. Many of them work for free, and they are free to stop.

## What gets recommended

A replacement package is suggested only when it:

1. Does the same main job as the original
2. Has no known unfixed vulnerability of moderate severity or higher
3. Has over 100,000 weekly downloads and a release in the past year
4. Lowers the original risk instead of carrying the same one over

Node.js versions, frameworks and licenses vary, so check those against your own project. When nothing fits, the list says so.

These are checked by hand when a note is written, not by the daily update.

## Run it locally

Needs Node 22 or later. Refreshing the data also needs `unzip`.

```sh
npm install
npm start          # open the website
npm run update     # rebuild the data, downloads about 230 MB
npm test
```

## Is something listed by mistake?

Open an issue with evidence, such as the fixed version or a corrected advisory.

- `data/notes.json`: the problem and the replacement for each package, written by hand
- `data/excluded.json`: packages that should not be listed, and why
- `data/pending.json`: new matches waiting for a person to check them before they are listed
- `data/fixed.json`: packages whose latest version is no longer affected

## Data sources

Vulnerabilities come from the [GitHub Advisory Database](https://github.com/advisories) (CC BY 4.0) through [OSV.dev](https://osv.dev). Downloads and versions come from npm.

Code is under the [MIT License](LICENSE).
