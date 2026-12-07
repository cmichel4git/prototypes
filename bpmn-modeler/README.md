# BPMN Modeler

A small web-based BPMN 2.0 process modeler built with React. It embeds the
[`@miragon/camunda-web-modeler`](https://www.npmjs.com/package/@miragon/camunda-web-modeler)
component (a wrapper around [bpmn.io](https://bpmn.io) / Camunda modeling tools) and customizes the
modeling experience to expose a restricted set of BPMN elements.

The project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app)
(`react-scripts` 5).

## What it does

- Opens a **full-screen BPMN modeler** with a built-in sample process
  (Start → Task 1 → Decision gateway → Task 2 → End).
- Provides a **visual modeler tab** and an **XML tab** (via the web modeler component) to edit the
  diagram graphically or as raw BPMN XML.
- Applies **custom palette and context-pad providers** that restrict what users can create:
  - `src/CustomPaletteProvider.js` removes the *hand tool* and all *gateway* entries
    (exclusive, inclusive, parallel, event-based) from the palette.
  - `src/CustomContextPadProvider.js` removes gateway options from the *Change element* menu of the
    context pad.
- Keeps the latest diagram XML in React state whenever the modeler emits a *content saved* event.
- Provides a **Save Diagram** button that currently logs the current BPMN XML to the browser console.
  Replace the handler in `src/BPMNSetup.js` (`onSaveClicked`) to persist the XML to a file, API or
  database.

> Note: the sample diagram still contains an exclusive gateway. Existing gateways are displayed
> normally; only the *creation* of new gateways through the palette and *Change element* menu is
> hidden.

## Prerequisites

- [Node.js](https://nodejs.org/) **18 LTS or newer** (includes `npm`)
- Internet access to `registry.npmjs.org` for the first install
- A modern browser (Chrome, Edge, Firefox or Safari)

Check your versions:

```bash
node --version
npm --version
```

## Installation

1. Clone the repository and go to the project folder:

   ```bash
   git clone https://github.com/cmichel4git/prototypes.git
   cd prototypes/bpmn-modeler
   ```

2. Install the dependencies exactly as pinned in `package-lock.json`:

   ```bash
   npm ci
   ```

   (`npm install` also works, but `npm ci` guarantees a reproducible install.)

3. Start the development server:

   ```bash
   npm start
   ```

   The app opens at <http://localhost:3000> and reloads automatically when you edit files.

## Available scripts

| Command         | Description                                                                 |
| --------------- | --------------------------------------------------------------------------- |
| `npm start`     | Runs the app in development mode at <http://localhost:3000>.                |
| `npm test`      | Runs the Jest test runner in interactive watch mode.                        |
| `npm run build` | Creates an optimized production build in the `build/` folder.               |
| `npm run eject` | Ejects the Create React App configuration (one-way operation, not advised). |

To serve the production build locally:

```bash
npm run build
npx serve -s build
```

## Project structure

```text
bpmn-modeler/
├── public/                         # Static assets and HTML template
├── src/
│   ├── index.js                    # React entry point
│   ├── App.js                      # Layout: modeler component + "Save Diagram" button
│   ├── BPMNSetup.js                # Sample BPMN XML, modeler options/modules, save handling
│   ├── CustomPaletteProvider.js    # Removes hand tool and gateways from the palette
│   ├── CustomContextPadProvider.js # Removes gateways from the "Change element" menu
│   ├── App.css / index.css         # Styles
│   └── ...                         # CRA boilerplate (tests, web vitals)
├── package.json
└── package-lock.json
```

## Customizing

- **Start with a different diagram:** edit the `BPMN` constant in `src/BPMNSetup.js` (an empty
  process template is kept as a commented-out `EMPTY_BPMN` example above it).
- **Change which palette/context-pad entries are hidden:** edit the `delete entries[...]` lines in
  `src/CustomPaletteProvider.js` or the filter in `src/CustomContextPadProvider.js`. The providers
  log the available entry keys to the browser console (`## Palette entry keys` /
  `## Context pad entry keys`) to help you find the right ids.
- **Persist diagrams:** implement saving in `onSaveClicked` (`src/BPMNSetup.js`).

## Troubleshooting

- **Port 3000 already in use:** start on another port, e.g. `PORT=3001 npm start`
  (PowerShell: `$env:PORT=3001; npm start`).
- **Dependency install errors:** delete `node_modules` and run `npm ci` again; make sure you are on
  Node.js 18 or newer.
- **Corporate proxy / private registry:** configure npm accordingly
  (`npm config set proxy ...` / `npm config set registry ...`). The lockfile references
  `registry.npmjs.org`.

## License

No license has been specified for this prototype.
