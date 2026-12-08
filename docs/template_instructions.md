# CV Request Template – Field Instructions

This document explains every placeholder used in `templates/CV_REQUEST_TEMPLATE.txt` and how the data should be provided.

---

## Global fields (apply to the whole request)

- **INSTRUCTIONS** – Free‑form text with any additional guidance for the reviewer. Can be empty if not needed.
- **REQUIREMENTS** – List of technical/experience requirements for the position. Optional.
- **THREAD_ID** – The **threadKey** of the Google Chat thread where the message will be posted. Example: `XhXdyyTe0sI`. If omitted, the message will start a new thread.

---

## Candidate‑specific fields (repeat for each candidate)

- **ROLE_\{n\}** – The job title or role the candidate is being considered for.
- **EXP_\{n\}** – Years of relevant experience (or a short description of experience).
- **TITLE_\{n\}** – Current job title of the candidate.
- **PROJECTS_COUNT_\{n\}** – Number of notable projects the candidate has worked on.
- **PROJECT_DESCRIPTION_\{n\}** – Optional free‑text description of the projects (can be omitted).
- **LANGUAGES_\{n\}** – Programming languages or technologies the candidate knows.
- **MENTORING_\{n\}** – `yes`/`no` flag indicating if the candidate has mentoring experience.
- **ARCHITECT_\{n\}** – `yes`/`no` flag indicating architectural/design experience.
- **LEAD_\{n\}** – `yes`/`no` flag indicating leadership experience.
- **CV_LINK_\{n\}** – URL to the candidate’s original CV (e.g., a public PDF link). This field is required for the downstream model to fetch the full CV when other values are missing.
- **CANDIDATE_INSTRUCTIONS_\{n\}** – Optional free‑form notes for the reviewer (e.g., special considerations). This field is optional and can be omitted.

> **Note:** Replace `\{n\}` with the candidate number (1, 2, 3, …). Only the fields you fill in will be sent; empty fields are allowed and will be handled later by the extraction model.

---

## Adding more candidates

To add a third candidate, duplicate the block starting with `# Candidate 2` and rename all placeholders with the suffix `_3` (e.g., `ROLE_3`, `EXP_3`, …, `CV_LINK_3`). Ensure the corresponding form fields exist (`cv_link_3`, etc.).

---

*Generated on 2026‑06‑04.*
