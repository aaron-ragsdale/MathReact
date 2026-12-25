# MathReact

**Move. Think. React.** A browser-based math arcade combining mental math with physical movement.

## [Play MathReact](https://aaron-ragsdale.github.io/MathReact/)

Open the game on a camera-equipped device, select a game style and settings, and choose camera or mouse/touch play. Stand far enough back to keep your hands visible. Clear your play area.

## Camera and playfield

The illustrated game fills the browser again. Mirrored video is blended over it at 30% opacity by default. The camera, bubbles and hand cursors share one responsive canvas. Mouse and touch positions use the same coordinates. Camera images map to the entire window, so their proportions can change when the browser and camera have different aspect ratios.

Camera opacity ranges from 0% (illustrations only) to 100% (video with a light contrast overlay). Tracking stays active at 0%. Corner and Hidden views are also available. Calibration preview always shows the camera.

Hit testing checks for overlap and for crossings between consecutive samples from the same hand. It accounts for target movement and ignores paths across tracking gaps, pauses, newly created targets and implausible jumps. A wrong answer now flashes red so the camera and targets stay aligned.

## Game styles

| Style | Objective |
| --- | --- |
| Falling Answers | Solve the displayed equation and reach for its answer. |
| Equation Rush | Catch as many expressions as possible matching the displayed target. Multiple correct expressions may appear simultaneously. Target changes every 10, 15, 20 or 30 seconds; old bubbles clear at each change. |
| Stationary Targets | Solve the equation and select a fixed target. |
| Memory Math | View the equation for two seconds, then select the answer from memory. |

Choose timed (30–120 seconds) or untimed practice, arithmetic focus, starting level, difficulty, speed, hands, camera view, smoothing, sound and power-ups. Space pauses or resumes a round.

## Additional features

- Adaptive difficulty: after eight selections, difficulty increases at 87.5% correct or higher and decreases at 50% or lower.
- Two-player camera mode: stand on opposite sides of the view. Hands are assigned by palm position and can select targets in their own half. The equation and timer are shared; individual hit scores are separate from the combined arcade score. This is experimental, especially in classic modes where targets are shared.
- Teacher mode: enter one verified arithmetic equation per line, e.g. `7 × 8 = 56`. Supports nonnegative integer answers and single-operation equations. Custom questions apply to falling, stationary and memory modes, not Equation Rush.
- Progress dashboard: available on the main menu and directly on the end-of-round results screen. Shows rounds played, best score, average accuracy, latest score change, a chart of the last ten scores, and a filterable history table. Defaults to the just-played mode on results. Keeps the latest 100 rounds in browser local storage; export history as JSON. Compare rounds with similar settings.
- Round CSV: question, target/correct answer, selection, result, response time, player and hand.
- Camera movement summaries: normalized hand travel, approximate speed, and maximum horizontal screen reach. These are image-space estimates, not physical distances or calibrated biomechanics.
- Spotlight walkthrough: short contextual explanations highlight actual settings and controls, automatically scroll to each item, and support Back, Next, Skip, Escape and arrow-key navigation. Dropdowns use larger text and touch-friendly sizing.

## Tracking and privacy

Choose Tracking model on the main setup screen. The default is Pose Full with both hands active. All models use the same MathReact game modes, questions, scoring rules and countdown. Newly saved rounds include the model in the progress table and history JSON. Older rows show a dash.

