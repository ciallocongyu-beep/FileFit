# FileFit

**A website wants a JPG between 20 and 200 KB, exactly 413 × 579 pixels. Paste the requirement and get a file you can submit.**

[Open FileFit](https://filefit-local.bravebench16.chatgpt.site/) · [Download the offline HTML](https://github.com/ciallocongyu-beep/FileFit/releases/latest/download/FileFit.html) · [Latest release](https://github.com/ciallocongyu-beep/FileFit/releases/latest)

[English](README.md) · [简体中文](docs/zh-CN.md) · [繁體中文](docs/zh-TW.md) · [日本語](docs/ja.md) · [한국어](docs/ko.md)

[![FileFit showing the image drop area, quick presets and upload requirement parser](docs/filefit.jpg)](https://filefit-local.bravebench16.chatgpt.site/)

## Try it in 30 seconds

1. Open [this example](https://filefit-local.bravebench16.chatgpt.site/#mode=image&format=jpg&width=413&height=579&min=20000&max=200000) and select **Try a sample image**. No personal photo needed.
2. Adjust the crop using the icon next to the filename, then select **Process files**. Check the resulting dimensions and byte count. Click the thumbnail for a larger preview.
3. Choose **Share template** to get a link or QR code. Someone else can open the same settings on a phone and prepare their own files.

## Collect a complete file set

Open the [file kit](https://filefit-local.bravebench16.chatgpt.site/#mode=kit) and select **Fill empty slots with samples**. The starter set has a portrait, two ID images and a PDF certificate. Expand a requirement to change its type, output format, size cap or dimensions. A kit can contain one to eight items. Select **Process files** to check the individual results and total size. Download the ZIP when all requirements pass.

[![FileFit with four sample documents ready for verification](docs/kit.jpg)](https://filefit-local.bravebench16.chatgpt.site/#mode=kit)

An organizer can save a template on this device or share it with a group. Each person works on their own device and submits their files through the original channel. A kit uses white margins for fixed dimensions and does not flatten PDFs. FileFit does not inspect identity, background color or content. The kit size limit covers files inside the archive. Allow for ZIP headers if your portal also limits the archive.

## Compare before downloading

Select the thumbnail of a processed picture. Move the divider or zoom to inspect small text and edges. The original is aligned to the output frame so the same area stays visible. You can copy the result as PNG where clipboard access is supported. Download to keep the chosen encoding and size.

![Image comparison, measured file sizes and zoom controls](docs/compare.jpg)

## Tools

| Tool | What it does |
| --- | --- |
| [Images](https://filefit-local.bravebench16.chatgpt.site/#mode=image) | Read JPG, PNG, WebP, HEIC/HEIF and supported AVIF stills. Export JPG, PNG or WebP. Use exact dimensions or proportional upper and lower bounds, set a minimum size, and choose name-first or ID-first file naming. Choose [PDF output](https://filefit-local.bravebench16.chatgpt.site/#mode=image&format=pdf) to combine pictures, one per page. |
| [Batch](https://filefit-local.bravebench16.chatgpt.site/#mode=image&scope=total&max=20000000) | Combine [per-image and batch limits](https://filefit-local.bravebench16.chatgpt.site/#mode=image&scope=both&max=100000&total=1000000). Check the total and download a ZIP with unique filenames. |
| [PDF](https://filefit-local.bravebench16.chatgpt.site/#mode=pdf&action=merge) | Merge in a chosen order, split by range or page, and compress. For example, `1-3,5` gives two files. [Render pages](https://filefit-local.bravebench16.chatgpt.site/#mode=pdf&action=toImages) into separate PNG or JPG images. |
| [Video](https://filefit-local.bravebench16.chatgpt.site/#mode=video&format=mp4&max=10000000) | Target a maximum size using MP4 or WebM. Retry at a lower bitrate if necessary. Verify duration and the presence of the main audio track. |

The interface follows the browser language. You can switch between Simplified Chinese, Traditional Chinese, Japanese, Korean and English. The parser recognizes common phrases in all five languages using local rules. New text applies when processing, saving or sharing. If FileFit finds conflicting formats or limits, edit the text or select **Use manual settings**. Always check the resulting fields, especially with unusual wording.

## Local processing

FileFit uses the browser's file APIs. There is no upload endpoint, account, API key, analytics library or database. The online version registers a service worker on supported browsers and preloads a fixed list of app resources. Use **Install app** or your browser's Add to Home Screen command. Finish the first online load before disconnecting. Its hosting provider can serve its own infrastructure scripts. For sensitive documents, use the [standalone HTML file](https://github.com/ciallocongyu-beep/FileFit/releases/latest/download/FileFit.html) with the network turned off. Device storage contains the language, theme and up to 40 saved templates with their optional labels. Do not put sensitive information in labels. FileFit stores no user files in its app cache or templates. Download your output before closing the tab.

A template uses the URL fragment for numeric limits, pixel sizes and predefined choices. It excludes selected files, free text, personal names, IDs, custom prefixes, individual crops and page ranges. It never grants permission to flatten a PDF. Sharing a template does not send or collect files.

## What to check

* One batch can hold up to 40 files and 500 MB across the three tools. Browser memory may impose lower limits. Use smaller batches on phones. Image output is limited to 12,000 pixels per side and 32 megapixels.
* Sizes use decimal KB and MB. The batch limit covers the images inside the ZIP. The archive adds some overhead. FileFit divides the remaining budget between unprocessed images. A strict format or dimension constraint can make a target impossible. The result list shows failures separately.
* Without dimensions, FileFit may downscale an image. One dimension preserves the aspect ratio. Two dimensions enable cropping or white margins. A matching image can be returned byte-for-byte and may still contain location and camera details. Enable **Always re-encode images** to force a fresh bitmap. Re-encoding can change animation, color profiles and metadata. A portal can have other rules about content or require its own validation software.
* Use ordinary, unencrypted PDFs. PDF processing can invalidate signatures or change interactive content. Optional image-only compression can lose text selection, forms, links and unusual fonts. Inspect every page. Keep your originals.
* Video conversion uses WebCodecs and depends on browser and device support. Try a recent desktop Chrome or Edge and HTTPS or the offline file. Some inputs cannot be decoded or encoded. The program handles the primary video and audio, and may omit subtitles and extra tracks. Already fitting files may be returned unchanged.

## Build and self-host

Use Node.js 22.15+ or 24 with pnpm 10.6.2.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm start
```

Open [the local site](http://127.0.0.1:4187). Serve the contents of `dist/` on HTTPS with JavaScript MIME types for `.mjs`, or distribute just `dist/FileFit.html`. The offline copy links to the official FileFit host for template sharing. For a fork, update the public URLs in `src/app.mjs`, `src/index.html` and `package.json` before building.

[Contributing](CONTRIBUTING.md) · [Suggest an upload requirement](https://github.com/ciallocongyu-beep/FileFit/issues/new?template=rules.yml) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY.md)
