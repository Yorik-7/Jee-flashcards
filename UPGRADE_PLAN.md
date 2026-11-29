# Canvas and Study Mode Upgrade Plan

This file is the durable implementation checklist for the requested JEE Recall upgrades. Keep it in the repository so work can resume from this plan if an implementation session is interrupted.

## Goals

Improve the handwritten flashcard editor and study flow without breaking existing cards, local drafts, Firebase sync, or the JSON backup format.

## 1. Canvas object selection and editing

- Add a Select tool that can select an existing vector stroke/object with the stylus and show a clear selection outline/handles.
- Allow selected objects to be moved by dragging with the stylus.
- Provide Delete, Copy, Cut, and Paste actions for the selection, with keyboard shortcuts where appropriate.
- Preserve undo/redo behavior for every selection edit and ensure copied strokes retain their points, pressure, color, width, and tool.
- Keep selection hit-testing usable at different zoom levels and avoid selecting/drawing when stylus-only mode disallows the pointer type.

## 2. S Pen side-button eraser

- Investigate Pointer Events on the actual Galaxy Tab S9 FE and supported browsers.
- When a pen event exposes the side-button state, temporarily use the eraser while the button is held and restore the previous tool when released/cancelled.
- Check both pointer event button state and held-button bitmask where available; do not assume every browser exposes the S Pen button.
- Keep the existing on-screen eraser button as a reliable fallback. Do not make the editor unusable if the device/browser intercepts the hardware button.
- Handle pointer cancellation, lost capture, leaving the canvas, and button release so the editor cannot get stuck in eraser mode.

## 3. Study-mode rating feedback and manual navigation

- After revealing an answer and rating it Knew, Difficult, or Didn't Know, keep the current card visible instead of automatically advancing.
- Show a small, unobtrusive badge in the full-screen study view with the current card's most recent rating (or an appropriate first-review/new state).
- Update the badge immediately after rating and retain the user's chosen rating on the card as currently persisted.
- Advance only when the user explicitly uses Next/Previous or the existing keyboard navigation.

## 4. Inking cleanup and shape recognition

- Smooth small pen jitter while retaining the original stroke character and pressure data as much as possible.
- After pen-up, apply a short, configurable recognition window and only transform strokes when confidence is high; avoid a noticeable pause in normal writing.
- Initially recognize common geometry useful for JEE notes: straight lines, rectangles, circles/ellipses, and triangles. Preserve the original stroke when confidence is low.
- Make recognition conservative, undoable, and compatible with the existing vector-stroke data format and canvas renderer.
- Validate against slow/fast strokes, short strokes, hand-drawn curves, and stylus/touch input so ordinary handwriting is not unexpectedly reshaped.

## Suggested implementation order

1. Inspect and map the editor toolbar, pointer lifecycle, stroke schema, undo/redo, and study markup/event wiring.
2. Implement stroke selection, movement, edit actions, and undo/redo.
3. Add guarded S Pen side-button eraser handling with a manual-tool fallback.
4. Change study rating to remain on the card and add the last-rating badge.
5. Add conservative smoothing and high-confidence shape recognition.
6. Test desktop mouse, touch, stylus, zoom, both card sides, offline/local mode, and Firebase persistence; update this checklist with completed items and any device/browser limitations.

## Acceptance checklist

- [ ] Existing cards render unchanged before edits and survive save/reload and JSON export/import.
- [ ] Stylus selection, move, delete, copy, cut, and paste work and are undoable.
- [ ] S Pen side-button erasing works only when the browser exposes the state; normal pen behavior resumes on release/cancel.
- [ ] Manual eraser continues to work on devices without side-button event support.
- [ ] Rating a revealed card updates its rating badge but does not change the question until explicit navigation.
- [ ] Shape recognition improves clear intended geometry without altering uncertain handwriting, and the change is undoable.
- [ ] Draft autosave and Firebase/local persistence continue to work.

## Device/browser note

Web Pointer Events may report a pen pointer and button state, but Android/browser/firmware combinations can intercept the S Pen side button or expose it inconsistently. Verify behavior on the target tablet and browser; do not promise universal hardware-button support. The UI eraser remains the fallback.
