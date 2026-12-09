# BPMN Modeler

A small web-based BPMN 2.0 process modeler built with React. It embeds the [`@miragon/camunda-web-modeler`](https://www.npmjs.com/package/@miragon/camunda-web-modeler) component (a wrapper around bpmn.io / Camunda modeling tools) and customizes the modeling experience to expose a restricted set of BPMN elements, including a custom `reused:ReusedCallActivity` element.

The project was bootstrapped with Create React App (`react-scripts` 5).

## Features

* **Modeler and XML tabs.** The web modeler component provides a visual modeler tab and an XML tab to edit the raw BPMN XML.
* **Sample diagram.** Opens with a built-in process: Start → Task 1 → Decision gateway → Task 2 → End.
* **Restricted palette.**
  * The hand tool and all gateway entries (exclusive, inclusive, parallel, event-based) are removed (`src/CustomPaletteProvider.js`).
  * Adds **Create a Call Activity** and **Create a Reused Call Activity**.
* **Restricted context pad.** Hides the gateway, intermediate event and text annotation append actions, and filters gateways out of the _Change element_ menu (`src/CustomContextPadProvider.js`).
* **Reused Call Activity.** A custom element `reused:ReusedCallActivity` (moddle descriptor in `src/moddle/reused.json`) that:
  * is drawn as a call activity with a dashed blue outline and an `R` badge (`src/CustomReusedRenderer.js`);
  * exposes a **Reused → Base Call Activity** text field in the properties panel (`src/ReusedPropertiesProvider.js`).
* **Minimap.** Uses `diagram-js-minimap`, open by default. A toolbar icon shows or hides it. The icon is only visible on the modeler tab, not on the XML tab.
* **Save Diagram.** A toolbar icon saves the current diagram and downloads it as `diagram.bpmn`.
* **Shape shadows and styling.** Drop shadow on BPMN shapes, grey shape borders, blue selection outline, single-row context pad, and the bpmn.io watermark hidden (`src/bpmn-js-override.css`).
* **Import sanitizing.** On first load the sample XML is run through a strict BPMN filter (`src/BpmnFilter.js`). It removes dangling references and unknown BPMN-namespace attributes, while keeping extension namespaces such as `camunda:*` and `reused:*`. Removed items are logged to the console in development.

> Note: the sample diagram still contains an exclusive gateway. Existing gateways are displayed normally; only the _creation_ of new gateways through the palette and _Change element_ menu is hidden.

## Prerequisites

* Node.js **20.19+ or 22.13+** (includes `npm`). Older 20.x/22.x releases work but print engine warnings during install.
* Internet access to `registry.npmjs.org` for the first install
* A modern browser (Chrome, Edge, Firefox or Safari)

Check your versions:

```
node --version
npm --version
```

## Installation

1. Clone the repository and go to the project folder:

   ```
   git clone https://github.com/cmichel4git/prototypes.git
   cd prototypes/bpmn-modeler
   ```

2. Install the dependencies exactly as pinned in `package-lock.json`:

   ```
   npm ci
   ```

   (`npm install` also works, but `npm ci` guarantees a reproducible install.)

3. Start the development server:

   ```
   npm start
   ```

   The app opens at <http://localhost:3000> and reloads automatically when you edit files.

## Available scripts

| Command       | Description                                                                 |
| ------------- | --------------------------------------------------------------------------- |
| npm start     | Runs the app in development mode at <http://localhost:3000>.                |
| npm test      | Runs the Jest test runner in interactive watch mode. No test files are currently included. |
| npm run build | Creates an optimized production build in the `build/` folder.               |
| npm run eject | Ejects the Create React App configuration (one-way operation, not advised). |

To serve the production build locally:

```
npm run build
npx serve -s build
```

## Project structure

```
bpmn-modeler/
├── public/                          # Static assets and HTML template
├── src/
│   ├── index.js                     # React entry point
│   ├── index.css                    # Global styles
│   ├── App.js                       # Layout: floating toolbar (Save, Minimap toggle) + BpmnModeler
│   ├── BPMNSetup.js                 # Sample BPMN XML, modeler options/modules, save and minimap state
│   ├── BpmnFilter.js                # Strict BPMN sanitizer applied to the initial diagram
│   ├── CustomPaletteProvider.js     # Palette: hides hand tool and gateways, adds call activities
│   ├── CustomContextPadProvider.js  # Context pad: hides unsupported append actions and gateways
│   ├── CustomReusedRenderer.js      # Renders reused:ReusedCallActivity
│   ├── ReusedPropertiesProvider.js  # "Reused" group in the properties panel
│   ├── bpmn-js-override.css         # Toolbar, shape shadows, context pad and bpmn.io overrides
│   └── moddle/
│       └── reused.json              # Moddle descriptor for the reused namespace
├── .env                             # GENERATE_SOURCEMAP=false (silences feel-analyzer source map warnings)
├── package.json
└── package-lock.json
```

## Customizing

* **Start with a different diagram:** edit the `INITIAL_BPMN` constant in `src/BPMNSetup.js`.
* **Change which palette or context-pad entries are hidden:** edit the `delete entries[...]` lines in `src/CustomPaletteProvider.js` or the filter in `src/CustomContextPadProvider.js`. Both providers log the available entry keys to the browser console (`## Palette entry keys` / `## Context pad entry keys`) to help you find the right ids.
* **Add or change custom elements:** extend `src/moddle/reused.json` for new properties, and register matching renderer and properties-panel providers in `src/BPMNSetup.js`.
* **Persist diagrams:** `onSaveClicked` in `src/BPMNSetup.js` currently downloads `diagram.bpmn`. Replace or extend it to send the XML to an API or database.

## Troubleshooting

* **Port 3000 already in use:** start on another port, e.g. `PORT=3001 npm start` (PowerShell: `$env:PORT=3001; npm start`).
* **Dependency install errors:** delete `node_modules` and run `npm ci` again. Make sure you are on a supported Node.js version (see Prerequisites).
* **`Failed to parse source map` warnings during start:** these come from the `@bpmn-io/feel-analyzer` package. They are suppressed by `GENERATE_SOURCEMAP=false` in `.env`. Restart `npm start` after changing it.
* **Corporate proxy / private registry:** configure npm accordingly (`npm config set proxy ...` / `npm config set registry ...`). The lockfile references `registry.npmjs.org`.

## License

No license has been specified for this prototype.
