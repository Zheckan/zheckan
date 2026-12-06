---
title: zrub
date: 2026-07-20
description: Installs engineering guides, prompts and templates into a project, or reads them on the fly.
link: https://github.com/Zheckan/zrub
draft: true
---

<!-- A first draft, put together from the README. Rewrite it in your own words: why you built it, what was hard,
     what you'd do differently. Remove draft: true above when it's ready. -->

zrub is a small command-line tool that installs reusable engineering guides into a project: how coding agents
should work in the repository, how to set up CI, how the GitHub repository should be configured. This site's own
`AGENTS.md` came from it.

Run it from a project's folder and it shows what it can install, plans every file it would write, and asks once
before writing anything. Nothing gets replaced without being shown first.

```sh
pnpm dlx @zheckan/zrub@latest
```

## Reading instead of installing

Some guides only matter once, like applying a repository's GitHub rules. `zrub read` prints a guide's
instructions without saving anything, so an agent can follow them and leave the project as it was.

```sh
pnpm dlx @zheckan/zrub@latest read github-repo-setup-profile
```

## Keeping up to date

Every installed file goes into `zrub-lock.json` with a hash of its contents, so a later run can review updates
and removals. The section zrub manages at the top of `AGENTS.md` keeps whatever notes were written inside it.

<!-- A screenshot of the installer's review step would fit here: save it as review.png next to this file and
     add ![The review before anything is written](review.png). -->
