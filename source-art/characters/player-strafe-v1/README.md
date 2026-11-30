# Authored player strafe loops

Reference: [Mesh2Motion official animation library](https://github.com/Mesh2Motion/mesh2motion-app), `static/assets/human/animations/strafe-left.glb` and `strafe-right.glb`. Art assets are CC0; see the adjacent license and verified download manifest.

The original two GLBs are preserved here. `tools/model-pipeline/decode-player-strafe.cjs` decodes their Meshopt buffer views using the existing installed Meshopt decoder. `tools/model-pipeline/build-player-strafe.py`, run in Blender 4.5, retargets them through the existing BVH Retargeter to the production Raphael source rig. It preserves the bind pose, aligns phase with the native walk, and exports only the two animation actions in a small carrier. The production hero mesh and warrior clips are unchanged.

Runtime: lower-body sampling in `PlayerCombatLocomotion.ts`; native forward walk/run, stationary casting and final free-hand fire origins keep their existing paths. Left/right samples share a continuous phase and blend directly through reversals. No independent per-foot planner is used.

The exported 154 KB carrier resides inside the existing `hero-melee-combo` resource pack. No browser or desktop API is introduced into gameplay.

See `provenance.json` for source hashes, phase alignment and separate visual acceptance. Web preview footage is not TapTap device validation.
