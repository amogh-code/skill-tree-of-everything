# Skill Tree of Everything

**Pull a leaf.** Its roots come out: what to learn first, in order, in the time you have.

[Open it](https://amogh-code.github.io/skill-tree-of-everything/) or see [what you get](https://amogh-code.github.io/skill-tree-of-everything/product.html), [why it exists](https://amogh-code.github.io/skill-tree-of-everything/about.html) and [how it is made](https://amogh-code.github.io/skill-tree-of-everything/made.html)

![A tree with 115,000 leaves in 17 colours, printed like an Indian chintz](shots/tree.png)

One tree, 115,000 ideas, from addition to general relativity. Pull any leaf, or name one, and a vine of pictures grows from the very first idea up to the one you want. Turn the dial from half an hour to 35 hours and ideas sprout or drop off.

There is no AI service behind it and no server. It all runs in your browser.

`index.html` is home, `product.html` shows what you get, `about.html` says why and what it cannot do, `made.html` shows the method, and `play.html` is the tree. `start/` holds what those pages share. The scripts in `tools/` film the real tree, take the screenshots and work out the numbers they show. On a laptop: `/` names an idea, the arrow keys walk the tree and climb the vine, Enter pulls and opens, `-` and `+` change the hours, Esc goes back. On a phone: swipe the card to climb, drag it down to put it away. If frames come late, the tree draws fewer leaves while it moves and all of them when it rests.

## How it works

| Step | What happens | Where |
|---|---|---|
| Read | 7 million Wikipedia articles, 37 open textbooks, three months of anonymous reader clicks | `pipeline/extract.py`, `clicks.py`, `openstax_terms.py` |
| Pick | A small word model keeps the 115,000 pages that are ideas and not people, places or films | `pipeline/classify.py`, `pick.py` |
| Link | Boosted trees, written from scratch, learn from textbooks which idea needs which | `pipeline/gbdt.py`, `train.py`, `needs.py` |
| Plan | An exact minimum cut finds the best ideas for every time budget | `engine/plan.js`, `mincut.js` |
| Order | Scheduling puts each idea just before the one that uses it | `engine/order.js` |
| Draw | WebGL prints every leaf. Branch widths follow Leonardo's rule | `app/tree.js`, `vine.js` |

### The planner in one paragraph

Picture someone who keeps asking "but why?", walking from the goal to what it leans on, and on, and on. Each step from something you learned to something you did not leaves them stuck. For a set S of ideas, the planner minimises `minutes(S) + L × stuck(S)`. For any one L that is a minimum cut, so the answer is optimal. The best sets are nested as L grows, so all of them form one joining order, and the dial is a cut-off point in it.

"Optimal" is about this model of learning, not about your brain. Exactly at the bends of the curve it is proven, and between two bends ideas join by best value for their minutes.

## How good is it?

The test is simple: shown one real prerequisite and one false one, how often is the real one scored higher? None of these sets were used for training. RefD is a published method that uses only Wikipedia links, and I ran it on the same pairs.

| Expert test set | This engine | RefD |
|---|---|---|
| Geometry (AL-CPL) | **93.2%** | 86.6% |
| Precalculus (AL-CPL) | **94.3%** | 86.9% |
| Physics (AL-CPL) | **86.8%** | 83.0% |
| Data mining (AL-CPL) | **83.7%** | 80.6% |
| Computer science courses | **87.1%** | 75.6% |
| Maths courses | **78.3%** | 74.1% |
| LectureBank | **80.1%** | 72.9% |

One honest note: I chose between five training recipes while looking at these numbers, so expect slightly less on new data.

The planner is checked against every possible subset on 250 random graphs, and the minimum cut against brute force on 600 networks. Run `npm test`.

## What it gets wrong

- Some links are wrong. History and art have no strict order, so those routes are looser.
- Minutes are a rough guess from article length. I tried to learn them from 159 expert estimates and could not beat the average, so I dropped that model.
- It is a map for getting the idea, not for mastering it.
- 29,175 ideas have no free picture, and show their subject's motif.

## Run it

```
python3 -m http.server 8080
```

No build step and no dependencies. The scripts in `pipeline` rebuild the data. They run from this folder, keep their files in `work`, and need about 60 GB of disk.

## Sources

- Text, links and names: [Wikipedia](https://en.wikipedia.org), through [wikimedia/structured-wikipedia](https://huggingface.co/datasets/wikimedia/structured-wikipedia), CC BY-SA 4.0
- Further reading: [The Ask](https://www.theask.club/nalanda). `pipeline/ask.txt` lists its 598 topic pages and the ideas each one explains; run `node pipeline/ask.mjs` after adding to it. An idea without its own page links to the nearest one it rests on, or to its shelf
- Reader clicks: [Wikipedia clickstream](https://dumps.wikimedia.org/other/clickstream/), CC0
- Teaching order: [OpenStax](https://openstax.org) textbooks, the CC BY 4.0 editions, and [Metacademy](https://github.com/metacademy/metacademy-content), CC BY-SA 3.0
- Pictures: [Wikimedia Commons](https://commons.wikimedia.org), loaded live, each linked to its author
- Tests only, not included here: [AL-CPL](https://github.com/harrylclc/AL-CPL-dataset), [RefD](https://github.com/harrylclc/RefD-dataset), [LectureBank](https://github.com/Yale-LILY/LectureBank)

Code is MIT. The `data` folder is CC BY-SA 4.0, like the Wikipedia text it comes from.

Built by Amogh Sai Krishnan. [All my cool projects](https://amogh-code.github.io/)
