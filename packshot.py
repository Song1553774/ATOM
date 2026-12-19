import bpy,json,math
from mathutils import Vector, Matrix
from pathlib import Path
root=Path(__file__).resolve().parent/'dist'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
for idx,g in enumerate(json.loads((root/'mesh.json').read_text())):
    geo=bpy.data.meshes.new('V12')
    verts=g['vertices']
    faces=g['faces'] or list(range(len(verts)//3))
    geo.from_pydata(list(zip(*[iter(verts)]*3)),[],list(zip(*[iter(faces)]*3)))
    geo.update()
    geo.shade_smooth()
    geo.set_sharp_from_angle(angle=math.radians(39))
    mat=bpy.data.materials.new('Alloy')

    node=mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=(*g['color'],1)
    node.inputs['Metallic'].default_value=g['metal']
    node.inputs['Roughness'].default_value=g['rough']*.8
    geo.materials.append(mat)
    for m in g['matrices']:
        part=bpy.data.objects.new('V12_%d'%idx,geo)
        scene.collection.objects.link(part)
        part.matrix_world=Matrix.Rotation(math.pi/2,4,'X')@Matrix(list(zip(*[iter(m)]*4))).transposed()
def point(obj,target=(0,0,1.4)):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(13,-18,10))
scene.camera=bpy.context.object
scene.camera.data.lens=46
point(scene.camera)
for loc,power,width,height,color in [((2,-6,11),1400,11,2,(1,.94,.85)),((-5,6,7),3200,12,1,(.5,.74,1)),((11,-4,5),2200,4,7,(.9,.95,1)),((-7,-5,3),230,2,5,(1,.8,.6))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    lamp=bpy.context.object
    point(lamp)
    lamp.data.shape='RECTANGLE'
    if loc[0]<0 and loc[1]<0: lamp.visible_glossy=False
    lamp.data.energy=power
    lamp.data.size=width
    lamp.data.size_y=height
    lamp.data.color=color
bpy.ops.mesh.primitive_cube_add(location=(0,0,-1.92))
base=bpy.context.object
base.name='Base'
base.dimensions=(200,200,.16)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.006,.01,.016)
obsidian=bpy.data.materials.new('Obsidian')
surface=obsidian.node_tree.nodes.get('Principled BSDF')
surface.inputs['Base Color'].default_value=(.006,.009,.016,1)
surface.inputs['Roughness'].default_value=.18
surface.inputs['Metallic'].default_value=.55
base.data.materials.append(obsidian)
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.engine='CYCLES'
scene.cycles.use_denoising=True
scene.render.resolution_x=1440
scene.render.resolution_y=900
scene.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Obsidian.blend'))
print("@@JSON@@"+json.dumps({'ok':True,'objects':len(scene.objects)}))
