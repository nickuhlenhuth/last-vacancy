"""Common bind-space contact and wear bake for the Tripo rigs."""
from math import cos, sin, sqrt
from mathutils.bvhtree import BVHTree

def smooth(a, b, x):
    t = min(1, max(0, (x-a)/(b-a)))
    return t*t*(3-2*t)

def bake_masks(mesh):
    # Preserve Tripo's 2K UVs. As in the Nick study, store the bind-pose
    # visibility and convexity in UV1 for the print shader alone.
    verts = mesh.vertices
    tris = [tuple(p.vertices) for p in mesh.polygons]
    tree = BVHTree.FromPolygons([v.co for v in verts], tris, all_triangles=True)
    neighbors = [set() for _ in verts]
    for edge in mesh.edges:
        i,j = edge.vertices
        neighbors[i].add(j)
        neighbors[j].add(i)
    rays = []
    for i in range(20):
        r = sqrt((i+.5)/20)
        rays.append((r*cos(2.39996*i),r*sin(2.39996*i),sqrt(1-r*r)))
    masks = []
    for i,v in enumerate(verts):
        n = v.normal
        a = n.orthogonal().normalized()
        b = n.cross(a)
        p = v.co+.0006*n
        obstruction = 0
        for dx,dy,dz in rays:
            d = tree.ray_cast(p, a*dx+b*dy+n*dz, .038)[3]
            if d is not None:
                obstruction += (1-d/.038)**1.6
        visible = 1-obstruction/len(rays)
        convex = sum(n.dot((v.co-verts[j].co).normalized()) for j in neighbors[i])
        wear = smooth(.02,.34,convex/max(1,len(neighbors[i]))) * visible
        masks.append((visible,1-wear))
    layer = mesh.uv_layers.new(name='ContactMasks', do_init=False)
    mesh.uv_layers.active_index = 0
    mesh.uv_layers[0].active_render = True
    for loop in mesh.loops:
        layer.data[loop.index].uv = masks[loop.vertex_index]
