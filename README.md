# Jutumasin

Website: https://jutumasin.com/

## Kaardid (cards)

Kõik kaardid on kaustas `cards/`, üks tekstifail iga mängu kohta, eesti ja inglise tekst kõrvuti:

| Fail | Mäng |
|---|---|
| `cards/kohting.txt` | Kohtingukaardid |
| `cards/vurtsikad.txt` | Vürtsikad |
| `cards/paaridele.txt` | Paaridele |
| `cards/tode-voi-tosi.txt` | Tõde või tõsi |
| `cards/tode-voi-tegu.txt` | Tõde või tegu (küsimus + tegu) |
| `cards/tegu-voi-tegu.txt` | Tegu või tegu (lisaks kõik teod failist tode-voi-tegu.txt) |

Uus kaart: lisa faili lõppu plokk, mille id on `[+]`:

```
[+]
et: Eestikeelne tekst
en: English text
```

Seejärel käivita `npm run cards`. See annab uuele kaardile id, kontrollib faile ja ehitab `web/cards.js` (seda faili ei hoita gitis). Testid, veebi avaldamine ja Androidi ehitus teevad seda ka ise.

## Folders

The workspace has exactly three top-level folders:

- `code/` — this Git repository: `cards/` (all card text), `web/` (the game and website), `android/`, `tests/` and `scripts/`.
- `releases/` — signed `Jutumasin.apk` for installation and `Jutumasin.aab` for Google Play.
- `tools/` — SDK, JDK, emulator, caches, generated build files, private signing files and design/store artwork. This folder is outside Git.

## Build and test

From `code/`, run `Build Android.bat` to build the signed APK and AAB and run Android release lint. Both outputs are copied to `../releases/` only after a successful build. `Test Android.bat` opens the emulator and installs the release APK. `Test Android.bat -Rebuild` rebuilds before launching.

The build uses `../tools/gradle-8.13`, `../tools/jdk-17.0.18+8` and `../tools/android-sdk`. Keep the private keystore and signing.properties in `../tools/signing/`; back these up securely. Never commit them. Build output and Gradle project caches stay in `../tools/`.

Install Node.js 24 and Google Chrome, then run `npm ci` and `npm test` from the repository root. Android release builds run the same suite before packaging.

## Releases

For each release, update `web/version.js` with the date (DDMMYYYY) and increment both `build` and Android `code`. Then run `node scripts/version-assets.cjs` to refresh browser asset hashes. Build the signed artifacts, run tests, and commit the source and updated HTML together. The website and Android package use the same release identity.

## AdSense

GitHub Pages uses the GitHub Actions publishing source. The Pages workflow tests a fresh checkout and publishes the `web/` directory only after the suite passes. `web/ads.txt`, `web/app-ads.txt` and `web/CNAME` publish at the website root.

`index.html` includes the AdSense account meta tag. `web-ads.js` loads the publisher's adsbygoogle.js script once, only for jutumasin.com and www.jutumasin.com, and requests ads after the consent callback. It is disabled in the Android WebView, which uses AdMob.

After publishing, check https://jutumasin.com/ads.txt and https://www.jutumasin.com/ads.txt return HTTP 200 and the publisher line. AdSense's dashboard status can lag behind the live file; request a fresh check in AdSense when available.
