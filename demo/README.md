# Downloader demo

[Open the demo](https://antoanbg3.github.io/wizard-cobalt/). The build uses the [page](../wizard/page/) and its version of 98.css. A local response function supplies the gallery and filenames. The browser downloads the bundled samples directly from Pages. The URL field is disabled and the content security policy blocks API calls.

From the repository root with Node.js 24 and npm, build into a new directory outside the checkout.

```sh
npm ci --prefix demo
node demo/build.mjs ../downloader-demo
```

Serve the output as static files. Check that the four postcards load and that **Save** downloads the matching PNG. Close the list, switch modes and check the MP3, silent MP4, TXT and SRT downloads. The MP3 contains wind noise. The captions describe the sample clip.

Only the contents of the output directory go on the `gh-pages` branch, including `.nojekyll` and both licences. The [social preview](../wizard/page/downloader.png) is also the image for the repository’s Social preview setting on GitHub.
