# XPP Studio 1.6

A browser workbench for differential equations, maps and stochastic models that reads [XPPAUT](https://sites.pitt.edu/~phase/bard/bardware/xpp/xpp.html) `.ode` files. Everything runs in a single web page, with nothing to install, and no data leaves your browser.

**Try it:** https://xpp-studio.github.io/xpp-studio/

**Cite it:** [![DOI](https://zenodo.org/badge/1427268640.svg)](https://doi.org/10.5281/zenodo.24111916)

## Features

- **Phase planes and plots:** phase planes with nullclines, direction fields, equilibria (any of which can be hidden) and separatrices (recomputed as parameters change); trajectories forward, backward or both ways, grids of initial conditions (by default 10 × 10 over the phase-plane window), and any stored trajectory's starting point copied back to the initial values; 3D views; time courses with power spectra, space-time plots, and an option of one panel for each variable (time courses or spectra, every trajectory in its own colour); equal-axes option.
- **Poincaré maps:** as in XPPAUT, trajectories can keep only their crossings of a section, their maxima or minima, or the times between crossings (`@ poimap=…` or the Numerics tab). The example *Forced Duffing: Poincaré section* (`examples/duffing-poincare.ode`) shows the stroboscopic section of its strange attractor.
- **Live parameters:** parameter sliders update trajectories, nullclines and equilibria as you drag.
- **One-parameter continuation:** equilibria and periodic orbits (multiple shooting with Floquet multipliers), plotted as hi-lo, L2 norm, period or frequency; single curves can be selected and deleted. Detects:
  - folds, Hopf points (sub- or supercritical, from the first Lyapunov coefficient) and branch points;
  - period doublings, torus points, folds and branch points of cycles (BPC, told apart from BP of equilibria).

  Branch switching at branch points (pitchfork and transcritical) of equilibria, fixed points, periodic orbits and boundary value problems follows the other branch.
- **Homoclinic and heteroclinic orbits:** found from the Bifurcation view between saddles with one real unstable (or stable) direction, marked on the diagram, and followed in a second parameter. A branch of periodic orbits whose period grows to its end offers the saddle it approaches to the search.
- **Phase reduction:** the adjoint (phase response) of a limit cycle or of a whole family of them, the isostable response, Floquet eigenfunction and phase-response correction of the slowest multiplier, and the interaction functions H and H₂ of two weakly coupled copies (first and second order, Wilson and Ermentrout), from `#@coupling` lines in the `.ode` file.
- **Two-parameter continuation:** curves of folds, Hopf points, period doublings, folds and period doublings of cycles, and periodic orbits of constant period. Detects Bogdanov–Takens, cusp, generalised Hopf (Bautin) and zero-Hopf points. Curves can be repeated at several values of a third parameter and drawn in 3D.
- **Model types:**
  - maps, with cobweb and orbit diagrams, continuation of orbits of any period, and period-doubling cascades followed by branch switching;
  - Wiener noise (SDEs) and Markov variables;
  - stiff solver (Rosenbrock 2(3)) and a symplectic solver (two-stage Gauss–Legendre) for Hamiltonian systems (see the Kepler example);
  - periodic variables and tables;
  - arrays and Volterra integral equations;
  - delay equations, with stability from the characteristic roots;
  - global flags (events);
  - boundary value problems by shooting, with continuation round folds and switching at branch points (see the Euler buckling example).
- **Scripts:** a small command language in the Script tab replays the steps behind a set of figures, or runs them one step at a time; the files it exports are listed when it stops, to save one by one or together in a zip. A recorder writes commands as you work, including mouse clicks, panning and zooming, and scripts, with their comments and the version of XPP Studio that saved them, can be stored in `.ode` files as `#@do` lines (see `examples/morris-lecar-figures.ode`). The equations and the script can each be popped out into a large editing window.
- **Numerics:** integration settings, and continuation step sizes, point limits and tolerances, all also settable in the `.ode` file.
- **Status history:** every message of the status line, with its time, can be viewed and downloaded.
- **Labels:** text notes on any plot, a movable legend and per-curve colours.
- **Export:** every view as SVG or PNG, at the size of the plot on screen or a size you choose, and trajectories, bifurcation branches and two-parameter curves as CSV or .dat (a full CSV adds the eigenvalues of equilibria and the Floquet exponents (including the trivial zero exponent) and multipliers of periodic orbits), with automatic file names or names you give (in the Export menu, or `export png fig.png size=1200x800` in a script). **Write state** writes the current parameters, initial conditions and settings back into the `.ode` file.

## Using it

Open `index.html` in any recent browser, or use the GitHub Pages link above. Choose a model from the **Model** menu or paste or open your own `.ode` file in the **Equations** tab. The `examples/` folder has the example models as `.ode` files.

A 64-page introduction and tutorial is in [`docs/xpp-studio-tutorial.pdf`](docs/xpp-studio-tutorial.pdf). Its LaTeX source is in `docs/tutorial/` and can be uploaded to Overleaf.

## Tests

The `tests/` folder checks the numerical core against known results (Hopf, fold and period-doubling points, Bautin and Bogdanov–Takens points, integrator accuracy), loads every example, and runs scripts end to end, including a check that the example script produces identical files twice. They run automatically on every pull request (see the Actions tab). To run them yourself you need [Node.js](https://nodejs.org) 20 or later:

```
npm install
npm test
```

The app itself needs no build step: `index.html` is the whole program.

[![DOI](https://zenodo.org/badge/1427268640.svg)](https://doi.org/10.5281/zenodo.24111916)

## Credits

XPP Studio is inspired by, and reads the model files of, XPPAUT by G. Bard Ermentrout (University of Pittsburgh). Its continuation methods follow the ideas of AUTO (E. J. Doedel and colleagues) and MatCont. No XPPAUT or AUTO source code is included.

This version (1.6, December 2026) was created by Peter Ashwin and Bard Ermentrout in collaboration with Claude Opus 5.5 (Anthropic).

## Licence

GNU General Public License, version 3 or later. See [LICENSE.txt](LICENSE.txt).
