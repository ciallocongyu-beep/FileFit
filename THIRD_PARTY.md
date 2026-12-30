# FileFit licenses

The FileFit interface and processing logic use the MIT license. Independent libraries retain their own licenses. The Licenses panel includes their notices.

- [Figtree](https://github.com/erikdkennedy/figtree) — SIL OFL 1.1, embedded in the stylesheet. See assets/OFL.txt.
- [fflate 0.8.4](https://github.com/101arrowz/fflate) — MIT, ZIP output and decompression.
- [QR Code Generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator) — Copyright (c) 2009 Kazuhiko Arase. The MIT permission notice in LICENSE also applies to this library.
- [pdf-lib 1.17.1](https://github.com/Hopding/pdf-lib/tree/v1.17.1) — MIT, PDF composition.
- [PDF.js 6.5.438](https://github.com/mozilla/pdf.js/tree/v6.5.438) — Apache 2.0, optional page rendering.
- [Mediabunny 1.66.8](https://github.com/Vanilagy/mediabunny/tree/4a470008c6ec73c0ae614d7446e84374f78770ac) — MPL 2.0, media demuxing, conversion and writing. Encoders are supplied by the browser.
- [libheif-js 1.23.7 source and bundler](https://github.com/catdad-experiments/libheif-js/tree/58e826020e6d52021d9351427a4c037cbc554212) — LGPL 3.0. Includes [libheif 1.23.7 source](https://github.com/strukturag/libheif/releases/download/v1.23.7/libheif-1.23.7.tar.gz). See the matching [Emscripten build and submodule versions](https://github.com/catdad-experiments/libheif-emscripten/tree/v1.23.7). The JS/WASM bundle is distributed as a separate replaceable module and embedded unchanged as compressed bytes in the portable HTML.

To replace a module, substitute a compatible ESM build in dist/lib. To rebuild the portable edition, replace the respective path in scripts/build.mjs and run pnpm build. The application imposes no restriction on modification or reverse engineering to debug these replacements. The repository includes the integration code, pinned package versions and build scripts.
