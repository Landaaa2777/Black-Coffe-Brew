"""Split a video into PNG frames with Blender's own decoder (no ffmpeg needed).

    blender -b --factory-startup --python tools/video-frames.py -- <video.mp4> <out folder>
"""
import sys
from pathlib import Path

import bpy

video, out = sys.argv[sys.argv.index("--") + 1:]
Path(out).mkdir(parents=True, exist_ok=True)

scene = bpy.context.scene
clip = bpy.data.movieclips.load(video)
width, height = clip.size
count = clip.frame_duration

editor = scene.sequence_editor_create()
editor.strips.new_movie(name="video", filepath=video, channel=1, frame_start=1)

render = scene.render
render.resolution_x, render.resolution_y, render.resolution_percentage = width, height, 100
render.use_sequencer = True
render.image_settings.file_format = "PNG"
render.image_settings.color_mode = "RGB"
scene.view_settings.view_transform = "Standard"      # keep the video's colours as they are
scene.frame_start, scene.frame_end = 1, count
render.filepath = str(Path(out) / "f")
if hasattr(bpy.context, "workspace") and bpy.context.workspace and hasattr(bpy.context.workspace, "sequencer_scene"):
    bpy.context.workspace.sequencer_scene = scene
bpy.ops.render.render(animation=True)
print("FRAMES", count, width, height)
