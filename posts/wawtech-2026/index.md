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

Five minutes to generate the code, five hours for someone else to review it. A panelist at WAWTech called that a "slop grenade." It put a number on something that's easy to miss when you're the one generating the code.

WAWTech was in Warsaw on 26 and 27 November 2026. ((See the [conference agenda](https://wawtech.io/2026/agenda) for speakers and sessions.))

## Before

Part of me went to see what other engineers were doing with AI. Part of me wanted to know what it would take to get into hardware if software gets a lot easier to write. I still don't have a Plan B, but I'm glad I went to a talk outside my usual lane.

## The talks

### Day one

Michal Furmankiewicz had the most useful advice I heard on getting a company to adopt AI. Pick one or two workflows, not the whole company. Expect to get things wrong and change the workflow when it no longer makes sense. Then count what it costs, including the time people spend checking the output, and see if you're actually saving anything. Another thing that bothered me throughout the day: people kept saying "AI" when they meant "LLMs." It matters here. Sometimes a cheap model that does one thing is all you need.

I was looking forward to Paweł Romul's *Your System Will Fail. What Now?* in the calendar. I got lost in the language-specific part of the example, but I understood the gap in the tests. I left still wanting an answer to "what now?" If my team had just had that incident, what would we do differently on Monday? I had the opposite reaction to Paweł Łochowski's field engineering talk. I enjoyed hearing what went wrong when prototypes left the lab, even if it didn't get me any closer to knowing where to start with hardware.

Taras Kloba's GitHub workshop was mostly a demo. I'd like to look at the workflow examples again and price out one job for one of my own repos before I leave an agent running there.

Michał Moneta's talk on cognitive debt made me think about what I hand off to AI. The easier it is to hand off a task, the more likely I am to end up reviewing work I don't fully understand. His marketing examples didn't all map neatly to engineering. The bit I kept was simpler: make the decisions yourself, and sometimes write the implementation yourself too. You need to know enough to spot when an answer is wrong.

At the product panel, there was a discussion about getting recommended by AI alongside getting found on Google, and about agents becoming users of software themselves. I buy that for work apps, where an agent might already be doing part of the job. I'm less sure I want an agent between me and a gym app I'd use to log a set. Either way, someone still has to work out what people want and whether they'll pay for it.

Mariusz Gąsiewski's was my favorite talk. He talked about moving toward projects he believed in over his career, and having to learn again each time. It's easier now to get an answer to "how do I build this?" I don't think that makes technical skill unimportant. It makes it more important to learn quickly and to know when to drop an assumption. And it leaves the harder question right where it was: why am I building this, and who will use it?

Marijn Markus made the point that checking a false claim takes longer than making one. His argument was that Europe should spend more effort making verified information visible, rather than trying to answer every claim one by one. He also compared the AI boom to the dot-com bubble. People lost money, but the internet didn't go away. I found that a more useful way to talk about a bubble than asking whether AI is going to disappear.

Daniel Stenberg, who created curl, showed what happens when reports pile up on a maintainer. I liked how plainly he put it. Even a real report still takes someone's time to verify, assess, and fix. It made me think of that five-minute PR again. Who has the five hours?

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

17:00 · Don't Break the LLM: Recipes for Seamless Prompt Migration and Optimization (Artem Chernodub)
What would you test before switching the model behind a prompt?
Note:
-->

## The people

<!-- Add one conversation worth retelling. Confirm names and details before publishing. -->

## What I'm taking home

Next time I try an AI workflow, I want to count how long it takes me to check the output. If I can't explain a decision without asking the model what it did, I probably gave it too much of the job.

<!-- After Day 2, add one thing you'll actually try and choose photos with alt text. -->
