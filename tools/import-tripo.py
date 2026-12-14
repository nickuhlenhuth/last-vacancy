"""Open the isolated comparison export and save a packed Blender scene."""
from pathlib import Path
import sys
import bpy

folder = Path(__file__).resolve().parents[1] / 'comparisons' / 'tripo'
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
actor = args[0] if args else 'clerk'
assert actor in ('clerk', 'waitress')
path = folder / f'{actor}-tripo.glb'
output = path.with_suffix('.blend')
if actor == 'waitress' and output.exists() and '--replace' not in args:
    raise FileExistsError('Save any edits separately, then pass --replace to rebuild ' + str(output))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=str(path))
meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
triangles = sum(len(obj.data.loop_triangles) for obj in meshes)
assert triangles == {'clerk': 1918858, 'waitress': 1961604}[actor], triangles
print('Triangles', triangles)
for obj in meshes:
    print(obj.name, 'dimensions', tuple(obj.dimensions), 'UVs', len(obj.data.uv_layers))
    assert len(obj.data.uv_layers)
    obj.name = actor.title() + ' | Tripo H3.5'
    obj.rotation_euler.z -= 1.57079632679
    obj.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.file.pack_all()
textures = [obj for obj in bpy.data.images if obj.packed_file]
assert textures
for pic in textures:
    print('Packed texture', tuple(pic.size))
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.region_3d.view_location = (0, 0, 0.5)
        space.region_3d.view_distance = 1.65
        space.region_3d.view_rotation = (0.707107, 0.707107, 0, 0)
        space.overlay.show_overlays = False
        space.shading.type = 'SOLID'
        space.shading.color_type = 'TEXTURE'
        space.shading.light = 'FLAT'
bpy.ops.wm.save_as_mainfile(filepath=str(output))
