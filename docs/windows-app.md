# Alongra for Windows

## Launch

Open **Alongra.exe** in the extracted Windows x64 folder. Keep the folder together. You can pin the launcher or make a shortcut. Windows may show an unknown publisher warning because this build is unsigned. The launcher starts the bundled worker and Electron without a terminal. Quit from the app before replacing the folder.

The app keeps your existing settings, history and workspace in `%USERPROFILE%\.alongra`. History is stored locally without encryption. A new copy of the app uses the same profile. Screen watching starts off. Use the pill to pause capture, background reads, triage and idle review. Scheduled work and reminders have separate controls. Use **Quit** to stop the worker.

Use [Models](models.md) for provider sign-in and one-time choices. Codex, Claude Code, OpenCode, Antigravity, Git, T3 Code, Chrome, optional transcription tools and project toolchains use your own installations. No subscription tokens, model weights, linked accounts or inbox data come in the package. The app includes Node, Electron, the Windows sensor and audio helpers, the isolated desktop helper and the WhatsApp reader. WhatsApp needs an existing linked cache. See [source setup](m4.md).

## Hand off a recording

1. Open **Tasks → T3 projects and WhatsApp originals**. Add the absolute path of a trusted Git repository that T3 already knows. The current T3 desktop project index supports a first thread in an empty project. Use the actual project root, including for a repository inside a larger workspace. Adding a repository makes its path, eligible recent thread titles and test names available to task planners. Remove a root when you no longer want it offered.
2. Select **Read recent media** to index downloaded attachments from the linked cache. Choose the original. This manual read leaves the background cursor alone. Describe the outcome and select **Plan it**. A follow-up based on the same record can also supply the original. Confirm the proposed project, thread, attachment, test command, output file and expected new text. A task can use an approved planner or a one-time choice.
3. For direct control, use **Choose a tool → T3 Code**. Enter the repository, select **Find and add**, choose a thread or a new one, and choose a project test. Include the output path and expected new text. **Preview** gives you a plan to review.
4. Approval allows a temporary copy in the chosen repository and execution of the displayed test on your Windows account. Approve only trusted repositories and tests. The T3 thread uses its own provider and permissions. The app rechecks the linked message and file digest before copying. The copy lives in a unique Git-ignored folder. Do not edit or commit it. The original remains in the linked cache.
5. Use **Open in T3 Code** to review progress or answer a question. Alongra keeps the original available during questions and background work. **Stop tracking** removes an unchanged temporary copy and stops checks. It does not cancel work inside T3. Alongra checks the recorded run, Git status, expected output and approved test. Check the receipt for the outcome. A failed or interrupted test requires review. Alongra records its attempt before launch and will not automatically repeat that test. Corrections can be planned as new work. Deleting the source or completing a handoff queues removal of the unchanged temporary copy. Copies made by another tool are outside Alongra's control.

For automatic suggestions, choose **Quick** and **Deep** in model settings, then enable Follow-ups and its WhatsApp source. These settings allow processing new records with the selected providers. A manual read works with suggestions off. The linked device must be syncing to pick up new arrivals. Older imports do not trigger fresh offers.

Available checks depend on the project. Alongra discovers Node tests, npm test scripts, Cargo, Go and pytest. A changed npm script requires a new approval. A handoff without an original can use a narrower output-only check. A successful command is evidence about the checks that ran. Review the diff for broader correctness.

## Build and diagnostics

From a clean checkout, follow the [Windows build prerequisites](../README.md#run-on-windows), install dependencies with `npm ci` and provide the wacli binary and license described in the spike. Run `npm run package:windows`. The builder creates a new folder under `%LOCALAPPDATA%\Programs\Alongra`, tests the launcher with a disposable in-memory worker, and writes a portable ZIP under `dist`. Run the resulting launcher with `--smoke` to repeat the startup check.

Run `npm test` for worker checks, including a simulated T3 service with a real repository and real Node test commands. Run `npm run test:desktop` for the Electron replay. To exercise synthetic task planning using the selected Codex orchestrator and quota, run `node dist/worker/check-job.js --subscription` after building. The regular job replay uses its disposable offline profile.
