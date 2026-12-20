---
title: tsup
date: 2026-12-20
description: Restore the native right-click image menu on X and Twitter photos.
link: https://github.com/Zheckan/tsup
---

Tsup is a Chromium extension that restores the browser’s native right-click menu on X and Twitter photos. Right-click a photo on `x.com` or `twitter.com` and you get **Copy image**, **Save image as...**, and **Open image in new tab** instead of X’s custom menu.

The name comes from the Ukrainian *цупнути*, to playfully swipe something. It asks for no browser permissions and has no background service worker, popup, or network requests.

## Two places X breaks right-clicks

A React `contextmenu` listener intercepts right-clicks on photos and replaces the browser’s menu with X’s own. On top of that, React Native Web puts photo `<img>` elements behind sibling layers with `z-index: -1`. Even when the native menu opens, hit-testing can land on a `<div>` instead of the image and drop **Copy image**.

Tsup injects one content script and one stylesheet at `document_start` on `x.com`, `twitter.com`, and their mobile domains. The script listens for `contextmenu` during the capture phase on `window` and calls `stopImmediatePropagation()` for tweet photos, media cards, and lightbox images—without calling `preventDefault()`, so the browser still opens its menu. Videos, buttons, and nested links are left alone.

[How does Tsup stop X from taking over the menu?](https://github.com/Zheckan/tsup/blob/9c415aabe431521b2d271e699452b14f8bf0f646/src/features/photo-context-menu/mountPhotoContextMenu.ts#L24-L44)

The stylesheet brings those photo `<img>` elements to `z-index: 0` with `pointer-events: auto`, turns off pointer events on decorative `background-image` layers inside photo containers, and keeps overlay controls at `z-index: 1`.

## Install

Download the release ZIP from [GitHub Releases](https://github.com/Zheckan/tsup/releases/latest) and unzip it into a folder you want to keep.((To build from source instead, run `bun install && bun run build` and load the generated `dist/` folder.)) Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick that folder. Reload any open X or Twitter tab.
