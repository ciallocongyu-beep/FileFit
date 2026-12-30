# FileFit

**A website wants a JPG between 20 and 200 KB, exactly 413 × 579 pixels. Paste the requirement and get a file you can submit.**

[Open FileFit](https://filefit-local.bravebench16.chatgpt.site/) · [Download the offline HTML](https://github.com/ciallocongyu-beep/FileFit/releases/latest/download/FileFit.html) · [Latest release](https://github.com/ciallocongyu-beep/FileFit/releases/latest)

[English](README.md) · [简体中文](docs/zh-CN.md) · [繁體中文](docs/zh-TW.md) · [日本語](docs/ja.md) · [한국어](docs/ko.md)

[![FileFit showing the image drop area, quick presets and upload requirement parser](docs/filefit.jpg)](https://filefit-local.bravebench16.chatgpt.site/)

## Try it in 30 seconds

1. Open [this example](https://filefit-local.bravebench16.chatgpt.site/#mode=image&format=jpg&width=413&height=579&min=20000&max=200000) and select **Try a sample image**. No personal photo needed.
2. Adjust the crop using the icon next to the filename, then select **Process files**. Check the resulting dimensions and byte count. Click the thumbnail for a larger preview.
3. Choose **Share template** to get a link or QR code. Someone else can open the same settings on a phone and prepare their own files.

## Tools

| Tool | What it does |
| --- | --- |
| [Images](https://filefit-local.bravebench16.chatgpt.site/#mode=image) | Read JPG, PNG, WebP, HEIC/HEIF and supported AVIF stills. Export JPG, PNG or WebP. Crop or add white margins, set a minimum size, rename by name and ID or add a sequence. |
| [Batch](https://filefit-local.bravebench16.chatgpt.site/#mode=image&scope=total&max=20000000) | Fit individual pictures to a shared size budget. Check the total and download a ZIP with unique filenames. |
| [PDF](https://filefit-local.bravebench16.chatgpt.site/#mode=pdf&action=merge) | Merge in a chosen order, split by range or page, and compress. For example, `1-3,5` gives two files. |
| [Video](https://filefit-local.bravebench16.chatgpt.site/#mode=video&format=mp4&max=10000000) | Target a maximum size using MP4 or WebM. Retry at a lower bitrate if necessary. Verify duration and the presence of the main audio track. |

The interface follows the browser language. You can switch between Simplified Chinese, Traditional Chinese, Japanese, Korean and English. The parser recognizes common phrases in all five languages using local rules. It can miss unusual wording. Confirm the fields before processing.

## Local processing

FileFit uses the browser's file APIs. There is no upload endpoint, account, API key, analytics library or database. The hosted page downloads code and codecs as needed. Its hosting provider can serve its own infrastructure scripts. For sensitive documents, use the [standalone HTML file](https://github.com/ciallocongyu-beep/FileFit/releases/latest/download/FileFit.html) with the network turned off. Only the language preference is written to local storage. Download your output before closing the tab.

A template uses the URL fragment for numeric limits, pixel sizes and predefined choices. It excludes selected files, free text, personal names, IDs, custom prefixes, individual crops and page ranges. It never grants permission to flatten a PDF. Sharing a template does not send or collect files.

## What to check

* One batch can hold up to 40 files and 500 MB across the three tools. Browser memory may impose lower limits. Use smaller batches on phones. Image output is limited to 12,000 pixels per side and 32 megapixels.
* Sizes use decimal KB and MB. The batch limit covers the images inside the ZIP. The archive adds some overhead. FileFit divides the remaining budget between unprocessed images. A strict format or dimension constraint can make a target impossible. The result list shows failures separately.
* Without dimensions, FileFit may downscale an image. One dimension preserves the aspect ratio. Two dimensions enable cropping or white margins. Still image processing does not preserve motion, embedded color profiles or metadata. A portal can have other rules about content or require its own validation software.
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
