# StateSync Web — SNH'26 Presentation Package

This folder contains the editable PowerPoint submission deck for **StateSync Web – Websites That Resume Themselves** (`SNH'26`, Web Development Track), built in accordance with the official SpectoV National Hackathon format (`https://snh.hiringspectov.com/submission/format/`).

## Deliverables

- `StateSync_Web_SNH26_Presentation.pptx` — 13-slide, 16:9 widescreen, fully editable PowerPoint presentation (native vector shapes, connectors, text boxes, tables, and embedded authentic screenshots).
- `StateSync_Web_SNH26_Presentation.pdf` — Exported PDF preview of all 13 slides.
- `generate_presentation.py` — Reproducible `python-pptx` generator script that builds the entire `.pptx`.
- `assets/screenshots/` — 8 authentic 1080p/viewport screenshots captured directly from the running application (`login.png`, `dashboard.png`, `builder.png`, `widget_config.png`, `offline.png`, `recovery.png`, `twodevice.png`, `devpanel.png`).

## How to Edit & Regenerate

### Option 1: Edit Directly in PowerPoint
Open `StateSync_Web_SNH26_Presentation.pptx` in Microsoft PowerPoint or LibreOffice Impress. All headings, tables, diagram nodes, arrows, and screenshots are native editable objects. In particular, update the `[Editable Portal ID]` field on Slide 1 and the cloud hosting field on Slide 12 if deploying publicly.

### Option 2: Regenerate from Source (`generate_presentation.py`)
1. Ensure Python 3.10+ with `python-pptx` and `pillow` is installed:
   ```bash
   pip install python-pptx pillow
   ```
2. Edit slide text, colors, diagram nodes, or screenshot paths in `presentation/generate_presentation.py`.
3. Run the generator from the repository root:
   ```bash
   python presentation/generate_presentation.py
   ```
4. (Optional on Windows with PowerPoint installed) Export an updated PDF preview:
   ```powershell
   $app = New-Object -ComObject PowerPoint.Application
   $pres = $app.Presentations.Open("$PWD\presentation\StateSync_Web_SNH26_Presentation.pptx", $true, $false, $false)
   $pres.SaveAs("$PWD\presentation\StateSync_Web_SNH26_Presentation.pdf", 32)
   $pres.Close(); $app.Quit()
   ```
