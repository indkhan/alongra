# Alongra product memo

*This memo describes the finished product. Individual releases will deliver parts of it.*

I want a second brain and a coworker on my Windows laptop. The second brain remembers what matters across days, projects, and apps. The coworker notices when there's work to do, offers to take it, and stays responsible for it until I have the result.

**I should be able to look at something, say yes once, and get on with my day.**

## The moment that should feel effortless

I've been asking several people on WhatsApp to send me recordings for Monio Voice Lab. A few days later someone sends ten minutes of audio. The caption might say “Here's the recording,” or just “Here.” There might be no caption at all. Maybe the best clue comes a minute later when I reply, “Thanks a lot for the audio.”

Alongra remembers what I was collecting and why. It checks its guess against the conversation, the file, and the work already under way in T3 Code. I shouldn't have to name the project again or even open the chat for it to make the connection. When the evidence fits, it offers:

> This looks like one of the recordings you requested for Monio Voice Lab. Want me to take it into T3 Code and start the implementation?
>
> **Yes, take it** · **Not now**

I click yes and keep working. Alongra brings the original audio into the right project, continues the relevant thread or starts a new one, and briefs T3 Code using the project's instructions and how I've handled similar recordings. It follows the implementation through to a checked result. My windows stay where I left them.

Later, I get one notification:

> Monio Voice Lab · The implementation is ready. I checked it with the new audio. **Review changes and checks in T3 Code**

That's the standard. If Alongra only opened the thread and sent the prompt, the work is still in progress. If the test failed, I want to know what failed and what's left.

## Three ways I give it work

**It notices.** The WhatsApp example starts with an ordinary action in an app I already use. Alongra recognizes the next step from the message, the recording, and our history. It makes a specific offer while the decision is still useful. If I ignore it, I can keep working undisturbed.

**I hand it what's on my screen.** I'm looking at an assignment in my university's CMS. I say, “Do this one the usual way and upload it.” Alongra reads the brief and attachments, solves the problems, writes the LaTeX, compiles it, checks the PDF, uploads it to the right assignment, and verifies the upload. I get the PDF, the editable source, and a link back to the CMS. I don't have to copy the brief into a chat or move files between tools.

**I give it a standing instruction.** I say, “Every morning, find jobs that fit what I'm looking for and apply for me.” We agree on what counts as a fit, which materials to use, and when it can submit. Each morning it searches, skips jobs I've already applied to, prepares the applications, and submits the ones I've authorized. I get a short record of where I applied and any questions that need my input. I can change or stop the routine.

## Context and memory are the heart of the product

Alongra should feel like a layer across Windows. It can see what I'm looking at as I work and connect it to the apps I've given it access to, including WhatsApp, Gmail, Calendar, Notion, my university CMS, and T3 Code. Switching apps shouldn't mean starting over.

To make a good decision, it needs to keep three things straight:

- **What's happening now?** Which message, file, page, or selection do I mean by “this”? What changed since the last time we worked on it?
- **What do we already know?** Which project is it for, how do I usually handle it, and what have I corrected or explicitly asked it to remember?
- **What's still in flight?** What did I ask for, what has already happened, what's waiting on someone, and what evidence would show we're done?

Suppose I'm also waiting for audio for a seminar. A ten-minute file alone can't tell Alongra where it belongs. If the conversation doesn't settle it, “Monio Voice Lab or the seminar?” is enough. Once I answer, it should carry on with everything else it already knows.

I want it to learn from corrections without turning every exception into a rule. “Use a new thread this time” and “Always start a new thread for this client” mean different things. I should be able to see why it made a connection, correct it, or tell it to forget it.

## One coworker owns the outcome

The real test is a job nobody thought of when building Alongra. If there's no dedicated feature for it, I still want Alongra to explore what's available, combine tools or write a small program, and check whether it worked. I shouldn't have to wait for an app update every time I want to do something new.

I deal with one orchestrator. It understands the goal, brings in the relevant context, chooses how to do the work, and checks the result. When it knows my way of doing something, it should follow it. When the task is new, it should use its judgment and ask only for decisions that matter.

I can also set up small, specialized bots for precise tasks and use them directly. The orchestrator can call those same bots, delegate coding to T3 Code, or use other tools as needed. I shouldn't have to decide which agent to brief or relay answers between them.

Alongra can use its own browser, terminal, or entire desktop when the work calls for it. If I switch from the assignment to a meeting, it should keep working on the assignment without taking my keyboard, changing my active window, or confusing the meeting with its task.

## When to interrupt me

- **Before starting**, offer a concrete outcome I can approve in one click. Seeing a pattern is a reason to offer. Permission comes from my yes, a direct request, or a standing instruction.
- **While working**, stay quiet unless a missing decision, access problem, or change in scope needs me. If I asked for a draft, stop at the draft. If I authorized submission, follow through and check that it succeeded.
- **At the end**, tell me what changed, give me a direct way to inspect it, and flag anything unfinished. Remember the outcome so tomorrow's work starts from the right place.

## How we judge a feature

When choosing what to build, walk through a real handoff. What did Alongra understand without being told? What did I still have to explain, move, or supervise? Could I keep using my laptop? How do I know the work actually got done?

The strongest sign we're getting there is that **the second time I do something, there's less for me to do**.
