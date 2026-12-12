# The Other Side of Enter

A two-minute concept animation for Alongra. Maya is finishing her first film when the university cancels the screening room. All scenes are fictional. The UI shows the intended behavior using animated mockups.

The [Brief Bar](../../docs/design/01-pill-handoff/project/BriefBar.dc.html), [combined board prototype](../../docs/design/02-task-board/project/Flow.dc.html), [UX decisions](../../docs/ux.md) and [agent environments](../../docs/adr/0026-agent-computers-and-grants.md) inform the animation. The miniature workrooms visualize concurrent jobs. The actual views are Columns and Wall. The Chrome profile and agent Windows session are separate.

## Reproducing the cut

From this directory use the [first film's environment](../README.md) with $env:PYTHONPATH = (Resolve-Path ../.deps).Path. OpenGL 3.3, the Windows fonts and FFmpeg with NVENC and libass are required.

1. Run python voice.py and python mix.py. These create synthetic voice clips, the stereo music and sound mix, and timed English captions.
2. Run python studio.py for the 3D contact sheet or python studio.py render for the four animated sequences. The scene geometry, character articulation, lighting, shadows and the Orbit short on the laptop and cinema screens are generated in code.
3. Run python enter.py board to preview selected frames. Run python enter.py to render the full 1080p cut.
4. Run ./export.ps1 to create Enter.mp4 with optional English captions and Enter-Share.mp4 with captions below the frame.

No still photographs or recorded desktop footage are used.
