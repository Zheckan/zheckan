---
title: WAWTech 2026
date: 2026-12-01
description: Two days at WAWTech in Warsaw, and what I took home from them.
draft: true
---

<!--
  Everything in HTML comments like this one is a note to yourself. The build leaves comments out, so they never reach the site.

  Photos: put JPEGs in this folder (not HEIC; AirDrop or "Most Compatible" gives JPEG) and add them on a line of
  their own, like ![The main stage before the opening keynote](stage.jpg). They're resized for each screen, and
  the first one becomes the picture when the post is shared on LinkedIn. Readers can pick a photo up and drop it
  into the text, so a photo on its own line works best.

  Side notes: anything in double brackets ((like this)) becomes a note readers can skip. Use them for background
  that would otherwise break the sentence.

  Headings: the ## headings become the outline (tap the skylark), so give each part of the day its own.

  When it's ready: set the date to the day you publish, check the description, and remove the draft line.
-->

Someone writes code in five minutes and hands another engineer five hours of review. At WAWTech, someone on a panel called that a “slop grenade.” I kept thinking about the phrase afterward. A lot of the first day was about getting AI to do more work. The talks I liked most asked what that work would cost someone else.

WAWTech took place in Warsaw on 26 and 27 November 2026. ((See the [conference agenda](https://wawtech.io/2026/agenda) for speakers and sessions.))

## Before

I went in curious about AI in engineering, but I also wanted a look in the other direction. If software gets much easier to build, would hardware engineering be a good Plan B? I didn’t come away with a plan, but it gave me a reason to get out of the software talks for a while.

## The talks

### Day one

Michal Furmankiewicz’s talk on AI adoption had a practical starting point: take one or two workflows, not the whole company. Expect to get things wrong, measure what the workflow costs against what it saves, and change the process if it’s built around assumptions that only make sense for people. I also kept hearing “AI” and “LLM” used as if they were the same thing. That distinction matters when a smaller model trained for one task might be enough.

I’d been looking forward to Paweł Romul’s talk on system failure. I followed the takeaway about the gap in the tests, even if I got lost in the language-specific example. I wanted more on the question in the title: what do you actually change after the failure? Paweł Łochowski’s stories about taking prototypes out of the lab were interesting for a different reason. They gave me a glimpse of field engineering, even if they didn’t tell me where to start learning hardware. Taras Kloba’s GitHub workshop was mostly a demo, but it made me want to look at the workflow examples and see what would be worth running in one of my own repos, given the model cost.

Michał Moneta called it cognitive debt. The idea stuck: the easier it is to hand a task to AI, the easier it is to end up reviewing work you don’t really understand. His examples leaned more toward marketing than engineering, but I recognized the problem. Sometimes it’s worth doing the implementation yourself, just to stay close enough to know what a good one looks like.

The product panel took that problem outside the codebase. Making something is easier than working out what people want or what they’d pay for. There was a discussion about agents becoming users of software and recommending what to use. I can see that for a work tool, where an agent might already be doing part of the job. I’m less convinced it’s how I’ll choose a gym app.

Mariusz Gąsiewski’s talk on expertise was my favorite. He talked about moving toward projects he believed in and having to learn again each time. I didn’t take it as an argument that technical skill stops mattering. I took it as an argument that learning and unlearning are part of the skill. The *how* is getting easier. It’s still hard to answer *why* something should exist in the first place.

Marijn Markus’s talk on misinformation made a similar point about effort: it’s much faster to put out a claim than to check it. I took his argument to be that Europe needs to make verified information easier to hear, not spend all its energy rebutting claims one by one. His point about the AI bubble was separate. A bad investment cycle doesn’t mean the technology goes away.

Daniel Stenberg, who created curl, put numbers behind the review problem. What stayed with me was how clearly he described the work on the other side of a report. A maintainer still has to verify it, decide how urgent it is, and work out what to do next. That’s work even when the report turns out to be correct.

### Day two

<!--
Friday, 27 November. Use these sessions as memory cues, not as claims about attendance.
The 09:30 and 10:00 slots overlap by 15 minutes. Confirm which parts you caught.
For two or three sessions, add one concrete example and your own reaction.

09:30 · Driving Towards a Driverless Future The Waymo Journey (Monika Nawrot)
What changed your impression of Waymo?
Note:

10:00 · The Spec Drift Problem: What Breaks After You Adopt SDD (Mykhailo Ivanov)
What was the clearest example of the spec and code drifting apart?
Note:

10:30 · How to survive being a developer in the AI Era and where is our fun (Tomasz Kopacz)
What did he say is still fun about being a developer? Did you agree?
Note:

11:00 · Garbage Context, Garbage Code (Luca Mezzalira)
What example made the cost of bad context click?
Note:

12:00 · The CTO Playbook for 2027: What Still Works, What Must Change (Panel: Jarek Kusmierek, Dima Maleev, Tetiana Khoroshun)
Which answer did you agree or disagree with, and why?
Note:

13:00 · AI Deterrence: Lessons from massively deployed AI drones (Yaroslav Azhnyuk)
What broad policy or societal point stayed with you?
Note:

14:00 · (r)Evolution of Software Development (Dima Maleev)
What comparison with an earlier technology stuck?
Note:

15:00 · Nothing to click: Software after the interface (Artem Yavorskyi)
What should software do before you ask, and where would you draw the line?
Note:

16:00 · Idioms for building collaborative and scalable agentic systems with Elixir (José Valim)
What idea from Elixir would you borrow, even in another language?
Note:

17:00 · Don’t Break the LLM: Recipes for Seamless Prompt Migration and Optimization (Artem Chernodub)
What would you test before switching the model behind a prompt?
Note:
-->

## The people

<!-- Add one conversation worth retelling. Confirm names and details before publishing. -->

## What I'm taking home

I want to count review time when I decide whether an AI workflow saves me time. And for a decision I’ll have to defend later, I want to make it myself before I ask a model to help with the implementation.

<!-- After Day 2, add one thing you’ll actually try and choose photos with alt text. -->
