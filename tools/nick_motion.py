"""In-place locomotion clips with independent foot targets. Distances in mm."""
import bpy
from math import sin, cos, tau, pi, sqrt, radians
from mathutils import Quaternion, Vector as V
from nick_mesh import between, lerp, clamp

def q(x=0,y=0,z=0):
    return (Quaternion((0,1,0),radians(y)) @ Quaternion((1,0,0),radians(x))
            @ Quaternion((0,0,1),radians(z)))

def smooth(t):
    return t*t*(3-2*t)

def sample(t,keys):
    # Time-scaled cubic Hermite interpolation. End slopes are explicit.
    for a,b in zip(keys,keys[1:]):
        if t<=b[0]:
            span=b[0]-a[0]
            k=between(t,a[0],b[0])
            return lerp(a[1],b[1],smooth(k))+span*k*(1-k)*(a[2]*(1-k)-b[2]*k)
    return keys[-1][1]

def cycle(mode,t,targets=None):
    run=mode=='Run'
    low=mode=='Creep'
    move=run or low or mode=='Walk'
    a=t*tau
    jump=mode=='Jump'
    stand=mode=='Idle'
    bob=cos(2*a-.68)
    # Compression, takeoff, flight, landing and recovery.
    if jump:
        rise=sample(t,[(0,0,0),(.19,-193,0),(.32,43,1500),(.47,280,0),
                       (.65,43,-1750),(.75,-218,0),(.94,0,0),(1,0,0)])
        load=clamp(-rise/200)
        air=clamp((rise+5)/275)
    else:
        rise=load=air=0
    if move:
        sway=sin(a+.1)
        swing=cos(a-.28)
        turn=cos(a+.21)
        bounce=(-85-39*cos(2*a-1.78) if run else -182-15*bob if low else -32-16*bob)
        offset=V(((17 if run else 32)*sway,bounce,-54 if low else 0))
        pelvis=q(0,(-9 if run else -6)*turn,-3.2*sway)
        lean=(18 if run else 27 if low else 6)+(2.3 if run else 1.5)*bob
        spine=q(lean*.49,turn*7,sway*2.8)
        chest=q(lean*.51,turn*(16 if run else 7),sway*2.8)
        look=q(-lean*.43,-turn*(10 if run else 5),-sway*1.9)
        neck=q(-lean*.39,-turn*2)
        pack=q(-4+(6 if run else 2)*sin(2*a-1.4),-2*sway,-3*turn)
    else:
        offset=V((0 if jump else -22+4*sin(a),-15+rise+(0 if jump else 2*cos(a)),-14-97*load))
        pelvis=q(0,0 if jump else 6,0 if jump else 1.6)
        lean=4+28*load+9*air+(0 if jump else 1.2*sin(a))
        spine=q(lean*.44,0 if jump else 4,-2 if stand else 0)
        chest=q(lean*.56,0 if jump else 5+1.3*sin(a),-2 if stand else 0)
        neck=q(-lean*.48,-9 if stand else 0)
        look=q(-lean*.47+(-4.5+1.6*cos(a) if stand else 2),-28+8*sin(a) if stand else 0,-4+1.4*sin(a) if stand else 0)
        pack=q(-1-9*air+1.4*cos(a),0,-4)
    pose={'Pelvis':pelvis,'Spine':spine,'Chest':chest,'Neck':neck,'Head':look,
          'Satchel':pack,'Tag':q(-lean-3,-3*sin(a),4*sin(a))}
    for s,side in [(-1,'R'),(1,'L')]:
        phase=(t+(.5 if s<0 else 0))%1
        if move:
            duration=.37 if run else .65 if low else .60
            span=387 if run else 253 if low else 329
            t2=clamp((phase-duration)/(1-duration))
            z=span*(1-2*phase/duration)
            if phase>duration:
                v=-2*span*(1-duration)/duration
                z=sample(t2,[(0,-span,v),(.21,-span-(112 if run else 28),0),
                         (.61,span*.27,span*3.8),(.939,span+14,0),(1,span,v)])
            footLift=(322 if run else 90 if low else 113)*sin(pi*t2)**2*(1+.55*cos(pi*t2))
            pitch=sample(phase,[(0,-6 if run else -12,0),(.087,0,0),(duration*.64,0,0),
                  (duration,34 if run else 27,130),(duration+(1-duration)*.27,75 if run else 47,0),
                  (.92,-10 if run else -16,0),(1,-6 if run else -12,0)])
            foot=q(pitch,s*4)
            toe=-.75*max(0,pitch)*between(t2,.29,0)
            f=V((s*(71 if run else 104 if low else 85),99+footLift,z))
        else:
            foot=q((29-s*18)*air,s*(6 if jump else 13))
            toe=0
            f=V((s*(140 if jump else 148),99+max(0,rise)+air*(159+s*95),s*(air*182 if jump else 60)))
        # Roll about the heel or the ball, keeping the lowest point grounded.
        pivot=V((0,-99,146 if (foot @ V((0,0,1))).y<0 else -68))
        f+=pivot-foot @ pivot
        # Project the sole including the articulated forefoot. Preserve swing clearance.
        tip=foot @ (V((0,-68,146))+q(toe) @ V((0,-31,65)))
        heel=foot @ V((0,-99,-72))
        sole=foot @ V((0,-99,134))
        clearance=footLift if move else max(0,rise)+air*(159+s*95)
        f.y=clearance-min(tip.y,heel.y,sole.y)
        if targets is not None:
            targets[side]=(f.copy(),foot.copy(),clearance)
        # Solve unequal lengths with a forward-facing knee pole.
        hip=V((0,947,0))+offset+pelvis @ V((s*90,0,0))
        delta=f-hip
        dist=min(847.98,delta.length)
        axis=delta.normalized()
        pole=V((s*.18,0,1))
        pole=(pole-axis*axis.dot(pole)).normalized()
        proj=(427**2-421**2+dist**2)/(2*dist)
        knee=axis*proj+pole*sqrt(max(0,427**2-proj**2))
        down=V((0,-1,0))
        thigh=down.rotation_difference(knee.normalized())
        shin=down.rotation_difference((axis*dist-knee).normalized())
        pose['Thigh'+side]=pelvis.inverted() @ thigh
        pose['Calf'+side]=thigh.inverted() @ shin
        pose['Foot'+side]=shin.inverted() @ foot
        pose['Toe'+side]=q(toe)
        if move:
            lift=s*swing
            pump=19 if run else 11 if low else 5
            arm=lift*(46 if run else 17 if low else 23)+pump-lean
            elbow=(-79 if run else -47 if low else -13)+lift*(19 if run else 7)+s*6*sin(a)
            spread=(9 if run else 13 if low else 5)-lift*2
            roll=s*(19 if run else 7)
            pose['Clavicle'+side]=q(0,lift*s*4,s*(2-lift*1.8))
        else:
            arm=4+42*load-(31-s*45)*air+(0 if jump else s*6+1.5*sin(a))
            elbow=-11-41*air-9*load
            spread=2+23*air+10*load
            roll=s*5
            pose['Clavicle'+side]=q(0,0,s*(1.2*sin(a) if stand else 6*air))
        pose['Arm'+side]=q(arm,roll,s*spread)
        pose['Forearm'+side]=q(elbow,s*4)
        pose['Hand'+side]=q(6+3*sin(a)*s,0,-s*4)
        curl=48 if run else 17 if low else (12+4*s if stand else 9+18*air)
        pose['Fingers'+side]=q(0,0,-s*curl)
        pose['Thumb'+side]=q(curl*.52,0,s*curl*.14)
    return pose,offset

def animate(rig):
    scene=bpy.context.scene
    scene.render.fps=60
    scene.frame_start=0
    scene.frame_end=240
    rig.animation_data_create()
    basis=Quaternion((1,0,0),pi/2)
    axes={b.name:b.matrix_local.to_quaternion().inverted() @ basis for b in rig.data.bones}
    clips=[]
    for name,frames in [('Idle',240),('Walk',64),('Run',44),('Creep',88),('Jump',96)]:
        action=bpy.data.actions.new(name)
        action.use_fake_user=True
        clips.append(action)
        rig.animation_data.action=action
        for f in range(frames+1):
            pose,offset=cycle(name,f/frames)
            for b in rig.pose.bones:
                axis=axes[b.name]
                b.rotation_quaternion=axis @ pose[b.name] @ axis.inverted()
                b.keyframe_insert(data_path='rotation_quaternion',frame=f,group=b.name)
                if b.name=='Pelvis':
                    b.location=axis @ (offset*.001)
                    b.keyframe_insert(data_path='location',frame=f,group=b.name)
    rig.animation_data.action=clips[0]
    scene.frame_set(0)
    bpy.context.view_layer.update()
