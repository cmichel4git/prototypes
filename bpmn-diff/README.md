# BPMN Diff

A web-based BPMN 2.0 diagram comparison tool built with React, [`bpmn-js`](https://github.com/bpmn-io/bpmn-js), [`bpmn-moddle`](https://github.com/bpmn-io/bpmn-moddle), and [`bpmn-js-differ`](https://github.com/bpmn-io/bpmn-js-differ). It lets you load two `.bpmn` files (**Version A** and **Version B**), compare them semantically or as raw XML, and visually inspect every change across two synchronized diagram viewers.

The project was bootstrapped with Create React App (`react-scripts` 5).

## Features

* **Two comparison modes:**
  * **Compare semantic:** Parses both diagrams with `bpmn-moddle` and computes semantic differences using `bpmn-js-differ`, categorizing changes into **Added**, **Deleted**, **Updated**, and **Layout** (`src/BpmnDiff/bpmnDiff.utils.js`).
  * **Compare XML:** Runs a line-based raw XML diff between the two `.bpmn` files, reporting lines added, removed, and changed (`src/BpmnDiff/bpmnXmlDiff.utils.js`).
* **Dual BPMN diagram viewers:** Renders Version A and Version B side by side (**Left / Right**) or stacked (**Top / Bottom**) using `bpmn-js/lib/NavigatedViewer` with zoom and pan support.
* **Visual diff markers:** Highlights added, removed, updated, and layout-changed shapes and connections directly on the BPMN canvases.
* **Interactive change list & focus:**
  * Click any change in **List of Changes** to center and focus the corresponding element(s) in both viewers (`src/BpmnDiff/bpmnViewerFocus.js`).
  * **Group by element:** Combine multiple change types affecting the same BPMN element into a single list item (semantic mode).
  * **Focus selected change only:** Limit canvas markers to the currently selected change instead of highlighting all changes at once (semantic mode).
* **Hover & pinned tooltips:** Hover over highlighted elements on either canvas—or click an item in the change list—to inspect change details in a floating tooltip (`src/BpmnDiff/bpmnChangeTooltip.utils.js`).

## Prerequisites

* Node.js **18+ / 20+ / 22+** (includes `npm`)
* Internet access to `registry.npmjs.org` for the first install
* A modern browser (Chrome, Edge, Firefox, or Safari)

Check your versions:

```
node --version
npm --version
```

## Installation

1. Clone the repository and go to the project folder:

   ```
   git clone https://github.com/cmichel4git/prototypes.git
   cd prototypes/bpmn-diff
   ```

2. Install dependencies:

   ```
   npm ci
   ```

   (`npm install` also works, but `npm ci` guarantees a reproducible install.)

3. Start the development server:

   ```
   npm start
   ```

   The app opens at <http://localhost:3000> and reloads automatically when you edit files.

## Usage

1. Choose a `.bpmn` file for **Version A** and a `.bpmn` file for **Version B**.
2. Click **Compare XML** for a raw line-by-line XML diff, or **Compare semantic** for a model-level BPMN diff with canvas highlighting.
3. Switch between **Left / Right** and **Top / Bottom** diagram layouts as needed.
4. In semantic mode, use **Group by element** and **Focus selected change only** to filter and navigate the change list.

## Available scripts

| Command       | Description                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------- |
| npm start     | Runs the app in development mode at <http://localhost:3000>.                                 |
| npm test      | Runs the Jest test runner in interactive watch mode.                                         |
| npm run build | Creates an optimized production build in the `build/` folder.                                |
| npm run eject | Ejects the Create React App configuration (one-way operation, not advised).                  |

To serve the production build locally:

```
npm run build
npx serve -s build
```

## Project structure

```
bpmn-diff/
├── public/                                  # Static assets and HTML template
├── src/
│   ├── index.js                             # React entry point
│   ├── index.css                            # Global styles
│   ├── App.js                               # Renders BpmnDiff
│   └── BpmnDiff/
│       ├── BpmnDiff.jsx                     # Main diff UI, dual NavigatedViewer instances, markers & tooltips
│       ├── BpmnDiff.css                     # Layout, change list, tooltip, and canvas marker styles
│       ├── bpmnDiff.utils.js                # Semantic diff normalization, grouping, and counts
│       ├── bpmnXmlDiff.utils.js             # Line-based raw XML diff builder
│       ├── bpmnViewerFocus.js               # Viewport focusing for selected diff changes
│       └── bpmnChangeTooltip.utils.js       # Tooltip state and anchor positioning helpers
├── .env                                     # GENERATE_SOURCEMAP=false
├── package.json
└── package-lock.json
```

## Troubleshooting

* **Port 3000 already in use:** start on another port, e.g. `PORT=3001 npm start` (PowerShell: `$env:PORT=3001; npm start`).
* **Dependency install errors:** delete `node_modules` and run `npm ci` again.
* **Corporate proxy / private registry:** configure npm accordingly (`npm config set proxy ...` / `npm config set registry ...`).

## License

No license has been specified for this prototype.
