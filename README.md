# Jutumasin

Website: https://jutumasin.com/

## Kaardid

Kaardid on peakaustas, üks fail iga mängu kohta, ainult eesti keeles:

- `kohting.txt`, `vurtsikad.txt`, `paaridele.txt`, `tode-voi-tosi.txt`: üks rida = üks kaart. Tegevuse kaardi ette kirjuta `Tegevus:`.
- `tode-voi-tegu.txt`: küsimus ja selle all `Tegu:` rida.
- `tegu-voi-tegu.txt`: üks rida = üks tegu. Kõik teod failist tode-voi-tegu.txt tulevad siia ise juurde.

Ingliskeelne tõlge on eraldi failis `dev/english.json` (eestikeelne tekst → ingliskeelne). Kui kaardil tõlget veel pole, näidatakse inglise keeles eestikeelset teksti ja `npm run cards` loetleb puuduvad tõlked.

Kaartidest tehakse mängu fail `web/cards.js` käsuga `npm run cards` (kaustas `dev/`). Testid, veebi avaldamine ja Androidi ehitus teevad seda ise.

## Folders

The workspace has exactly three top-level folders:

- `code/` — this Git repository: the deck files, `web/` (the game and website), `android/` and `dev/` (npm, tests, scripts, Android build .bat files, English translations).
- `releases/` — signed `Jutumasin.apk` for installation and `Jutumasin.aab` for Google Play.
- `tools/` — SDK, JDK, emulator, caches, generated build files, private signing files and design/store artwork. This folder is outside Git.

## Build and test

From `code/dev/`, run `Build Android.bat` to build the signed APK and AAB and run Android release lint. Both outputs are copied to `../releases/` only after a successful build. `Test Android.bat` opens the emulator and installs the release APK. `Test Android.bat -Rebuild` rebuilds before launching.

The build uses `../tools/gradle-8.13`, `../tools/jdk-17.0.18+8` and `../tools/android-sdk`. Keep the private keystore and signing.properties in `../tools/signing/`; back these up securely. Never commit them. Build output and Gradle project caches stay in `../tools/`.

Install Node.js 24 and Google Chrome, then run `npm ci` and `npm test` in `dev/`. Android release builds run the same suite before packaging.

## Releases

For each release, update `web/version.js` with the date (DDMMYYYY) and increment both `build` and Android `code`. Then run `npm run assets:version` in `dev/` to refresh browser asset hashes. Build the signed artifacts, run tests, and commit the source and updated HTML together. The website and Android package use the same release identity.

## AdSense

GitHub Pages uses the GitHub Actions publishing source. The Pages workflow tests a fresh checkout and publishes the `web/` directory only after the suite passes. `web/ads.txt`, `web/app-ads.txt` and `web/CNAME` publish at the website root.

`index.html` includes the AdSense account meta tag. `web-ads.js` loads the publisher's adsbygoogle.js script once, only for jutumasin.com and www.jutumasin.com, and requests ads after the consent callback. It is disabled in the Android WebView, which uses AdMob.

After publishing, check https://jutumasin.com/ads.txt and https://www.jutumasin.com/ads.txt return HTTP 200 and the publisher line. AdSense's dashboard status can lag behind the live file; request a fresh check in AdSense when available.
