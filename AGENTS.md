# Last Vacancy

## Development workflow

- Keep `main` playable. Commit each meaningful change after testing it, with a descriptive message. Make a checkpoint before major refactors.
- Run `npm test` and `npm run build:web` for game changes, plus the relevant browser or asset checks. Run `npm run build:3d` for changes to standalone Survival.
- Review the staged changes and run `npm run check:secrets` before committing. Include the source, lockfile, configuration, credits and assets needed to rebuild. Keep credentials, local caches, model backups and generated releases out of Git.
- Push completed milestones to `origin/main` on GitHub. Fetch and reconcile remote work first. Preserve unrelated edits and never force push without explicit permission.

## Asset creation

When the user asks to create or revise a visual game asset in this project, use the process from the **Build comic-style 3D viewmodel** study by default. Follow the user's specific directions for the asset. This applies even when the request only names a character, prop or reference image.

1. Read [the art direction](ART_DIRECTION.md), [the viewmodel notes](docs/viewmodel.md) and the project workflow in `docs/asset-workflow.md` when present. For characters also read [Nick's study](docs/nick.md). Inspect the actual reference images and the rendered examples. Identify the silhouette, proportions, palette and details that must survive rotation and distance.
2. For 3D work, make an editable, fully dimensional Blender asset. Model the important contours, overlaps, folds, joints and reverse side. Use illustrations as reference and surface detail. Check scale, depth and anatomy in profile. Preserve existing hand edits when regenerating. Keep the source, repeatable build instructions, packed .blend and runtime .glb together in the project.
3. Rig moving parts with sensible pivots and skin weights. Bake contact occlusion and wear masks, preserve UVs and reuse the comic print materials and contour pass in `pulp/study/`. Keep texture anchored through deformation. Tune ink for the intended viewing distance. Match the warm key, cool rim and restrained halftone of the approved study.
4. Preview the asset in an isolated, offline, rotatable study before game integration. Reuse an existing viewer when practical. Include zoom, pan, reset, lighting or backdrop comparison and clean view. For animation include appropriate motion loops, pause, slow motion and frame stepping. Keep gameplay unchanged unless integration is part of the request.
5. Build and test the actual exported asset offline. Inspect front, sides, rear and close-ups, action extremes, transitions and normal play distance. For characters, check both profiles and the underside of the jaw during head turns. Keep the chin distinct from the throat and collar. Fix visible clipping, sliding feet, separated parts, texture shimmer and distracting ink. Check narrow screens and existing studies affected by shared changes.
6. Deliver the working study, a useful rendered preview, source and build/test notes. Record interpretations of unseen parts and any remaining limitations. For a 2D-only request apply the relevant art and review steps without introducing an unnecessary 3D build.
