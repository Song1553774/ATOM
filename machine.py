"""Blender 5.3: build master parts, then bake local Three.js meshes."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
(root/'dist').mkdir(exist_ok=True)
parts = {}
def finish(name, obj, bevel=0):
    obj.name = name
    if bevel:
        edge = obj.modifiers.new('Machined edges', 'BEVEL')
        edge.width = bevel
        edge.segments = 4
        edge.harden_normals = True
        obj.modifiers.new('Face normals','WEIGHTED_NORMAL')
    bpy.context.view_layer.update()
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    data = dict(position=[],normal=[],uv=[],index=[])
    seen = {}
    for tri in mesh.loop_triangles:
        for loop in tri.loops:
            point = mesh.vertices[mesh.loops[loop].vertex_index].co
            normal = mesh.corner_normals[loop].vector
            entry = tuple(round(x,5) for x in (*point,*normal))
            if entry not in seen:
                seen[entry] = len(seen)
                x,y,z,i,j,k = entry
                data['position'].extend((x,z,-y))
                data['normal'].extend((i,k,-j))
                data['uv'].extend((x/3,y+z))
            data['index'].append(seen[entry])
    parts[name] = data
    evaluated.to_mesh_clear()
    obj.location.z = len(parts)*2

def casting(name, outline, depth, radius):
    count = len(outline)
    points = [(x,y,z) for z in (-depth/2,depth/2) for x,y in outline]
    faces = [tuple(reversed(range(count))),tuple(range(count,2*count))]
    for i in range(count):
        j=(i+1)%count
        faces.append((i,j,j+count,i+count))
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(points,[],faces)
    obj=bpy.data.objects.new(name,geo)
    bpy.context.collection.objects.link(obj)
    finish(name,obj,radius)

edge=[(-4.89,-.72),(-4.62,-.99)]
for k in range(6):
    x=(k-2.5)*1.58
    edge.extend([(x-.55,-.99),(x-.43,-.94),(x+.43,-.94),(x+.55,-.99)])
edge.extend([(4.62,-.99),(4.89,-.72)])
casting('housing',edge+[(x,-y) for x,y in reversed(edge)],.69,.067)
casting('rail',[(-4.8,-.14),(-4.56,-.31),(4.56,-.31),(4.8,-.14),(4.8,.14),(4.56,.31),(-4.56,.31),(-4.8,.14)],.245,.052)
casting('timing',[(-1.12,-.9),(-.76,-1.22),(.76,-1.22),(1.12,-.9),(1.22,.54),(2.63,3.19),(2.47,3.74),(1.72,3.93),(.56,2.36),(-.56,2.36),(-1.72,3.93),(-2.47,3.74),(-2.63,3.19),(-1.22,.54)],.128,.043)
# A turned trumpet with a rolled outer lip and continuous internal taper.
profile=[(.247,3.55),(.31,3.73),(.31,4.55)]
for i in range(1,25):
    a=i/24*math.pi/2
    profile.append((.31+.204*(1-math.cos(a)),4.55+.642*math.sin(a)))
for i in range(1,19):
    a=i/18*math.pi*1.5
    profile.append((.514+.037*math.sin(a),5.229-.037*math.cos(a)))
for i in range(1,25):
    a=(1-i/24)*math.pi/2
    profile.append((.267+.21*(1-math.cos(a)),4.55+.679*math.sin(a)))
n=96
verts=[(r*math.cos(i*math.tau/n),r*math.sin(i*math.tau/n),z) for r,z in profile for i in range(n)]
faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)]
geo=bpy.data.meshes.new('Velocity stack')
geo.from_pydata(verts,[],faces)
geo.shade_smooth()
obj=bpy.data.objects.new('Trumpet',geo)
bpy.context.collection.objects.link(obj)
finish('trumpet',obj)
(root/'assets'/'machined.json').write_text(json.dumps(parts,separators=(',',':')))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'dist'/'V12-parts.blend'))
print('@@JSON@@'+json.dumps({'ok':True,'parts':list(parts)}))
