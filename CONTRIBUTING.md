# Contributing to FileFit

We welcome issues and pull requests in any of the five supported languages. Examples from real upload forms are useful. Replace names, IDs, addresses, private links and documents with invented data before sharing. For failures, include the browser, device, input type, expected limit and actual result.

## Add a requirement

1. Put a short anonymous example into `test/rules.test.mjs`. Include a test for a nearby ambiguous or incompatible case.
2. Change `src/rules.mjs`. Keep the parser deterministic. Confirm unsupported wording in the interface. Do not send text or files to external services.
3. Check that the template contains only safe numeric settings and enumerated options. Avoid adding free-form fields to shared URLs.
4. Run `pnpm check` after installing the locked dependencies. The folder `dist/` is generated and ignored.

## Translate a message

Update all five dictionaries in `src/lang/`. Use short action labels and give people a way to correct unexpected results. Leave file formats and units intact. Verify the example phrase in every language and inspect narrow screens.

## Browser tests

Use Python 3, Playwright for Python and Chromium. Run `python -m pip install playwright` and `python -m playwright install chromium` or set `EDGE_PATH` to an existing Chrome or Edge executable. Build the project and run the scripts.

```sh
python test/browser.py
python test/batch.py
python test/upgrade.py
# With pnpm start running in a separate terminal
python test/pwa.py
```

Set `FILEFIT_URL` to the local preview URL with a trailing slash to test the online layout and cached modules. The default opens the portable HTML. Set `CAPTURE` to an existing directory outside this repository to capture screenshots.

Before changing a codec, try generated samples with and without audio, a rotated PDF, a static HEIC, multiple same-name files and a target too small to reach. Check the outputs in an independent viewer. Keep browser processing local and preserve the notices in the release.
