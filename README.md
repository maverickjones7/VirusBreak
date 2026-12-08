# VirusBreak — U.S. Viral Outbreak & Herd Immunity Simulator

An interactive epidemiological outbreak simulator modeling viral transmission, incubation, quarantine, social distancing, and vaccination across a realistic Albers Equal-Area map of all 50 U.S. states (including Alaska and Hawaii) and D.C.

## Publishing on GitHub Pages

1. Push this repository to GitHub on the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The included workflow (`.github/workflows/deploy.yml`) will automatically build the static site into `dist/` and publish it to your `https://<username>.github.io/<repo>/` URL.

## Local Development

```bash
npm install
npm run dev
```

To build the static production bundle into `dist/`:

```bash
npm run build
```
