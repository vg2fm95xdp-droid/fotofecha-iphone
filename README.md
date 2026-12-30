<p align="center">
  <img src="./apple-touch-icon.png" alt="FotoFecha icon" width="112" height="112">
</p>

<h1 align="center">FotoFecha</h1>

<p align="center">
  Progressive Web App (PWA) for iPhone that automatically reads the <strong>date, day of the week, and time</strong> from your photo EXIF metadata, stamps them <strong>inside the bottom of the photo</strong> —without GPS or camera model— and lets you send them by <strong>email</strong> in one tap.
</p>

<p align="center">
  <a href="https://vg2fm95xdp-droid.github.io/fotofecha-iphone/"><strong>Open FotoFecha on your iPhone →</strong></a>
</p>

## What it does

- **Automatic EXIF date & time reading** (JPEG, HEIC/HEIF, PNG, and TIFF) using `exifr` directly on your device.
- **Date & time only:** never displays or embeds GPS coordinates or iPhone/camera model.
- **Built right inside the photo:** no white footer bar or external extensions; preserves the exact dimensions of your original photo. Includes 4 styles: *Clean bottom*, *Dark pill*, *Translucent bar*, and *Classic camera*, aligned bottom left, center, or right.
- **Preserves binary EXIF date only** (`DateTimeOriginal` and `DateTimeDigitized`) in the exported JPEG via `piexifjs` (no `Make`, `Model`, or `GPS`).
- **Batch support:** upload one or multiple photos at once and email them together.
- **One-tap email sharing:** on iPhone opens the native Share Sheet to attach the stamped photo(s) to **Mail**, **Gmail**, or **Outlook**; on desktop downloads the photo(s) and opens your mail app with subject and summary pre-filled.
- **Copy for Word:** copies the stamped image straight to the clipboard to paste into Microsoft Word or an email.
- **100% private & offline-ready:** all processing happens locally on your phone; no photos are ever uploaded to a server.

## How to install on your iPhone

1. Open **[https://vg2fm95xdp-droid.github.io/fotofecha-iphone/](https://vg2fm95xdp-droid.github.io/fotofecha-iphone/)** in **Safari**.
2. Tap the **Share** button (square with upward arrow).
3. Choose **“Add to Home Screen”** and tap **Add**.

Once installed, it launches full-screen with its custom FotoFecha icon and works even without internet at job sites.
