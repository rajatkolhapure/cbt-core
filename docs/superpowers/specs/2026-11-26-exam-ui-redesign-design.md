# Exam UI Redesign Specification

**Branch:** `feature/exam-ui-redesign` (from `main` at `f18a71f`)
**Scope:** Candidate examination workspace (`/exam/:examId`, `ExamPage.tsx`, and `client/src/components/exam/*`)

## 1. Visual Direction
- **Palette (`.antigravity/rules.md`)**:
  - Canvas: `#FBF9F5` (Warm Parchment)
  - Primary Surface: `#FFFFFF` (Paper)
  - Inset Wells: `#F4EFEA` / `#EAE3D9`
  - Text & Ink: `#1C1D21` (primary), `#575A65` (muted), `#8E929E` (faint)
  - Borders / Rules: `#DCD6CD` (hairline), `#1C1D21` (active/focused)
  - Accents: `#1A2B4C` (Royal Ink), `#C88A2D` (Ochre Gold), `#236B47` (Emerald Answered), `#A83232` (Crimson Unanswered)
- **Form & Surface Treatment**:
  - Ultra-minimal flat modern: `rounded-sm` (`4px`) corners, crisp `1px` `#DCD6CD` borders, zero drop-shadows or glowing gradients, generous whitespace around question content.
  - Native `<dialog>` for modals with `overscroll-behavior: contain` and `::backdrop` scroll containment.
  - `h-dvh` viewport framing, `scrollbar-gutter: stable`, and `min-w-0` on flex items containing KaTeX equations.

## 2. Functional Requirements & Bug Fixes
1. **Auto-Save & State Integrity**:
   - Selecting an MCQ option immediately persists to `POST /api/attempts/:id/answer` (with offline queue fallback).
   - Numerical input debounces auto-save (500ms) and flushes on navigation.
   - Jumping via Question Palette, Section Tabs, or Previous/Next preserves existing `isMarkedForReview` status rather than resetting it.
   - **Clear Response** clears local state and immediately syncs the cleared response to the backend while preserving `isVisited: true`.
2. **Header & Utilities (`ExamHeader.tsx`, `CalculatorModal.tsx`)**:
   - Exam title, authoritative live countdown timer (warning/critical states), toggleable **Scientific Calculator** (`sin`, `cos`, `tan`, `log`, `ln`, `√`, `x²`, `xʸ`, `π`, `e`, `DEG/RAD`), **Question Paper**, **Instructions**, `A- / A / A+` font size control, and mobile palette trigger.
3. **Question Workspace (`QuestionDisplay.tsx`, `OptionList.tsx`, `NumericalInput.tsx`)**:
   - Generous reading width, per-question time-spent counter, positive/negative marks badges, KaTeX rendering without horizontal scrollbars, accessible radio/checkbox semantics, and on-screen numerical keypad.
4. **Sidebar (`QuestionPalette.tsx`)**:
   - Candidate profile bar (name, email/ID), section progress bar, all 5 palette statuses (`ANSWERED`, `NOT_ANSWERED`, `MARKED_FOR_REVIEW`, `ANSWERED_AND_MARKED`, `NOT_VISITED`) with counts, status filter pills (`All`, `Answered`, `Unanswered`, `Marked`, `Unvisited`), and responsive mobile drawer.
5. **Cohesive Modals & Integrity (`SubmitConfirmModal`, `QuestionPaperModal`, `InstructionsModal`, `IntegrityWarningModal`, `ConnectionStatus`, 5-minute absence overlay)**:
   - Native `<dialog>` elements with cohesive flat `#FBF9F5` / `#FFFFFF` / `#1A2B4C` styling.
   - `IntegrityWarningModal` blocks `Esc` dismissal when locked (`onCancel={(e) => e.preventDefault()}`).
   - Strict 3-strike and 5-minute (300s) absence auto-submit rules preserved.
