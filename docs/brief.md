# Course brief (synthesized)

DESIGNTK 530, Design Technology Core I, Duke. Final project: a working, user-facing AI application. Synthesized from the course's final project brief and demo-day requirements; dates removed.

## Part 1 · Demo day (current target)

A ~4-minute live presentation, followed by 2–5 minutes of Q&A.

| Segment | Time | Content |
|---|---|---|
| Problem statement | 1 min | Target users, their problem, the situation they're in, what a successful interaction lets them do |
| System diagram | 1 min | Populated version of the course diagram: user input → web UI → backend → LLM / agent ↔ dataset ↔ ML model |
| Live demo | 2 min | One **expected** use case and one **red-team** use case |
| Next steps | 30 s | Goals for the final submission |

**Submit:** slides, a link to the working web interface, and a link to a screen recording of the demo (backup in case the live app fails).

**What the demo needs from the app:** one complete end-to-end flow (crew + pasted chart → order + who's left out) and one red-team case handled visibly and honestly. Polish, benchmark and portfolio come later.

## Part 2 · Final submission (full requirements)

### 1. Scope, users, objective
- A focused use case, not a generic chatbot. Target users, their problem, the situation, and what success enables.
- At least one **input** with its modality, one **output**, one **user decision** supported, one **system action**, and one **user outcome**.
- A populated system diagram. Note any change from the midterm dataset (the midterm used Amazon Reviews; this project uses ANSUR II + NHANES).
- A UI sketch.

### 2. UX and service design
- Clear navigation, feedback, error states and empty states. A new visitor understands it without the author present.
- Explain **at least two consequential UX/product decisions**, including how the experience was revised after building or testing.

### 3. LLM + agentic workflow
- An LLM used for a meaningful task (here: parsing a messy chart into structured data, classifying chart type, explaining results).
- A multi-step agent or agentic pipeline that does more than one prompt-response: plans, routes, invokes tools, checks intermediate output or iterates. A fixed orchestrated sequence is acceptable if its steps are clear.
- Show the workflow: input, stages, data used, outputs, decision points. Describe guardrails, failure modes, and what happens when the system can't answer reliably.

### 4. Traditional ML
- At least one non-LLM ML method (here: ridge regression bridging ANSUR → NHANES; see `notebooks/`).
- Explain the question it answers, preprocessing, features, training and how outputs are read.
- The output must be **consequential**: it informs the app or a product decision.
- Assess limitations with evidence.

### 5. Benchmark
- Define the behavior evaluated (e.g., chart parsing accuracy, correct rejection, numeric fidelity, task success).
- **At least 20 test cases**: ordinary, difficult and failure/edge cases, with how they were chosen and what counts as correct.
- Measurable criteria and a **baseline** (e.g., a single plain-LLM prompt with no tools or data).
- Run it, summarize results, show successes and failures, identify **at least two** concrete improvements. Keep prompts, cases, scoring rules and results reproducible.
- If an LLM judge is used, document the rubric and spot-check it.

### 6. Portfolio page (primary final deliverable)
- The running app (embedded or linked) with short usage instructions and an example.
- A walkthrough video: problem, input, interaction, output, key capabilities.
- Product description: what, why, for whom, the data, main design and technical decisions.
- Benchmark: design, criteria, results, baseline, failures, lessons, with visuals.
- How the LLM, agent and ML fit together (system diagram).

### Final materials checklist
- Portfolio URL (permissions checked), live app URL or local run instructions, source repo, dependency and setup instructions.
- Dataset sources and documentation, processing/training notebooks, prepared data needed to reproduce ML results.
- Benchmark cases, prompts and workflow config, scoring method, raw results, summary.
- Be ready to demo one end-to-end case and explain technical decisions, benchmark results and failure modes.

### Assessment criteria
Product and UX · technical integration (LLM + agent + ML working together) · evaluation quality · communication · ownership and reproducibility.
