# Shapes and materials of the 3D worlds

`src/scene/assets.ts` reads these files. The pictures hold numbers, not colours, so do not convert or resize them.

| File                         | What it is                                                                                                            | Used by                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `storm-density.avif`         | The storm cloud as a volume: slices side by side, grey is how dense the cloud is there                                | `storm`                              |
| `cloud-noise.avif`           | A volume of noise that repeats, for the fine edges of the cloud                                                       | `storm`                              |
| `person.bin`                 | The figure: body, coat and hair, packed as differences and gzipped. The body started from MakeHuman's base mesh (CC0) | `storm`                              |
| `tree.bin`                   | One citrus tree: branches, and the place, size and turn of every leaf and fruit                                       | `day`                                |
| `plaster.avif`, `stone.avif` | Wall and paving that repeat without a seam: slope in red and green, tone in blue                                      | `day`, and `rope` in the light theme |

All of it was made for this site with Blender and Python, without paid tools.
