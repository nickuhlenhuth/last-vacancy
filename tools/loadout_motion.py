"""Editable motion curves for the two original Last Vacancy long props.
Run after modeling, or directly on the saved static Blender study.
"""
from pathlib import Path
import bpy, bmesh, datetime, shutil, sys
base = Path(__file__).resolve().parent
sys.path.insert(0,str(base))
from viewmodel import xyz

# 60 Hz illustration keys. Use separate translation and rotation peaks so
# the far end follows the wrist with a slight delay, then settles past rest.
# frame, side, height, depth, pitch, yaw, roll
curves = {
    'Shotgun': [
        (0,0,0,0,0,0,0), (1,.06,.15,1.42,.048,-.003,-.012),
        (2,.13,.44,2.65,.115,-.009,-.026), (4,.22,.62,2.41,.158,-.016,-.05),
        (7,.14,.33,1.56,.098,-.013,-.034), (10,.04,.11,.73,.025,-.004,-.012),
        (14,-.04,-.09,-.07,-.018,.005,.012), (18,-.18,-.34,.08,-.032,.017,.092),
        (22,-.23,-.47,.34,-.029,.024,.125), (26,-.16,-.36,.03,.004,.018,.084),
        (30,-.03,-.09,-.31,.018,.004,.02), (35,.015,.03,.065,-.004,-.002,-.005),
        (42,0,0,0,0,0,0)],
    'Rifle': [
        (0,0,0,0,0,0,0), (1,.025,.095,.96,.029,-.002,-.008),
        (2,.08,.21,1.22,.058,-.008,-.021), (3,.06,.13,.73,.045,-.006,-.016),
        (5,.01,.01,.06,.006,.003,.003), (7,-.01,-.045,-.09,-.008,.001,.004),
        (10,.002,.006,.012,.001,0,0), (13,0,0,0,0,0,0)]
}

def cut_panels(obj, name):
    # Detach existing islands. Preserve all hand edits and the original
    # contact colors and print coordinates across the split.
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    islands=set(bm.verts)
    moving=set()
    while islands:
        seed=islands.pop()
        group={seed}
        queue=[seed]
        while queue:
            v=queue.pop()
            for edge in v.link_edges:
                other=edge.other_vert(v)
                if other in islands:
                    islands.remove(other)
                    group.add(other)
                    queue.append(other)
        mat=obj.data.materials[seed.link_faces[0].material_index].name
        if (name=='Shotgun' and mat in ['Leather','Cider'] and min(v.co.y for v in group)>7.4 or
            name=='Rifle' and mat=='Ink' and min(v.co.y for v in group)>1.1 and
            max(v.co.y for v in group)<3.0 and min(v.co.z for v in group)>1):
            moving.update(group)
    assert moving
    piece=obj.copy()
    piece.data=obj.data.copy()
    piece.name=piece.data.name='Accent'+name
    piece.location=(0,0,0)
    piece.parent=obj
    bpy.context.collection.objects.link(piece)
    bm.verts.index_update()
    ids={v.index for v in moving}
    copy=bm.copy()
    bmesh.ops.delete(copy,geom=[v for v in copy.verts if v.index not in ids],context='VERTS')
    copy.to_mesh(piece.data)
    copy.free()
    bmesh.ops.delete(bm,geom=list(moving),context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()
    return piece

def animate():
    sc=bpy.context.scene
    sc.render.fps=60
    sc.frame_start,sc.frame_end=0,42
    for name,keys in curves.items():
        obj=bpy.data.objects[name]
        panel=cut_panels(obj,name)
        pose=bpy.data.objects.new('Kick'+name,None)
        bpy.context.collection.objects.link(pose)
        # Keep the spread on the Blender workbench separate from the clip.
        slot=bpy.data.objects.new('Stand'+name,None)
        bpy.context.collection.objects.link(slot)
        slot.location=obj.location.copy()
        obj.location=(0,0,0)
        obj.parent=pose
        pose.parent=slot
        for frame,x,y,z,pitch,yaw,roll in keys:
            pose.location=xyz((x,y,z))
            pose.rotation_euler=xyz((pitch,yaw,roll))
            pose.keyframe_insert(data_path='location',frame=frame)
            pose.keyframe_insert(data_path='rotation_euler',frame=frame)
        if name=='Shotgun':
            panels=[(0,0),(13,0),(16,.28),(20,1.89),(22,2.19),(24,2.07),(28,.42),(30,0),(42,0)]
        else:
            panels=[(0,0),(1,.16),(2,.83),(3,1.04),(4,.53),(6,0),(13,0)]
        for frame,z in panels:
            panel.location=xyz((0,0,z))
            panel.keyframe_insert(data_path='location',frame=frame)
        for part in (pose,panel):
            part.animation_data.action.name='Fire_'+part.name
    sc.frame_set(0)

def save(out):
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',
        export_animations=True,export_frame_range=True,export_vertex_color='ACTIVE',
        export_all_vertex_colors=False)

if __name__=='__main__':
    out=base.parent/'pulp/models/loadout'
    bpy.ops.wm.open_mainfile(filepath=str(out)+'.blend')
    assert 'KickShotgun' not in bpy.data.objects, 'Motion already present. Edit the saved curves or regenerate with loadout.py.'
    backup=out.parent/'loadout-history'/datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    backup.mkdir(parents=True)
    for ext in ['.blend','.glb']:
        shutil.copy2(out.with_suffix(ext),backup)
    animate()
    save(out)
