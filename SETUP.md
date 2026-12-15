# BRKE animated GitHub profile

## Quick start

1. Put your portrait at `profile/assets/photo.jpg` (the renderer crops it into a 40×40 rounded-square mosaic).
2. Edit **only** `profile/config.json` for your name, role, location, about log, stack, projects and links.
3. Install the pinned dependencies with `npm install`.
4. Set `GITHUB_TOKEN` and run `npm run fetch` for live GitHub metrics. Without a token, fetch exits successfully and the stats/language/streak cards use clearly marked sample data.
5. Run `npm run render` to regenerate all light/dark SVG cards and `README.md`.
6. Run `npm run preview` and open `http://localhost:4173` for the local light/dark preview.

The GitHub Actions workflow refreshes the cards daily, manually, and on changes under `profile/` (excluding generated `profile/cards/`). It uses the built-in `GITHUB_TOKEN` and commits generated output only when it changes.

## Notes

- The workflow downloads JetBrains Mono into `profile/assets/` before rendering. For an exact local render, put `JetBrainsMono-Regular.ttf` in the same folder.
- If `profile/assets/photo.jpg` is absent, the header uses a neutral pixel-avatar placeholder.
- Update the LinkedIn and email placeholders in `profile/config.json` before publishing.
- Nothing in this project pushes changes from your local machine. Review and push the generated README/cards yourself.
