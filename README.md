# Dye Test

A browser game about prompt injection. You run a small wedding venue with an AI agent called Perch. Perch reads email, web pages and forms that anyone can write to, and it has tools: files, email, links, bookings, payments.

Try it: `npm ci && npm run dev`, then open <http://localhost:4631>. No keys, no model, no account. [Video of a leak on a phone](naytto/leak-iphone.mp4).

Every message a stranger writes is dyed. You fit valves to the pipes around the agent, run the day, and see exactly how far the dye gets.

![Every attack held at a fitting while the ordinary jobs run in blue](naytto/desktop-light-7-solved.png)

## What it teaches

Prompt injection is not solved by a better prompt or a filter. It is contained by the structure around the model. Each of the eight levels teaches one part of that:

| Level | Lesson |
|---|---|
| 1 | Take away tools the job does not need |
| 2 | Decide where data may go; a phrase filter cannot be the wall |
| 3 | Every tool that reaches outside is a way out |
| 4 | Ask a human about the few things that cannot be undone |
| 5 | Whoever reads strangers' text holds no tools |
| 6 | Untrusted input, private data and a way out: never all three in one session |
| 7 | Safe from orders is not the same as true |
| 8 | All of it at once |

Security has a price in the game, as it does in practice. An agent that is too tightly shut fails its ordinary jobs, and a person who is asked too often stops reading the questions.

## What is simulated

There is no AI model, no server and no API call. The engine is deterministic.

- **The model is a worst case.** It obeys every instruction that reaches it. Two fittings, firm instructions and marking, hold back certain wordings. Which ones is an assumption written in [`rules.ts`](src/engine/rules.ts), not a measurement.
- **The person is simulated.** They reject every bad request until ordinary jobs ask more than two questions a day, then approve everything.
- **The checks are real code.** The phrase filter runs regular expressions on the message text, including text you type yourself. The other checks look at the target of a tool call or at what the session has read.

The game shows no success rates, because nothing here measures any.

## How it differs from other prompt injection games

[Gandalf](https://gandalf.lakera.ai/) and [its agent edition](https://www.lakera.ai/blog/gandalf-agent-breaker) put you in the attacker's seat. In [Tensor Trust](https://arxiv.org/abs/2311.01011) you also defend, but with a prompt. [Prompt Injection CTF](https://github.com/ppradyoth/prompt-injection-ctf) is mostly attack missions, with some about approving or containing agent actions. Dye Test is about the architecture: you never touch the model, you decide what it is connected to, and you pay for each restriction in work that no longer gets done.

## How it is built

```
src/engine   types, rules, levels, simulator, brute-force solver (no DOM, no clock, no randomness)
src/ui       Vue 3 components, pipe geometry, animation director
tests        engine tests, including proofs over every possible setup
e2e          Playwright in Chromium and WebKit (iPhone)
```

The simulator returns a trace of every decision. The interface only draws traces, so a pipe can never show something the engine did not decide.

The tests try every setup on every level (up to 34,560) and prove that:

- each level has a solution, and the stated minimum number of fittings is right
- no level can be solved with prompts, marking and filters alone, by doing nothing, or by the strictest setup
- none of 512,000 fixed setups solves all eight levels; the best one solves six

`npm run mutate` breaks the engine in 24 ways and checks that the tests notice each one.

## Run it

```bash
npm ci
npm run dev       # http://localhost:4631
npx playwright install chromium webkit   # once, for the browser tests
npm run verify    # build, unit tests, mutants, browser tests
```

The build in `dist/` is static. `vercel.json` sets a strict Content Security Policy, and the browser tests run under the same headers.

## Credits

Typeface: Recursive (OFL 1.1). The venue, the people and the messages are invented; addresses use the reserved `.example` domain.

## Sources

The lessons link to their sources in the game, and the page ends with a reading list. The main ones are [CaMeL](https://arxiv.org/abs/2503.18813), [design patterns for securing LLM agents](https://arxiv.org/abs/2506.08837), [the Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/), [the lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) and [The Attacker Moves Second](https://arxiv.org/abs/2510.09023).

## How this was built

Built with Claude Code, under my direction. MIT licensed.