- **Pose Full** uses ReactionTimeCV's solo startup and hand mapping in `reaction-tracker.js`. Hold your shoulders and hands steady for four consecutive samples after the camera opens (minimum 800 ms). Each side uses the raw center of its visible thumb, pinky and index points, falling back to the wrist. The camera requests 960 × 540 at 30 FPS on Auto. Inference prefers a worker and skips frames while busy. The displayed circle scales from an 18 px radius at 960 × 540. MathReact retains its own bubble collision rules and game layout.
- **Pose Lite and Heavy** are alternatives. Two-player tracking, custom pose anchors and optional smoothing use the SDK tracker. Select Raw and Fingers for the ReactionTimeCV mapping in solo mode.
- **MoveNet Lightning and Thunder** use TensorFlow.js SinglePose. Both track wrists for one player. These models do not provide finger landmarks.
- **Hands** uses the dedicated 21-point hand model with a 640 × 480 Auto request, One Euro smoothing and the middle finger base shifted 30% toward the wrist. The index finger base and original palm average remain available. A dashed guide during a dropout cannot trigger hits.

Use Camera settings & calibration → Test camera to check actual resolution, illumination and tracking FPS. For a controlled comparison, select the same resolution and hand choice for each run. Switching between pose and hands remembers each filter for the current page. Processing prefers hardware WebGL and falls back to CPU. The settings and pose transport use [OpenSportSense SDK v0.3](https://github.com/aaron-ragsdale/OpenSportSense-SDK/tree/f07f815b0d2767f6ece9ba64bda3994574542576/src/vision) with a tracker hook in `vendor/oss/vision/index.js`. The [CV Playground](playground/) benchmarks live tracking. [Compare models on one clip](playground/compare.html) runs the same local samples through selected models, using wrists across all six. Hold still for three seconds and reach for five. Scrub the video to review missed hands, optionally label wrists, then export timings, coordinates and metrics as JSON. Inference time excludes display and capture lag.

Camera processing occurs in the browser; no footage is intentionally uploaded or recorded by the game. The model, runtime and fonts are fetched from external hosts, so first load requires connectivity. Local scores and progress stay in the browser unless exported.

## Deploy

The repository is a static single-page application. In GitHub Settings → Pages, select Deploy from a branch, main, / (root). No server or API key is required. Camera use requires HTTPS and permission.

## Limitations

Hand estimates can jitter, especially with occlusion or poor lighting. Response time combines thinking and movement. Multiplayer uses screen halves rather than persistent person identity, and shares questions, timer and global collision cooldown. Browser/device camera performance requires live testing. Results are practice feedback rather than standardized assessments.

Falling bubbles disappear immediately when their lower edge reaches the screen bottom. Correct bubbles count as misses without a point deduction; distractors and expired power-ups disappear without penalty.


## Resource-aware tracking experiment (2026-12-25)

MathReact now uses the pinned MediaPipe runtime shared with ReactionTimeCV's worker benchmark (0.10.36-rc.20260613). Pose Lite / Auto (requests 360p), preferred GPU, worker preference, 30 FPS cap and low-light off form the initial baseline; Full, Heavy, Hands, and main-thread inference remain controls. Actual camera resolution may differ. The dedicated Hands pipeline preserves its 21-point geometry and handedness and shares the nonblocking scheduler. The worker uses a native transferred ImageBitmap and explicit OffscreenCanvas; gamma correction, when enabled, occurs inside the detector. Fallbacks are recorded, not silently scored as equivalent configurations.

**Run:** Camera settings → Test camera or play a 60-second round. Export performance JSON before starting another camera session (the trace resets at session start). Repeat with Full, then Main thread, then Hidden camera view vs Full playfield. Hold lighting, camera, actual dimensions, model, game mode and movements constant except the one changed variable. Export results CSV for gameplay separately. Start a fresh session for each condition. The performance export contains requested settings, actual camera settings, observed skipped/limited/submitted/accepted/stale/error events, per-call timings, normalized cursor observations, and per-second render gaps/FPS. The clock starts at the browser frame callback, not sensor exposure; model-call timing includes runtime processing and is not a direct GPU kernel measure. Worker RPC includes worker work and transport; do not sum overlapping timings. Bitmap conversion, gamma and light probe are independently logged. No video or device IDs are exported. Independent labels and synchronized contact targets are still required to estimate spatial/collision accuracy; cursor smoothness does not establish accuracy.
