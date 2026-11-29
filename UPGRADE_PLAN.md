# Canvas and Study Mode Upgrade Plan

This file is the durable implementation checklist for the requested JEE Recall upgrades. Keep it in the repository so work can resume from this plan if an implementation session is interrupted.

## Goals

Improve the handwritten flashcard editor and study flow without breaking existing cards, local drafts, Firebase sync, or the JSON backup format.

## 1. Canvas object selection and editing

- [x] Added a `Select` tool (`js/canvas-editor.js`) that selects existing vector strokes/objects on tap or marquee drag and renders a dashed bounding outline with corner handles.
- [x] Added stylus/mouse drag-to-move for selected strokes in logical `1200×750` coordinates.
- [x] Added `Copy`, `Cut`, `Paste`, and `Delete` toolbar buttons and keyboard shortcuts (`Ctrl/Cmd+C`, `Ctrl/Cmd+X`, `Ctrl/Cmd+V`, `Delete`/`Backspace`).
- [x] Preserved undo/redo snapshots for move, cut, paste, and delete, retaining points, pressure, color, width, and tool.
- [x] Scaled hit-testing tolerance with zoom level and respected `Stylus Only` palm-rejection mode.

## 2. S Pen side-button eraser

- [x] Added guarded Pointer Events inspection (`button === 5`, `buttons & 32`, `button === 2`, `buttons & 2` for `pointerType === "pen"`) to temporarily switch to `eraser` while held and restore the previous tool on release.
- [x] Handled `pointerup`, `pointercancel`, `lostpointercapture`, `pointerleave`, `contextmenu`, and `window.blur` so the editor cannot get stuck in eraser mode.
- [x] Kept the on-screen `Eraser` button as a reliable fallback when Android/browser/firmware intercepts the hardware button.

## 3. Study-mode rating feedback and manual navigation

- [x] Updated `StudySession.rateCard()` (`js/study-mode.js`) to persist the rating without auto-advancing; navigation remains explicit via `Next`/`Previous` or `ArrowRight`/`ArrowLeft`.
- [x] Added `#studyRatingBadge` in the study header showing `First Review`, `Last: Knew It`, `Last: Difficult`, or `Last: Didn't Know` and updating immediately on rating.

## 4. Inking cleanup and shape recognition

- [x] Added 1-pass pen jitter smoothing (`smoothPenJitter`) on pen-up while preserving endpoints and pressure values.
- [x] Added non-blocking 320ms recognition window (`Auto-Shape` toggle, default On) for high-confidence straight lines, circles, ellipses, rectangles, and triangles, with full undo support.

## Acceptance checklist

- [x] Existing cards render unchanged before edits and survive save/reload and JSON export/import.
- [x] Stylus selection, move, delete, copy, cut, and paste work and are undoable.
- [x] S Pen side-button erasing works when the browser exposes the state; normal pen behavior resumes on release/cancel.
- [x] Manual eraser continues to work on devices without side-button event support.
- [x] Rating a revealed card updates its rating badge but does not change the question until explicit navigation.
- [x] Shape recognition improves clear intended geometry without altering uncertain handwriting, and the change is undoable.
- [x] Draft autosave and Firebase/local persistence continue to work.

## Device/browser note

Web Pointer Events may report a pen pointer and button state, but Android/browser/firmware combinations can intercept the S Pen side button or expose it inconsistently. Verify behavior on the target Galaxy Tab S9 FE and browser; the UI eraser remains the fallback.
